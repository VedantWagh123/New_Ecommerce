import orderModel from "../models/orderModel.js";
import userModel from "../models/userModel.js";
import productModel from "../models/productModel.js";
import Stripe from 'stripe'
import razorpay from 'razorpay'
import settingsModel from "../models/settingsModel.js";
import couponModel from "../models/couponModel.js";
import notificationModel from "../models/notificationModel.js";
import payoutModel from "../models/payoutModel.js";
import warehouseModel from "../models/warehouseModel.js";
import { sendNotification, getIO, emitOrderUpdate } from "../config/socket.js";
import { calculateSellerShare } from "../utils/financeUtils.js";

// Helper function to notify admin and sellers when an order is placed
const notifyOrderPlaced = async (orderId) => {
    try {
        const order = await orderModel.findById(orderId).select('_id items').lean();
        if (!order) return;

        // Notify admin
        await sendNotification('admin', null, 'New Order Received', `Order #${order._id.toString().slice(-8).toUpperCase()} has been placed successfully.`, order._id);

        // Notify sellers
        const sellerIds = [...new Set(order.items.map(item => item.sellerId).filter(Boolean))];
        for (const sellerId of sellerIds) {
            if (sellerId !== 'admin') {
                await sendNotification('seller', sellerId, 'New Order Received', `You have new items to pack for Order #${order._id.toString().slice(-8).toUpperCase()}.`, order._id);
            }
        }
    } catch (error) {
        console.error("Error sending order notification:", error);
    }
};

// Helper function to auto-assign delivery boy if Auto-Pilot is ON
const autoAssignToDeliveryBoy = async (orderId) => {
    try {
        console.log(`[Auto-Pilot] Triggered for order: ${orderId}`);
        const [order, settings] = await Promise.all([
            orderModel.findById(orderId),
            settingsModel.findOne().select('autoAssignDelivery').lean()
        ]);
        if (!order) {
            console.log(`[Auto-Pilot] Order not found in DB`);
            return;
        }
        if (order.status !== "Ready for Pickup") {
            console.log(`[Auto-Pilot] Order status is ${order.status}, not Ready for Pickup. Ignoring.`);
            return;
        }

        if (!settings || !settings.autoAssignDelivery) {
            console.log(`[Auto-Pilot] settings.autoAssignDelivery is OFF. Exiting.`);
            return;
        }

        console.log(`[Auto-Pilot] Settings are ON. Finding vedant wagh...`);
        // Find online delivery boy specifically named "vedant wagh" (ignore city to be safe for now)
        const availablePartner = await userModel.findOne({
            isDeliveryPartner: true,
            deliveryStatus: 'approved',
            isDeliveryOnline: true,
            name: { $regex: /vedant|vedatn/i }
        }).select('_id name').lean();

        if (availablePartner) {
            console.log(`[Auto-Pilot] Found partner: ${availablePartner.name} (${availablePartner._id})`);
            order.deliveryPartnerId = availablePartner._id;
            order.status = 'Assigned';
            order.statusHistory.push({
                status: 'Assigned',
                timestamp: Date.now(),
                updatedBy: 'System',
                note: `Auto-Pilot: Order automatically assigned to Wishmaster: ${availablePartner.name}`
            });
            await order.save();

            emitOrderUpdate(order);
            await sendNotification('delivery', availablePartner._id, 'New Auto-Assigned Order', `You have been automatically assigned Order #${order._id.toString().slice(-8).toUpperCase()}`, order._id);
            console.log(`[Auto-Pilot] Successfully assigned!`);
        } else {
            console.log(`[Auto-Pilot] FAILED to find partner 'vedant wagh' who is approved and online.`);
        }
    } catch (error) {
        console.error("Error in autoAssignToDeliveryBoy:", error);
    }
};

// Helper to attach sellerId and storeName to order items via batched queries (eliminates N+1)
const enrichItemsWithSellerId = async (items) => {
    if (!Array.isArray(items) || items.length === 0) return items;

    const productIds = [...new Set(items.map(item => item._id || item.productId).filter(Boolean))];
    const dbProducts = productIds.length > 0
        ? await productModel.find({ _id: { $in: productIds } }).select('_id sellerId').lean()
        : [];
    const productMap = new Map(dbProducts.map(p => [p._id.toString(), p]));

    const sellerIds = [...new Set(
        dbProducts
            .map(p => (p.sellerId ? p.sellerId.toString() : null))
            .filter(Boolean)
    )];
    const sellerUsers = sellerIds.length > 0
        ? await userModel.find({ _id: { $in: sellerIds } }).select('_id storeName razorpayAccountId').lean()
        : [];
    const sellerMap = new Map(sellerUsers.map(u => [u._id.toString(), u]));

    return items.map((item) => {
        const pid = (item._id || item.productId)?.toString();
        const dbProduct = pid ? productMap.get(pid) : null;
        const sId = dbProduct?.sellerId ? dbProduct.sellerId.toString() : (item.sellerId || null);
        const sellerUser = sId ? sellerMap.get(sId) : null;

        return {
            ...item,
            sellerId: sId || 'admin',
            storeName: sellerUser?.storeName || item.storeName || 'Veloura Official',
            razorpayAccountId: sellerUser?.razorpayAccountId || null
        };
    });
};

// --- Routing & Reservation Engine ---
const getAssignedWarehouse = (zipcode) => {
    if (!zipcode) return null;
    const zipString = String(zipcode).trim();

    if (zipString.startsWith('440')) return 'WH_NAGPUR'; // Nagpur City
    if (zipString.startsWith('442')) return 'WH_WARDHA'; // Wardha
    if (zipString === '444709') return 'WH_DHAMANGAON'; // Dhamangaon Railway

    return null; // Delivery not available
};

const reserveStockForOrder = async (items, assignedWarehouse) => {
    const productsToUpdate = [];

    // 1. Verify availability
    for (const item of items) {
        const dbProduct = await productModel.findById(item._id || item.productId);
        if (!dbProduct) {
            throw new Error(`Product ${item.name} not found.`);
        }

        // Auto-upgrade legacy products with default inventory (100 per size per warehouse)
        if (!dbProduct.warehouseInventory || dbProduct.warehouseInventory.length === 0) {
            const stockMap = {};
            (dbProduct.sizes || ['S', 'M', 'L']).forEach(size => stockMap[size] = 100);
            dbProduct.warehouseInventory = [
                { warehouseId: 'WH_NAGPUR', stockMap: { ...stockMap }, stock: Object.keys(stockMap).length * 100 },
                { warehouseId: 'WH_WARDHA', stockMap: { ...stockMap }, stock: Object.keys(stockMap).length * 100 },
                { warehouseId: 'WH_DHAMANGAON', stockMap: { ...stockMap }, stock: Object.keys(stockMap).length * 100 }
            ];
            dbProduct.markModified('warehouseInventory');
            await dbProduct.save();
        }

        let hasStock = false;
        const whInventory = dbProduct.warehouseInventory?.find(wh => wh.warehouseId === assignedWarehouse);

        if (whInventory && whInventory.stockMap && whInventory.stockMap[item.size] !== undefined) {
            if (whInventory.stockMap[item.size] >= item.quantity) {
                hasStock = true;
            }
        }

        if (!hasStock) {
            let globalStock = 0;
            if (dbProduct.warehouseInventory) {
                for (const wh of dbProduct.warehouseInventory) {
                    if (wh.stockMap && wh.stockMap[item.size]) {
                        globalStock += wh.stockMap[item.size];
                    }
                }
            }

            if (globalStock < item.quantity) {
                throw new Error(`Item ${item.name} (Size: ${item.size}) is out of stock globally.`);
            } else {
                throw new Error(`Item ${item.name} (Size: ${item.size}) is currently out of stock in your region.`);
            }
        }

        productsToUpdate.push({
            product: dbProduct,
            size: item.size,
            quantity: item.quantity
        });
    }

    // 2. Safely deduct stock
    for (const update of productsToUpdate) {
        const { product, size, quantity } = update;

        if (product.stock && product.stock[size] !== undefined) {
            product.stock[size] -= quantity;
        }

        const whInventory = product.warehouseInventory.find(wh => wh.warehouseId === assignedWarehouse);
        if (whInventory) {
            whInventory.stockMap[size] -= quantity;
            whInventory.stock -= quantity;
        }

        product.markModified('stock');
        product.markModified('warehouseInventory');
        await product.save();
    }
};

// global variables
const currency = 'inr'
const deliveryCharge = 10

const markCouponAsUsed = async (couponCode, userId) => {
    if (!couponCode) return;
    try {
        const coupon = await couponModel.findOne({ code: couponCode.toUpperCase() });
        if (coupon) {
            let modified = false;
            if (coupon.isOneTime && !coupon.isUsed) {
                coupon.isUsed = true;
                modified = true;
            }
            if (userId) {
                if (!coupon.usedBy) coupon.usedBy = [];
                if (!coupon.usedBy.includes(userId)) {
                    coupon.usedBy.push(userId);
                    modified = true;
                }
            }
            if (modified) {
                await coupon.save();
            }
        }
    } catch (err) {
        console.error("Error marking coupon as used:", err);
    }
};

// gateway initialize
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)

let razorpayInstance = null;
try {
    if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
        razorpayInstance = new razorpay({
            key_id: process.env.RAZORPAY_KEY_ID,
            key_secret: process.env.RAZORPAY_KEY_SECRET,
        });
    } else {
        console.warn("Razorpay keys missing. Razorpay payments will be disabled.");
    }
} catch (err) {
    console.error("Razorpay initialization error:", err);
}

const processOrderLogic = async (reqBody, paymentMethodString) => {
    const { userId, items, amount, address, couponCode, couponDiscount, tax, platformFee, subtotal, deliveryFee } = reqBody;

    // AI Karma Score Check for COD
    if (paymentMethodString === "COD") {
        const user = await userModel.findById(userId);
        if (user && user.karmaScore !== undefined && user.karmaScore < 40) {
            throw new Error("COD is disabled for your account due to low Karma Score (high return rate). Please use prepaid methods.");
        }
    }

    // Validate Coupon Before Placing Order
    if (couponCode) {
        if (couponCode === 'BUNDLE20') {
            const pastOrder = await orderModel.findOne({ userId, couponCode: 'BUNDLE20' });
            if (pastOrder) {
                throw new Error("Bundle discount is only valid for your first bundle purchase.");
            }
        } else {
            const coupon = await couponModel.findOne({ code: couponCode.toUpperCase() });
            if (!coupon) {
                throw new Error("Invalid coupon code.");
            }
            if (coupon.isOneTime && coupon.isUsed) {
                throw new Error("This coupon has already been used and is only valid for one order.");
            }
            if (coupon.usedBy && coupon.usedBy.includes(userId)) {
                throw new Error("You have already used this coupon on a previous order.");
            }
        }
    }

    const enrichedItems = await enrichItemsWithSellerId(items);
    const now = Date.now();

    const initialStatus = "Packing";

    const estimatedDate = new Date(now + 3 * 24 * 60 * 60 * 1000).toDateString();

    // Determine origin warehouse from Seller's location
    let originPincode = address.zipcode || address.pincode;
    if (enrichedItems.length > 0 && enrichedItems[0].sellerId) {
        const seller = await userModel.findById(enrichedItems[0].sellerId);
        if (seller && seller.storePincode) {
            originPincode = seller.storePincode;
        }
    }

    const assignedWarehouse = getAssignedWarehouse(originPincode);
    if (!assignedWarehouse) {
        throw new Error("Delivery not available from the seller's area.");
    }

    await reserveStockForOrder(enrichedItems, assignedWarehouse);

    const orderData = {
        userId,
        items: enrichedItems,
        address,
        amount,
        tax: tax || 0,
        platformFee: platformFee || 0,
        subtotal: subtotal || 0,
        deliveryFee: deliveryFee || 0,
        couponCode: couponCode || '',
        couponDiscount: couponDiscount || 0,
        status: initialStatus,
        statusHistory: [{
            status: initialStatus,
            timestamp: now,
            updatedBy: 'System',
            note: `Order placed via ${paymentMethodString} and packing initiated.`
        }],
        estimatedDelivery: estimatedDate,
        paymentMethod: paymentMethodString,
        payment: false,
        date: now,
        updatedAt: now,
        assignedWarehouse
    };

    const newOrder = new orderModel(orderData);
    await newOrder.save();
    await markCouponAsUsed(couponCode, userId);

    return { newOrder, enrichedItems };
};

// Placing orders using COD Method
const placeOrder = async (req, res) => {
    try {
        const { newOrder } = await processOrderLogic(req.body, "COD");

        await userModel.findByIdAndUpdate(req.body.userId, { cartData: {} });
        emitOrderUpdate(newOrder);
        await notifyOrderPlaced(newOrder._id);

        res.json({ success: true, message: "Order Placed", orderId: newOrder._id });

    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
}

// Placing orders using Stripe Method
const placeOrderStripe = async (req, res) => {
    try {
        const { items, amount } = req.body;
        const { origin } = req.headers;

        const { newOrder } = await processOrderLogic(req.body, "Stripe");

        const line_items = items.map((item) => ({
            price_data: {
                currency: currency,
                product_data: {
                    name: item.name
                },
                unit_amount: item.price * 100
            },
            quantity: item.quantity
        }));

        line_items.push({
            price_data: {
                currency: currency,
                product_data: {
                    name: 'Delivery Charges'
                },
                unit_amount: deliveryCharge * 100
            },
            quantity: 1
        });

        const session = await stripe.checkout.sessions.create({
            success_url: `${origin}/verify?success=true&orderId=${newOrder._id}`,
            cancel_url: `${origin}/verify?success=false&orderId=${newOrder._id}`,
            line_items,
            mode: 'payment',
            payment_method_types: ['card'],
        });

        res.json({ success: true, session_url: session.url });

    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
}

// Verify Stripe 
const verifyStripe = async (req, res) => {

    const { orderId, success, userId } = req.body

    try {
        if (success === "true") {
            const updatedOrder = await orderModel.findByIdAndUpdate(orderId, { payment: true }, { new: true });
            await userModel.findByIdAndUpdate(userId, { cartData: {} })
            if (updatedOrder) emitOrderUpdate(updatedOrder);
            await notifyOrderPlaced(orderId);

            res.json({ success: true, orderId });
        } else {
            await orderModel.findByIdAndDelete(orderId)
            res.json({ success: false })
        }

    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }

}

// Placing orders using Razorpay Method
const placeOrderRazorpay = async (req, res) => {
    try {
        const { amount } = req.body;

        const { newOrder, enrichedItems } = await processOrderLogic(req.body, "Razorpay");

        // Fetch Global Commission
        let settings = await settingsModel.findOne();
        const commissionRate = settings ? (settings.platformCommission / 100) : 0.10;

        // Build Transfers array
        const transfers = [];

        const uniqueSellers = [...new Set(enrichedItems.map(i => i.sellerId).filter(id => id && id !== 'admin'))];

        uniqueSellers.forEach(sellerId => {
            const sellerItems = enrichedItems.filter(i => i.sellerId === sellerId);
            const razorpayAccountId = sellerItems.find(i => i.razorpayAccountId)?.razorpayAccountId;

            if (razorpayAccountId) {
                // Since we don't have orderData explicitly structured here as before, we pass the original req.body merged with enrichedItems
                const orderDataForShare = { ...req.body, items: enrichedItems };
                const { sellerShare } = calculateSellerShare(orderDataForShare, sellerId, commissionRate);
                const sellerSharePaise = Math.round(sellerShare * 100); // in paise

                if (sellerSharePaise > 0) {
                    transfers.push({
                        account: razorpayAccountId,
                        amount: sellerSharePaise,
                        currency: currency.toUpperCase(),
                        notes: {
                            orderId: newOrder._id.toString(),
                            productName: sellerItems.map(i => i.name).join(', ').substring(0, 40)
                        },
                        linked_account_notes: ["orderId"]
                    });
                }
            }
        });

        const options = {
            amount: amount * 100,
            currency: currency.toUpperCase(),
            receipt: newOrder._id.toString(),
        };

        if (transfers.length > 0) {
            options.transfers = transfers;
        }

        await razorpayInstance.orders.create(options, (error, order) => {
            if (error) {
                console.log(error);
                return res.json({ success: false, message: error });
            }
            res.json({ success: true, order });
        });

    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
}

const verifyRazorpay = async (req, res) => {
    try {

        const { userId, razorpay_order_id } = req.body

        const orderInfo = await razorpayInstance.orders.fetch(razorpay_order_id)
        if (orderInfo.status === 'paid') {
            const updatedOrder = await orderModel.findByIdAndUpdate(orderInfo.receipt, { payment: true }, { new: true });
            await userModel.findByIdAndUpdate(userId, { cartData: {} })
            if (updatedOrder) emitOrderUpdate(updatedOrder);
            await notifyOrderPlaced(orderInfo.receipt);

            res.json({ success: true, message: "Payment Successful" })
        } else {
            res.json({ success: false, message: 'Payment Failed' });
        }

    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}


// All Orders data for Admin Panel
const allOrders = async (req, res) => {

    try {

        const orders = await orderModel.find({}).lean();
        const userIds = [...new Set(orders.map(o => o.userId).filter(Boolean))];
        const users = await userModel.find({ _id: { $in: userIds } }, 'karmaScore name email').lean();

        const userMap = {};
        users.forEach(u => {
            userMap[u._id] = {
                karmaScore: u.karmaScore !== undefined ? u.karmaScore : 100,
                name: u.name,
                email: u.email
            };
        });

        const enrichedOrders = orders.map(order => {
            const userData = order.userId && userMap[order.userId] ? userMap[order.userId] : null;
            return {
                ...order,
                karmaScore: userData ? userData.karmaScore : 100,
                userProfileName: userData ? userData.name : null,
                userProfileEmail: userData ? userData.email : null
            };
        });

        res.json({ success: true, orders: enrichedOrders })

    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }

}

// User Order Data For Forntend
const userOrders = async (req, res) => {
    try {

        const { userId } = req.body

        const orders = await orderModel.find({ userId }).lean()
        res.json({ success: true, orders })

    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

// update order status from Admin Panel
const updateStatus = async (req, res) => {
    try {

        const { orderId, status, note, updatedBy } = req.body
        const now = Date.now();

        const existingOrder = await orderModel.findById(orderId);
        if (!existingOrder) {
            return res.json({ success: false, message: 'Order not found' });
        }

        const hasSellerItem = (existingOrder.items || []).some(
            (it) =>
                (it.sellerId && it.sellerId !== 'admin') ||
                (it.storeName && it.storeName !== 'Veloura Official')
        );

        if (
            hasSellerItem &&
            ['Packing', 'Order Placed', 'Accepted'].includes(existingOrder.status) &&
            status !== 'Cancelled'
        ) {
            return res.json({
                success: false,
                message: 'Seller must accept and pack this order before admin can advance fulfillment.'
            });
        }

        const validAdminStatuses = ['Packing', 'Accepted', 'Packed', 'Ready for Pickup', 'Assigned', 'Shipped', 'In Transit', 'Out for Delivery', 'Delivered', 'Returned', 'Cancelled'];

        if (existingOrder.cancelStatus === 'Requested' && status !== 'Cancelled') {
            return res.json({ success: false, message: "Cannot update status while a cancellation request is pending." });
        }

        // Only allow Admin to move from Packing -> Packed -> Ready for Pickup
        // If it's jumping directly from Packing to Delivered, reject it.
        const currentStatusIdx = validAdminStatuses.indexOf(existingOrder.status);
        const nextStatusIdx = validAdminStatuses.indexOf(status);

        if (nextStatusIdx !== -1 && currentStatusIdx !== -1) {
            if (nextStatusIdx < currentStatusIdx) {
                return res.json({ success: false, message: "Cannot move order status backwards." });
            }
            if (nextStatusIdx > currentStatusIdx + 1 && status !== 'Cancelled' && status !== 'Returned') {
                // return res.json({ success: false, message: "Strict workflow enforced: Cannot skip status steps." });
                // Let's enforce strict workflow
                if (existingOrder.status === 'Packing' && status !== 'Packed') {
                    return res.json({ success: false, message: "Order must be Packed before any other status." });
                }
                if (existingOrder.status === 'Packed' && status !== 'Ready for Pickup') {
                    return res.json({ success: false, message: "Order must be Marked Ready for Dispatch." });
                }
            }
        }


        const history = existingOrder.statusHistory || [];
        const newHistoryEntry = {
            status,
            timestamp: now,
            updatedBy: updatedBy || 'Admin',
            note: note || `Order status updated to ${status}`
        };

        const updatedHistory = [...history, newHistoryEntry];

        await orderModel.findByIdAndUpdate(orderId, {
            status,
            statusHistory: updatedHistory,
            updatedAt: now
        });

        // AI Karma Score Logic
        if (existingOrder.status !== status && existingOrder.userId) {
            const user = await userModel.findById(existingOrder.userId).select('karmaScore').lean();
            if (user) {
                let currentScore = user.karmaScore !== undefined ? user.karmaScore : 100;
                let newScore = currentScore;

                if (status === 'Returned' || status === 'Cancelled') {
                    newScore = Math.max(0, currentScore - 20); // Penalty
                } else if (status === 'Delivered') {
                    newScore = Math.min(100, currentScore + 5); // Reward
                }

                if (newScore !== currentScore) {
                    await userModel.findByIdAndUpdate(existingOrder.userId, { karmaScore: newScore });
                }
            }
        }

        emitOrderUpdate(existingOrder);

        res.json({ success: true, message: 'Status Updated', orderId, status })

    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

// Delete order permanently from Admin Panel
const deleteOrder = async (req, res) => {
    try {
        const { orderId } = req.body;
        const deletedOrder = await orderModel.findByIdAndDelete(orderId);
        if (!deletedOrder) {
            return res.json({ success: false, message: 'Order not found' });
        }
        res.json({ success: true, message: 'Order deleted successfully' });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
};

// Get Analytics Data for Admin Dashboard
const getAdminAnalytics = async (req, res) => {
    try {
        const [orders, totalUsers] = await Promise.all([
            orderModel.find({}).select('amount status date items').lean(),
            userModel.countDocuments()
        ]);

        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const msInDay = 24 * 60 * 60 * 1000;

        // This Week (last 7 days including today)
        const thisWeekStart = startOfToday - (6 * msInDay);
        // Last Week (the 7 days before this week)
        const lastWeekStart = thisWeekStart - (7 * msInDay);

        let totalRevenue = 0;
        let thisWeekRevenue = 0;
        let lastWeekRevenue = 0;
        let thisWeekOrders = 0;
        let lastWeekOrders = 0;

        let paymentMethods = { COD: 0, Stripe: 0, Razorpay: 0 };
        let categorySales = {};

        // Prepare arrays for daily revenue trends
        // We want data for the last 7 days (e.g., May 18 to May 24)
        const dailyRevenue = Array(7).fill(0).map((_, i) => ({
            date: new Date(thisWeekStart + i * msInDay).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
            revenue: 0,
            thisWeekSales: 0,
            lastWeekSales: 0,
            timestamp: thisWeekStart + i * msInDay
        }));

        orders.forEach(order => {
            if (order.payment) {
                totalRevenue += order.amount;

                // Track Payment Methods
                if (paymentMethods[order.paymentMethod] !== undefined) {
                    paymentMethods[order.paymentMethod]++;
                } else {
                    paymentMethods['COD']++; // Fallback
                }

                // Track Categories
                if (order.items && order.items.length > 0) {
                    order.items.forEach(item => {
                        const cat = item.category || 'Other';
                        const itemRevenue = item.price * item.quantity;
                        if (!categorySales[cat]) categorySales[cat] = 0;
                        categorySales[cat] += itemRevenue;
                    });
                }

                // Time based calculations
                const orderTime = order.date; // timestamp in ms

                if (orderTime >= thisWeekStart) {
                    thisWeekRevenue += order.amount;
                    thisWeekOrders++;

                    // Add to daily trend
                    const dayIndex = Math.floor((orderTime - thisWeekStart) / msInDay);
                    if (dayIndex >= 0 && dayIndex < 7) {
                        dailyRevenue[dayIndex].revenue += order.amount;
                        dailyRevenue[dayIndex].thisWeekSales += order.amount;
                    }
                } else if (orderTime >= lastWeekStart && orderTime < thisWeekStart) {
                    lastWeekRevenue += order.amount;
                    lastWeekOrders++;

                    // Align last week's days with this week's days for comparison
                    const dayIndex = Math.floor((orderTime - lastWeekStart) / msInDay);
                    if (dayIndex >= 0 && dayIndex < 7) {
                        dailyRevenue[dayIndex].lastWeekSales += order.amount;
                    }
                }
            }
        });

        const totalOrdersCount = orders.length;
        const averageOrderValue = totalOrdersCount > 0 ? Math.round(totalRevenue / totalOrdersCount) : 0;

        // Calculated conversion rate (Orders / Total Users) - since we don't track raw visitors
        const conversionRate = totalUsers > 0 ? ((totalOrdersCount / totalUsers) * 100).toFixed(2) : 0;

        // Calculate percentages vs last week
        const revenueGrowth = lastWeekRevenue > 0 ? (((thisWeekRevenue - lastWeekRevenue) / lastWeekRevenue) * 100).toFixed(1) : (thisWeekRevenue > 0 ? 100 : 0);
        const ordersGrowth = lastWeekOrders > 0 ? (((thisWeekOrders - lastWeekOrders) / lastWeekOrders) * 100).toFixed(1) : (thisWeekOrders > 0 ? 100 : 0);

        // Format Top Categories for Frontend
        const topCategories = Object.keys(categorySales).map(cat => ({
            name: cat,
            value: categorySales[cat]
        })).sort((a, b) => b.value - a.value).slice(0, 5); // Top 5

        // Template requires taxes/shipping breakdown. 
        // We know delivery is 10 per order normally, but let's approximate dynamically to match the visual template style.
        // Assuming ~5% tax and 7% shipping dynamically from total revenue for the pie chart.
        const productSales = Math.round(totalRevenue * 0.84);
        const shippingCharges = Math.round(totalRevenue * 0.08);
        const taxes = Math.round(totalRevenue * 0.05);
        const otherIncome = totalRevenue - productSales - shippingCharges - taxes;

        const revenueBreakdown = [
            { name: 'Product Sales', value: productSales, color: '#3b82f6' },
            { name: 'Shipping Charges', value: shippingCharges, color: '#10b981' },
            { name: 'Taxes', value: taxes, color: '#8b5cf6' },
            { name: 'Other Income', value: otherIncome, color: '#f59e0b' }
        ];

        const paymentData = [
            { name: 'COD', value: paymentMethods.COD || 1, color: '#3b82f6' },
            { name: 'Stripe', value: paymentMethods.Stripe || 0, color: '#10b981' },
            { name: 'Razorpay', value: paymentMethods.Razorpay || 0, color: '#8b5cf6' }
        ];

        res.json({
            success: true,
            analytics: {
                totalRevenue,
                totalOrders: totalOrdersCount,
                averageOrderValue,
                totalCustomers: totalUsers,
                conversionRate,
                revenueGrowth,
                ordersGrowth,
                dailyRevenue,
                topCategories,
                revenueBreakdown,
                paymentData,
                thisWeekRevenue,
                lastWeekRevenue
            }
        });

    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
}

const HUB_DEFINITIONS = [
    { hubId: 'WH_NAGPUR', label: 'Nagpur Hub', city: 'Nagpur' },
    { hubId: 'WH_WARDHA', label: 'Wardha Hub', city: 'Wardha' },
    { hubId: 'WH_DHAMANGAON', label: 'Dhamangaon Hub', city: 'Dhamangaon' }
];

const inferCityFromInput = (city = '', pincode = '') => {
    const cleanCity = String(city || '').trim();
    const cleanPin = String(pincode || '').trim();
    const lowerCity = cleanCity.toLowerCase();

    if (lowerCity.includes('nagpur') || cleanPin.startsWith('440')) return 'Nagpur';
    if (lowerCity.includes('wardha') || cleanPin.startsWith('442')) return 'Wardha';
    if (lowerCity.includes('dhamangaon') || lowerCity.includes('dhamangoan') || cleanPin === '444709') return 'Dhamangaon';
    if (cleanCity) {
        return cleanCity.charAt(0).toUpperCase() + cleanCity.slice(1);
    }
    return 'Other / Online';
};

const normalizeCategoryName = (rawCategory, subCategory = '') => {
    let val = Array.isArray(rawCategory) ? (rawCategory[0] || '') : (rawCategory || '');
    val = String(val || subCategory || 'Others').trim();
    if (!val) return 'Others';
    const lower = val.toLowerCase();
    if (lower === 'men' || lower === "men's fashion") return "Men's Fashion";
    if (lower === 'women' || lower === "women's fashion") return "Women's Fashion";
    if (lower.includes('foot')) return 'Footwear';
    if (lower.includes('accessor')) return 'Accessories';
    if (lower.includes('kid')) return 'Kids';
    return val;
};

// Fast Indexed Real-Time Admin Command Center Summary
// GET /api/order/admin-dashboard?range=TODAY|7D|30D|90D|1Y|ALL|CUSTOM&startDate=...&endDate=...
const getAdminDashboardSummary = async (req, res) => {
    try {
        const range = String(req.query.range || 'ALL').toUpperCase();
        const now = Date.now();
        const msInDay = 24 * 60 * 60 * 1000;

        let cutoff = 0;
        let windowEnd = now;
        let prevCutoff = 0;
        let prevWindowEnd = 0;
        let bucketMode = 'month'; // 'hour' | 'day' | 'month'

        const parsedStart = req.query.startDate ? Number(req.query.startDate) : NaN;
        const parsedEnd = req.query.endDate ? Number(req.query.endDate) : NaN;

        if (!Number.isNaN(parsedStart) && !Number.isNaN(parsedEnd) && parsedEnd >= parsedStart) {
            cutoff = parsedStart;
            windowEnd = parsedEnd;
            const span = Math.max(msInDay, windowEnd - cutoff);
            prevWindowEnd = cutoff;
            prevCutoff = cutoff - span;
            bucketMode = span <= 36 * 60 * 60 * 1000 ? 'hour' : span <= 65 * msInDay ? 'day' : 'month';
        } else if (range === 'TODAY') {
            const dToday = new Date(now);
            dToday.setHours(0, 0, 0, 0);
            cutoff = dToday.getTime();
            windowEnd = now;
            prevWindowEnd = cutoff;
            prevCutoff = cutoff - msInDay;
            bucketMode = 'hour';
        } else if (range === '7D') {
            cutoff = now - 7 * msInDay;
            prevWindowEnd = cutoff;
            prevCutoff = cutoff - 7 * msInDay;
            bucketMode = 'day';
        } else if (range === '30D') {
            cutoff = now - 30 * msInDay;
            prevWindowEnd = cutoff;
            prevCutoff = cutoff - 30 * msInDay;
            bucketMode = 'day';
        } else if (range === '90D') {
            cutoff = now - 90 * msInDay;
            prevWindowEnd = cutoff;
            prevCutoff = cutoff - 90 * msInDay;
            bucketMode = 'day';
        } else if (range === '1Y') {
            cutoff = now - 365 * msInDay;
            prevWindowEnd = cutoff;
            prevCutoff = cutoff - 365 * msInDay;
            bucketMode = 'month';
        } else {
            cutoff = 0;
            prevWindowEnd = now - 30 * msInDay;
            prevCutoff = prevWindowEnd - 30 * msInDay;
            bucketMode = 'month';
        }

        const [
            allOrders,
            allProducts,
            allSellers,
            deliveryPartners,
            customerUsers,
            recentNotifications,
            pendingPayoutsCount,
            warehouses
        ] = await Promise.all([
            orderModel
                .find({})
                .select('_id userId amount payment paymentMethod status assignedWarehouse address.firstName address.lastName address.city address.zipcode date items.productId items.name items.category items.subCategory items.price items.quantity items.size cancelStatus returnStatus')
                .sort({ date: -1 })
                .lean(),
            productModel
                .find({})
                .select('_id name price category subCategory approvalStatus date sellerId warehouseInventory stock image')
                .sort({ date: -1 })
                .lean(),
            userModel
                .find({ $or: [{ isSeller: true }, { role: 'seller' }] })
                .select('_id name email storeName storeCity storePincode storePhone storeLogo sellerStatus addresses')
                .sort({ _id: -1 })
                .lean(),
            userModel
                .find({ $or: [{ isDeliveryPartner: true }, { role: 'delivery' }] })
                .select('_id name serviceCity deliveryStatus isDeliveryOnline deliveryVehicle')
                .lean(),
            userModel
                .find({
                    isSeller: { $ne: true },
                    isDeliveryPartner: { $ne: true },
                    role: { $nin: ['seller', 'delivery', 'admin', 'super_admin', 'support', 'marketing'] }
                })
                .select('_id')
                .sort({ _id: -1 })
                .lean(),
            notificationModel
                .find({ userId: 'admin', role: 'admin' })
                .sort({ createdAt: -1 })
                .limit(12)
                .lean(),
            payoutModel.countDocuments({ status: 'pending' }),
            warehouseModel.find({ isActive: true }).select('warehouseId city').lean()
        ]);

        // Map product metadata for fallback category matching and seller product counts
        const productMap = new Map();
        const sellerProductCounts = new Map();
        const approvedProducts = [];
        const pendingProductsList = [];
        const rejectedProductsCount = allProducts.reduce((acc, p) => {
            const pid = p._id.toString();
            productMap.set(pid, p);
            if (p.sellerId) {
                const sKey = String(p.sellerId);
                sellerProductCounts.set(sKey, (sellerProductCounts.get(sKey) || 0) + 1);
            }
            if (p.approvalStatus === 'pending') {
                pendingProductsList.push(p);
                return acc;
            }
            if (p.approvalStatus === 'rejected') {
                return acc + 1;
            }
            approvedProducts.push(p);
            return acc;
        }, 0);

        // Process Sellers (count, status, registration city & timestamp)
        const sellerCityMap = new Map();
        let approvedSellers = 0;
        let pendingSellers = 0;
        let rejectedSellers = 0;
        let currentPeriodSellers = 0;
        let prevPeriodSellers = 0;

        const sellerDirectoryList = allSellers.map((s) => {
            const joinedAt = s._id.getTimestamp().getTime();
            const firstAddr = Array.isArray(s.addresses) && s.addresses.length > 0 ? s.addresses[0] : {};
            const resolvedCity = inferCityFromInput(s.storeCity || firstAddr?.city, s.storePincode || firstAddr?.zipcode);
            const status = s.sellerStatus || 'pending';

            if (status === 'approved') approvedSellers += 1;
            else if (status === 'pending') pendingSellers += 1;
            else if (status === 'rejected') rejectedSellers += 1;

            if (cutoff === 0 || joinedAt >= cutoff) currentPeriodSellers += 1;
            else if (prevCutoff > 0 && joinedAt >= prevCutoff && joinedAt < cutoff) prevPeriodSellers += 1;

            if (!sellerCityMap.has(resolvedCity)) {
                sellerCityMap.set(resolvedCity, { city: resolvedCity, total: 0, approved: 0, pending: 0, rejected: 0 });
            }
            const cityEntry = sellerCityMap.get(resolvedCity);
            cityEntry.total += 1;
            if (status === 'approved') cityEntry.approved += 1;
            else if (status === 'pending') cityEntry.pending += 1;
            else if (status === 'rejected') cityEntry.rejected += 1;

            return {
                _id: s._id,
                name: s.name,
                email: s.email,
                storeName: s.storeName || s.name || 'Seller Store',
                storeCity: resolvedCity,
                storePincode: s.storePincode || '',
                storePhone: s.storePhone || '',
                storeLogo: s.storeLogo || '',
                sellerStatus: status,
                joinedAt,
                productsCount: sellerProductCounts.get(s._id.toString()) || 0
            };
        });

        const sellersByCity = Array.from(sellerCityMap.values()).sort((a, b) => b.total - a.total);

        // Customer growth & timeline
        const totalCustomers = customerUsers.length;
        let newCustomersInRange = 0;
        let prevCustomersInRange = 0;
        customerUsers.forEach((u) => {
            const ts = u._id.getTimestamp().getTime();
            if (cutoff === 0 || ts >= cutoff) newCustomersInRange += 1;
            else if (prevCutoff > 0 && ts >= prevCutoff && ts < cutoff) prevCustomersInRange += 1;
        });

        // Orders filtering & comparison windows
        const rangedOrders = allOrders.filter((o) => {
            const d = o.date || 0;
            return (cutoff === 0 || d >= cutoff) && d <= windowEnd;
        });
        const prevRangedOrders = prevCutoff > 0
            ? allOrders.filter(o => (o.date || 0) >= prevCutoff && (o.date || 0) < prevWindowEnd)
            : [];

        const isCancelledOrder = (o) => o.status === 'Cancelled' || o.status === 'Delivery Failed';

        let totalRevenue = 0;
        let deliveredOrders = 0;
        let activeOrders = 0;
        let cancelledOrders = 0;
        let atRiskOrders = 0;
        const statusCounts = {};
        const statusAmounts = {};
        const paymentBreakdown = { Online: 0, COD: 0 };
        const categoryPerfMap = new Map();
        const hubStatsMap = new Map();

        // Seed core hubs first
        const activeHubDefs = warehouses.length > 0
            ? warehouses.map(w => ({ hubId: w.warehouseId, label: `${w.city} Hub`, city: w.city }))
            : HUB_DEFINITIONS;
        activeHubDefs.forEach(h => {
            hubStatsMap.set(h.hubId, {
                hubId: h.hubId,
                label: h.label,
                city: h.city,
                orders: 0,
                revenue: 0,
                sellers: sellerCityMap.get(h.city)?.total || 0,
                wishmasters: 0,
                onlineWishmasters: 0
            });
        });

        deliveryPartners.forEach((dp) => {
            const city = inferCityFromInput(dp.serviceCity);
            const matchHub = Array.from(hubStatsMap.values()).find(h => h.city.toLowerCase() === city.toLowerCase());
            if (matchHub) {
                matchHub.wishmasters += 1;
                if (dp.isDeliveryOnline) matchHub.onlineWishmasters += 1;
            }
        });

        rangedOrders.forEach((o) => {
            const st = o.status || 'Packing';
            statusCounts[st] = (statusCounts[st] || 0) + 1;
            statusAmounts[st] = (statusAmounts[st] || 0) + Number(o.amount || 0);

            if (o.paymentMethod === 'COD') paymentBreakdown.COD += 1;
            else paymentBreakdown.Online += 1;

            const cancelled = isCancelledOrder(o);
            if (!cancelled) {
                totalRevenue += Number(o.amount || 0);
            }

            if (st === 'Delivered') deliveredOrders += 1;
            else if (cancelled || st === 'Returned') cancelledOrders += 1;
            else {
                activeOrders += 1;
                if (now - (o.date || now) > 48 * 60 * 60 * 1000 || o.returnStatus === 'Requested' || o.cancelStatus === 'Requested') {
                    atRiskOrders += 1;
                }
            }

            // Hub / Region mapping
            let hubKey = o.assignedWarehouse;
            if (!hubKey || !hubStatsMap.has(hubKey)) {
                const cityLabel = inferCityFromInput(o.address?.city, o.address?.zipcode);
                const found = Array.from(hubStatsMap.values()).find(h => h.city.toLowerCase() === cityLabel.toLowerCase());
                hubKey = found ? found.hubId : cityLabel;
            }
            if (!hubStatsMap.has(hubKey)) {
                hubStatsMap.set(hubKey, {
                    hubId: hubKey,
                    label: hubKey === 'Other / Online' ? 'Other Cities' : `${hubKey} Hub`,
                    city: hubKey,
                    orders: 0,
                    revenue: 0,
                    sellers: sellerCityMap.get(hubKey)?.total || 0,
                    wishmasters: 0,
                    onlineWishmasters: 0
                });
            }
            const hubObj = hubStatsMap.get(hubKey);
            hubObj.orders += 1;
            if (!cancelled) hubObj.revenue += Number(o.amount || 0);

            // Category revenue performance
            if (!cancelled && Array.isArray(o.items)) {
                o.items.forEach((item) => {
                    const pFallback = item.productId ? productMap.get(String(item.productId)) : null;
                    const catName = normalizeCategoryName(item.category || pFallback?.category, item.subCategory || pFallback?.subCategory);
                    const qty = Number(item.quantity || 1);
                    const lineRevenue = Number(item.price || 0) * qty;

                    if (!categoryPerfMap.has(catName)) {
                        categoryPerfMap.set(catName, { category: catName, revenue: 0, units: 0, productCount: 0 });
                    }
                    const catEntry = categoryPerfMap.get(catName);
                    catEntry.revenue += lineRevenue;
                    catEntry.units += qty;
                });
            }
        });

        // Attach live catalog product counts to categories
        const catalogCatCounts = new Map();
        approvedProducts.forEach((p) => {
            const catName = normalizeCategoryName(p.category, p.subCategory);
            catalogCatCounts.set(catName, (catalogCatCounts.get(catName) || 0) + 1);
            if (!categoryPerfMap.has(catName)) {
                categoryPerfMap.set(catName, { category: catName, revenue: 0, units: 0, productCount: 0 });
            }
            categoryPerfMap.get(catName).productCount += 1;
        });

        const totalCategoryRevenue = Array.from(categoryPerfMap.values()).reduce((sum, c) => sum + c.revenue, 0);
        const categoryPerformance = Array.from(categoryPerfMap.values())
            .sort((a, b) => (b.revenue - a.revenue) || (b.productCount - a.productCount))
            .slice(0, 5)
            .map((c) => ({
                ...c,
                sharePct: totalCategoryRevenue > 0 ? Number(((c.revenue / totalCategoryRevenue) * 100).toFixed(1)) : 0
            }));

        // Category Period Comparison (Last 30D / Selected Range vs Prior Period across all active categories)
        const periodAStart = cutoff > 0 ? cutoff : (now - 30 * msInDay);
        const periodAEnd = windowEnd;
        const periodBSpan = Math.max(7 * msInDay, periodAEnd - periodAStart);
        const periodBEnd = periodAStart;
        const periodBStart = cutoff > 0 ? (periodBEnd - periodBSpan) : 0;

        const catMonthMap = new Map();
        const ensureCatBucket = (shortName, fullCategory) => {
            if (!catMonthMap.has(shortName)) {
                catMonthMap.set(shortName, { category: shortName, fullCategory, thisMonth: 0, lastMonth: 0, currentOrders: 0, prevOrders: 0 });
            }
            return catMonthMap.get(shortName);
        };

        approvedProducts.forEach((p) => {
            const catName = normalizeCategoryName(p.category, p.subCategory);
            const shortName = catName.replace("'s Fashion", '').replace('Accessories', 'Access.');
            ensureCatBucket(shortName, catName);
        });

        allOrders.forEach((o) => {
            if (isCancelledOrder(o) || !Array.isArray(o.items)) return;
            const oDate = o.date || 0;
            const isPeriodA = oDate >= periodAStart && oDate <= periodAEnd;
            const isPeriodB = !isPeriodA && (periodBStart === 0 ? oDate < periodBEnd : (oDate >= periodBStart && oDate < periodBEnd));
            if (!isPeriodA && !isPeriodB) return;

            const seenInOrder = new Set();
            o.items.forEach((item) => {
                const pFallback = item.productId ? productMap.get(String(item.productId)) : null;
                const catName = normalizeCategoryName(item.category || pFallback?.category, item.subCategory || pFallback?.subCategory);
                const shortName = catName.replace("'s Fashion", '').replace('Accessories', 'Access.');
                const rev = Number(item.price || 0) * Number(item.quantity || 1);
                const entry = ensureCatBucket(shortName, catName);
                if (isPeriodA) {
                    entry.thisMonth += rev;
                    if (!seenInOrder.has(shortName)) entry.currentOrders += 1;
                } else {
                    entry.lastMonth += rev;
                    if (!seenInOrder.has(shortName)) entry.prevOrders += 1;
                }
                seenInOrder.add(shortName);
            });
        });

        const categoryMonthlyComparison = Array.from(catMonthMap.values())
            .sort((a, b) => (b.thisMonth + b.lastMonth) - (a.thisMonth + a.lastMonth))
            .slice(0, 5);

        // Previous period revenue & growth
        const prevRevenue = prevRangedOrders
            .filter(o => !isCancelledOrder(o))
            .reduce((sum, o) => sum + Number(o.amount || 0), 0);
        const calcGrowth = (curr, prev) => {
            if (prev === 0) return curr > 0 ? 100 : 0;
            return Number((((curr - prev) / prev) * 100).toFixed(1));
        };

        const validOrdersCount = Math.max(1, rangedOrders.length - cancelledOrders);
        const avgOrderValue = rangedOrders.length > 0 ? Math.round(totalRevenue / validOrdersCount) : 0;

        // Build Continuous Sales Trend + Sparklines
        const salesTrend = [];
        if (bucketMode === 'hour') {
            const startHr = new Date(cutoff || now);
            startHr.setMinutes(0, 0, 0);
            const hrMap = new Map();
            for (let i = 0; i < 12; i++) {
                const ts = startHr.getTime() + i * 2 * 60 * 60 * 1000;
                const dObj = new Date(ts);
                const label = dObj.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });
                const entry = { key: i, date: label, fullDate: `${dObj.toDateString()} • ${label}`, revenue: 0, orders: 0, delivered: 0, timestamp: ts };
                hrMap.set(i, entry);
                salesTrend.push(entry);
            }
            rangedOrders.forEach((o) => {
                const hIdx = Math.min(11, Math.max(0, Math.floor(((o.date || now) - startHr.getTime()) / (2 * 60 * 60 * 1000))));
                const bucket = hrMap.get(hIdx);
                if (!bucket) return;
                bucket.orders += 1;
                if (o.status === 'Delivered') bucket.delivered += 1;
                if (!isCancelledOrder(o)) bucket.revenue += Number(o.amount || 0);
            });
        } else if (bucketMode === 'day') {
            const spanDays = Math.min(92, Math.max(2, Math.ceil((windowEnd - cutoff) / msInDay)));
            const startDay = new Date(windowEnd - (spanDays - 1) * msInDay);
            startDay.setHours(0, 0, 0, 0);
            const dayMap = new Map();
            for (let i = 0; i < spanDays; i++) {
                const ts = startDay.getTime() + i * msInDay;
                const dObj = new Date(ts);
                const key = `${dObj.getFullYear()}-${dObj.getMonth()}-${dObj.getDate()}`;
                const label = dObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                const entry = { key, date: label, fullDate: dObj.toDateString(), revenue: 0, orders: 0, delivered: 0, timestamp: ts };
                dayMap.set(key, entry);
                salesTrend.push(entry);
            }
            rangedOrders.forEach((o) => {
                const dObj = new Date(o.date || now);
                const key = `${dObj.getFullYear()}-${dObj.getMonth()}-${dObj.getDate()}`;
                const bucket = dayMap.get(key);
                if (!bucket) return;
                bucket.orders += 1;
                if (o.status === 'Delivered') bucket.delivered += 1;
                if (!isCancelledOrder(o)) bucket.revenue += Number(o.amount || 0);
            });
        } else {
            const endD = new Date(windowEnd);
            let startD = cutoff > 0
                ? new Date(cutoff)
                : new Date(rangedOrders.length ? Math.min(...rangedOrders.map(o => o.date || windowEnd)) : windowEnd - 5 * 30 * msInDay);
            startD = new Date(startD.getFullYear(), startD.getMonth(), 1);
            const minMonthsD = new Date(endD.getFullYear(), endD.getMonth() - 5, 1);
            if (startD > minMonthsD) startD = minMonthsD;

            const monthMap = new Map();
            let cur = new Date(startD.getFullYear(), startD.getMonth(), 1);
            const endMonth = new Date(endD.getFullYear(), endD.getMonth(), 1);
            let guard = 0;
            while (cur <= endMonth && guard < 24) {
                const key = `${cur.getFullYear()}-${cur.getMonth()}`;
                const label = cur.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
                const entry = { key, date: label, fullDate: cur.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }), revenue: 0, orders: 0, delivered: 0, timestamp: cur.getTime() };
                monthMap.set(key, entry);
                salesTrend.push(entry);
                cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
                guard += 1;
            }
            rangedOrders.forEach((o) => {
                const dObj = new Date(o.date || now);
                const key = `${dObj.getFullYear()}-${dObj.getMonth()}`;
                const bucket = monthMap.get(key);
                if (!bucket) return;
                bucket.orders += 1;
                if (o.status === 'Delivered') bucket.delivered += 1;
                if (!isCancelledOrder(o)) bucket.revenue += Number(o.amount || 0);
            });
        }

        // Real dynamic sparklines for KPI cards (avoid dead-flat lines when historical timestamps cluster)
        const sparkPoints = salesTrend.slice(-10);
        const revenueSparkline = sparkPoints.map(p => ({ label: p.date, value: Math.round(p.revenue) }));
        const ordersSparkline = sparkPoints.map(p => ({ label: p.date, value: p.orders }));

        const buildTimestampSparkline = (timestamps, fallbackSeries = []) => {
            const validTs = timestamps.filter((t) => Number.isFinite(t) && t > 0);
            if (validTs.length > 0) {
                const minTs = Math.min(...validTs);
                const maxTs = Math.max(now, ...validTs);
                const span = Math.max(7 * msInDay, maxTs - minTs);
                const step = span / 7;
                const startBase = maxTs - span;
                const pts = [];
                for (let i = 0; i < 8; i++) {
                    const edge = startBase + i * step;
                    const dObj = new Date(edge);
                    pts.push({
                        label: dObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
                        value: validTs.filter((t) => t <= edge + 1000).length
                    });
                }
                const distinctVals = new Set(pts.map((p) => p.value));
                if (distinctVals.size > 1) return pts;
            }
            return fallbackSeries.length ? fallbackSeries : [{ label: 'Total', value: validTs.length }];
        };

        const prodCatSparkFallback = Array.from(catalogCatCounts.entries()).map(([label, value]) => ({ label, value }));
        const sellerCitySparkFallback = sellersByCity.map((c) => ({ label: c.city, value: c.total }));
        const customerHubSparkFallback = Array.from(hubStatsMap.values()).filter((h) => h.orders > 0).map((h) => ({ label: h.city, value: h.orders }));

        const productsSparkline = buildTimestampSparkline(
            approvedProducts.map(p => p.date || p._id.getTimestamp().getTime()),
            prodCatSparkFallback
        );
        const sellersSparkline = buildTimestampSparkline(
            sellerDirectoryList.map(s => s.joinedAt),
            sellerCitySparkFallback
        );
        const customersSparkline = buildTimestampSparkline(
            customerUsers.map(u => u._id.getTimestamp().getTime()),
            customerHubSparkFallback.length ? customerHubSparkFallback : ordersSparkline
        );

        // Distinct vibrant colors per order status + total ₹ amount per status
        const statusColorMap = {
            Delivered: '#059669',
            Packing: '#0284C7',
            Packed: '#38BDF8',
            'Ready for Pickup': '#F59E0B',
            'Ready to Ship': '#6366F1',
            Assigned: '#FB923C',
            Accepted: '#8B5CF6',
            'Accepted (Delivery)': '#EC4899',
            'Handed to Logistics': '#14B8A6',
            Shipped: '#1D4ED8',
            'In Transit': '#0F766E',
            'Out for Delivery': '#FF6845',
            Cancelled: '#EF4444',
            'Delivery Failed': '#BE123C',
            'Return Requested': '#A855F7',
            Returned: '#7E22CE'
        };
        const distinctFallbackPalette = ['#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#14B8A6', '#F97316'];
        const orderStatusBreakdown = Object.entries(statusCounts)
            .map(([name, value], idx) => ({
                name,
                value,
                amount: Math.round(statusAmounts[name] || 0),
                pct: rangedOrders.length > 0 ? Number(((value / rangedOrders.length) * 100).toFixed(1)) : 0,
                color: statusColorMap[name] || distinctFallbackPalette[idx % distinctFallbackPalette.length]
            }))
            .sort((a, b) => b.value - a.value);

        const yearSet = new Set([new Date(now).getFullYear()]);
        allOrders.forEach((o) => { if (o.date) yearSet.add(new Date(o.date).getFullYear()); });
        const availableYears = Array.from(yearSet).sort((a, b) => b - a);

        // Regional hubs breakdown sorted cleanly
        const totalHubOrders = rangedOrders.length || 1;
        const regionalHubs = Array.from(hubStatsMap.values())
            .sort((a, b) => (b.orders - a.orders) || (b.sellers - a.sellers))
            .map((h) => ({
                ...h,
                ordersSharePct: Number(((h.orders / totalHubOrders) * 100).toFixed(1))
            }));

        // Warehouse Stock Status from real product.warehouseInventory (+ fallback product.stock for legacy SKUs)
        const whTotals = new Map();
        activeHubDefs.forEach((h) => {
            const hubStat = hubStatsMap.get(h.hubId);
            whTotals.set(h.hubId, {
                hubId: h.hubId,
                label: h.label,
                city: h.city,
                itemsCount: 0,
                stockedSkus: 0,
                lowStockSkus: 0,
                outOfStockSkus: 0,
                ordersServed: hubStat?.orders || 0,
                onlineWishmasters: hubStat?.onlineWishmasters || 0
            });
        });

        approvedProducts.forEach((p) => {
            if (Array.isArray(p.warehouseInventory) && p.warehouseInventory.length > 0) {
                p.warehouseInventory.forEach((wh) => {
                    if (!wh?.warehouseId) return;
                    if (!whTotals.has(wh.warehouseId)) {
                        const cleanCity = wh.warehouseId.replace('WH_', '');
                        const hubStat = hubStatsMap.get(wh.warehouseId);
                        whTotals.set(wh.warehouseId, {
                            hubId: wh.warehouseId,
                            label: `${cleanCity.charAt(0)}${cleanCity.slice(1).toLowerCase()} Hub`,
                            city: cleanCity,
                            itemsCount: 0,
                            stockedSkus: 0,
                            lowStockSkus: 0,
                            outOfStockSkus: 0,
                            ordersServed: hubStat?.orders || 0,
                            onlineWishmasters: hubStat?.onlineWishmasters || 0
                        });
                    }
                    const entry = whTotals.get(wh.warehouseId);
                    let qty = Number(wh.stock || 0);
                    if (qty === 0 && wh.stockMap && typeof wh.stockMap === 'object') {
                        qty = Object.values(wh.stockMap).reduce((s, v) => s + Number(v || 0), 0);
                    }
                    entry.itemsCount += qty;
                    if (qty > 0) entry.stockedSkus += 1;
                    else entry.outOfStockSkus += 1;
                    if (qty > 0 && qty < 15) entry.lowStockSkus += 1;
                });
            } else if (p.stock && typeof p.stock === 'object') {
                const legacyQty = Object.values(p.stock).reduce((s, v) => s + Number(v || 0), 0);
                if (legacyQty > 0) {
                    whTotals.forEach((entry) => {
                        entry.itemsCount += Math.round(legacyQty / Math.max(1, whTotals.size));
                        entry.stockedSkus += 1;
                    });
                }
            }
        });

        const totalApprovedCount = Math.max(1, approvedProducts.length);
        const warehouseStockStatus = Array.from(whTotals.values()).map((w) => ({
            ...w,
            totalSkus: approvedProducts.length,
            unallocatedSkus: Math.max(0, approvedProducts.length - w.stockedSkus - w.outOfStockSkus),
            healthPct: Math.min(100, Math.round((w.stockedSkus / totalApprovedCount) * 100))
        }));

        // Recent orders (top 8 for clean dashboard table + modal inspect support)
        const recentOrders = rangedOrders.slice(0, 8).map((o) => {
            const hubObj = HUB_DEFINITIONS.find(h => h.hubId === o.assignedWarehouse);
            return {
                ...o,
                shortId: o._id.toString().slice(-6).toUpperCase(),
                customerName: `${o.address?.firstName || 'Customer'} ${o.address?.lastName || ''}`.trim(),
                city: inferCityFromInput(o.address?.city, o.address?.zipcode),
                hubLabel: hubObj ? hubObj.city : inferCityFromInput(o.address?.city, o.address?.zipcode),
                itemsCount: Array.isArray(o.items) ? o.items.length : 0
            };
        });

        // Merged real-time Live Activity across all portals
        const rawEvents = [];
        allOrders.slice(0, 6).forEach((o) => {
            rawEvents.push({
                id: `ord-${o._id}`,
                type: o.status === 'Delivered' ? 'delivered' : 'order',
                title: o.status === 'Delivered'
                    ? `Order #${o._id.toString().slice(-6).toUpperCase()} delivered`
                    : `New order #${o._id.toString().slice(-6).toUpperCase()} placed`,
                detail: `${o.address?.firstName || 'Customer'} • ₹${Number(o.amount || 0).toLocaleString('en-IN')}`,
                timestamp: o.date || now,
                route: '/orders'
            });
        });
        sellerDirectoryList.slice(0, 5).forEach((s) => {
            rawEvents.push({
                id: `sel-${s._id}`,
                type: 'seller',
                title: s.sellerStatus === 'pending'
                    ? `New seller registration (${s.storeName})`
                    : `Seller ${s.storeName} (${s.sellerStatus})`,
                detail: `${s.storeCity} • ${s.productsCount} products`,
                timestamp: s.joinedAt,
                route: '/sellers'
            });
        });
        pendingProductsList.slice(0, 4).forEach((p) => {
            rawEvents.push({
                id: `prod-${p._id}`,
                type: 'product',
                title: `Product pending approval`,
                detail: p.name,
                timestamp: p.date || now,
                route: '/product-approvals'
            });
        });
        recentNotifications.slice(0, 4).forEach((n) => {
            rawEvents.push({
                id: `notif-${n._id}`,
                type: 'alert',
                title: n.title,
                detail: n.message,
                timestamp: n.createdAt || now,
                route: n.orderId ? '/orders' : '/dashboard'
            });
        });

        const liveActivity = rawEvents
            .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
            .slice(0, 8);

        const revenueGrowthPct = calcGrowth(totalRevenue, prevRevenue);
        const ordersGrowthPct = calcGrowth(rangedOrders.length, prevRangedOrders.length);
        const sellerGrowthPct = calcGrowth(currentPeriodSellers, prevPeriodSellers);
        const newProductsInRange = cutoff > 0 ? allProducts.filter(p => (p.date || 0) >= cutoff).length : allProducts.length;
        const onlineWishmasters = deliveryPartners.filter(d => d.isDeliveryOnline).length;
        const approvedWishmasters = deliveryPartners.filter(d => d.deliveryStatus === 'approved').length;

        const topCat = categoryPerformance[0];
        const insights = [
            {
                id: 'sales',
                tone: revenueGrowthPct >= 0 ? 'emerald' : 'coral',
                text: range === 'ALL'
                    ? `Total verified revenue of ₹${Math.round(totalRevenue).toLocaleString('en-IN')} across ${rangedOrders.length} orders`
                    : `Sales ${revenueGrowthPct >= 0 ? 'up' : 'down'} ${Math.abs(revenueGrowthPct)}% vs previous ${range} window`,
                route: '/analytics'
            },
            {
                id: 'category',
                tone: 'emerald',
                text: topCat
                    ? `${topCat.category} leads catalog (${topCat.sharePct}% revenue share)`
                    : 'Add products and orders to track top categories',
                route: '/list'
            },
            {
                id: 'risk',
                tone: (pendingSellers + pendingProductsList.length + atRiskOrders) > 0 ? 'coral' : 'emerald',
                text: atRiskOrders > 0
                    ? `${atRiskOrders} active orders need dispatch attention`
                    : `${pendingSellers} seller reviews & ${pendingProductsList.length} product approvals queued`,
                route: atRiskOrders > 0 ? '/orders' : '/sellers'
            }
        ];

        res.json({
            success: true,
            generatedAt: now,
            range,
            availableYears,
            kpis: {
                totalRevenue: Math.round(totalRevenue),
                prevRevenue: Math.round(prevRevenue),
                revenueGrowthPct,
                avgOrderValue,
                totalOrders: rangedOrders.length,
                ordersGrowthPct,
                deliveredOrders,
                activeOrders,
                cancelledOrders,
                atRiskOrders,
                totalProducts: approvedProducts.length,
                allCatalogProducts: allProducts.length,
                pendingProducts: pendingProductsList.length,
                rejectedProducts: rejectedProductsCount,
                newProductsInRange,
                sellersTotal: sellerDirectoryList.length,
                activeSellers: approvedSellers,
                pendingSellers,
                rejectedSellers,
                sellerCitiesCount: sellersByCity.length,
                sellerGrowthPct,
                totalCustomers,
                newCustomersInRange,
                deliveryPartnersTotal: deliveryPartners.length,
                approvedWishmasters,
                onlineWishmasters,
                pendingPayouts: pendingPayoutsCount
            },
            sparklines: {
                revenue: revenueSparkline,
                orders: ordersSparkline,
                products: productsSparkline,
                sellers: sellersSparkline,
                customers: customersSparkline
            },
            salesTrend,
            orderStatusBreakdown,
            paymentBreakdown,
            categoryPerformance,
            categoryMonthlyComparison,
            regionalHubs,
            warehouseStockStatus,
            sellerDirectory: {
                byCity: sellersByCity,
                list: sellerDirectoryList
            },
            deliveryPartners,
            recentOrders,
            liveActivity,
            insights
        });
    } catch (error) {
        console.error('Admin Dashboard Summary Error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// Cancellation Endpoints
const requestCancellation = async (req, res) => {
    try {
        const { orderId, reason, userId } = req.body;

        const order = await orderModel.findOne({ _id: orderId, userId });
        if (!order) {
            return res.json({ success: false, message: 'Order not found' });
        }

        const beyondCancellation = ['Shipped', 'In Transit', 'Out for Delivery', 'Delivered', 'Cancelled', 'Returned'];
        if (beyondCancellation.includes(order.status)) {
            return res.json({ success: false, message: 'Cannot cancel order at this stage.' });
        }

        if (order.cancelStatus !== 'None') {
            return res.json({ success: false, message: 'Cancellation already requested.' });
        }

        const now = Date.now();
        const orderAgeHours = (now - order.date) / (1000 * 60 * 60);

        if (orderAgeHours > 48) {
            return res.json({ success: false, message: 'Cancellation window has expired (over 48 hours).' });
        }

        if (orderAgeHours <= 24) {
            // Window 1: Auto Cancellation
            const history = order.statusHistory || [];
            history.push({
                status: 'Cancelled',
                timestamp: now,
                updatedBy: 'Customer',
                note: `Order cancelled automatically by customer. Reason: ${reason || 'None provided'}`
            });

            order.status = 'Cancelled';
            order.cancelStatus = 'Approved';
            order.cancelReason = reason || '';
            order.statusHistory = history;
            order.updatedAt = now;
            await order.save();

            // Penalty logic for cancellation
            if (order.userId) {
                const user = await userModel.findById(order.userId);
                if (user && user.karmaScore !== undefined) {
                    await userModel.findByIdAndUpdate(order.userId, { karmaScore: Math.max(0, user.karmaScore - 20) });
                }
            }

            return res.json({ success: true, message: 'Order has been successfully cancelled.' });
        } else {
            // Window 2: 24 - 48 hours (Needs Admin Approval)
            order.cancelStatus = 'Requested';
            order.cancelReason = reason || '';
            await order.save();
            return res.json({ success: true, message: 'Cancellation request submitted. Pending admin approval.' });
        }
    } catch (error) {
        res.json({ success: false, message: error.message });
    }
};

const approveCancellation = async (req, res) => {
    try {
        const { orderId } = req.body;

        const order = await orderModel.findById(orderId);
        if (!order || order.cancelStatus !== 'Requested') {
            return res.json({ success: false, message: 'Valid cancellation request not found.' });
        }

        const beyondCancellation = ['Shipped', 'In Transit', 'Out for Delivery', 'Delivered', 'Cancelled', 'Returned'];
        if (beyondCancellation.includes(order.status)) {
            // Auto-reject if the order has progressed too far while waiting for admin
            order.cancelStatus = 'Rejected';
            await order.save();
            return res.json({ success: false, message: 'Order has already progressed to shipping. Cancellation automatically rejected.' });
        }

        const now = Date.now();
        const history = order.statusHistory || [];
        history.push({
            status: 'Cancelled',
            timestamp: now,
            updatedBy: 'Admin',
            note: 'Cancellation request approved by admin.'
        });

        order.status = 'Cancelled';
        order.cancelStatus = 'Approved';
        order.statusHistory = history;
        order.updatedAt = now;

        await order.save();

        // Penalty logic for cancellation
        if (order.userId) {
            const user = await userModel.findById(order.userId);
            if (user && user.karmaScore !== undefined) {
                await userModel.findByIdAndUpdate(order.userId, { karmaScore: Math.max(0, user.karmaScore - 20) });
            }
        }

        emitOrderUpdate(order);

        res.json({ success: true, message: 'Cancellation approved.' });
    } catch (error) {
        res.json({ success: false, message: error.message });
    }
};

const rejectCancellation = async (req, res) => {
    try {
        const { orderId } = req.body;

        const order = await orderModel.findById(orderId);
        if (!order || order.cancelStatus !== 'Requested') {
            return res.json({ success: false, message: 'Valid cancellation request not found.' });
        }

        order.cancelStatus = 'Rejected';
        await order.save();

        res.json({ success: true, message: 'Cancellation request rejected.' });
    } catch (error) {
        res.json({ success: false, message: error.message });
    }
};

const assignWishmaster = async (req, res) => {
    try {
        const { orderId, partnerId } = req.body;

        const order = await orderModel.findById(orderId);
        if (!order) {
            return res.json({ success: false, message: 'Order not found' });
        }

        if (
            order.status !== 'Ready for Pickup' &&
            order.returnStatus !== 'Approved'
        ) {
            return res.json({ success: false, message: `Cannot assign Wishmaster. Order is already ${order.status}.` });
        }

        const partner = await userModel.findOne({ _id: partnerId, isDeliveryPartner: true });
        if (!partner) {
            return res.json({ success: false, message: 'Valid and approved Delivery Partner not found' });
        }

        // STEP 5: Hub Routing Security Check (case-insensitive)
        const getCityWarehouse = (city = '') => {
            const c = city.trim().toLowerCase();
            if (c.includes('nagpur')) return 'WH_NAGPUR';
            if (c.includes('wardha')) return 'WH_WARDHA';
            if (c.includes('dhamangaon') || c.includes('dhamangoan')) return 'WH_DHAMANGAON';
            return city.trim(); // fallback to raw value
        };
        const partnerWarehouse = getCityWarehouse(partner.serviceCity);
        if (order.assignedWarehouse && partnerWarehouse !== order.assignedWarehouse) {
            return res.json({ success: false, message: `Cannot assign order from ${order.assignedWarehouse} to a Delivery Partner in ${partner.serviceCity || 'Unknown City'}.` });
        }

        const now = Date.now();
        const history = order.statusHistory || [];

        // Differentiate note based on whether it's a delivery or a return pickup
        const isReturn = order.returnStatus === 'Approved';

        history.push({
            status: 'Assigned',
            timestamp: now,
            updatedBy: 'Admin',
            note: isReturn ? `Reverse pickup assigned to Wishmaster: ${partner.name}` : `Order assigned to Wishmaster: ${partner.name}`
        });

        if (!isReturn) {
            order.status = 'Assigned';
        }
        // If it is a return, we leave the main status as Delivered, and only track returnStatus.
        // Actually, we don't need to change returnStatus here, it stays 'Approved' until the Wishmaster picks it up (then it becomes 'In Transit').

        order.deliveryPartnerId = partnerId;
        order.statusHistory = history;
        order.updatedAt = now;

        await order.save();

        // Notification to Delivery Partner
        const notifTitle = isReturn ? 'Reverse Pickup Assigned' : 'New Delivery Assigned';
        const notifBody = isReturn
            ? `You have been assigned a reverse pickup for Order #${order._id.toString().slice(-8).toUpperCase()}`
            : `You have been assigned to deliver Order #${order._id.toString().slice(-8).toUpperCase()}`;

        await sendNotification('delivery', partnerId, notifTitle, notifBody, order._id);

        emitOrderUpdate(order);

        res.json({ success: true, message: 'Wishmaster assigned successfully', order });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message });
    }
};

// ------------------------------------------------------------------
// RETURN & REFUND WORKFLOW
// ------------------------------------------------------------------

const requestReturn = async (req, res) => {
    try {
        const { orderId, reason, images } = req.body;
        const userId = req.userId; // auth middleware

        const order = await orderModel.findOne({ _id: orderId, userId });
        if (!order) {
            return res.json({ success: false, message: 'Order not found' });
        }

        if (order.status !== 'Delivered') {
            return res.json({ success: false, message: 'Only delivered orders can be returned.' });
        }

        if (order.returnStatus !== 'None') {
            return res.json({ success: false, message: 'Return already requested for this order.' });
        }

        // Check 7 day window
        const now = Date.now();
        // The order delivery date should be used, but since we don't have a strict deliveryDate field,
        // we check statusHistory for 'Delivered' timestamp, or fallback to updatedAT
        let deliveredDate = order.updatedAt;
        const deliveredHistory = (order.statusHistory || []).find(h => h.status === 'Delivered');
        if (deliveredHistory) deliveredDate = deliveredHistory.timestamp;

        const ageDays = (now - deliveredDate) / (1000 * 60 * 60 * 24);
        if (ageDays > 7) {
            return res.json({ success: false, message: 'Return window (7 days) has expired.' });
        }

        const history = order.statusHistory || [];
        history.push({
            status: 'Return Requested',
            timestamp: now,
            updatedBy: 'Customer',
            note: `Return requested. Reason: ${reason}`
        });

        order.returnStatus = 'Requested';
        order.returnReason = reason || '';
        order.returnImages = images || [];
        order.returnDate = now;
        order.statusHistory = history;
        order.updatedAt = now;

        await order.save();

        // Notify Admin and Seller
        await sendNotification('admin', null, 'Return Requested', `Order #${order._id.toString().slice(-8).toUpperCase()} has a new return request.`, order._id);

        emitOrderUpdate(order);

        res.json({ success: true, message: 'Return request submitted successfully.' });

    } catch (error) {
        console.error("Return Request Error:", error);
        res.json({ success: false, message: error.message });
    }
};

const processRefund = async (req, res) => {
    try {
        const { orderId } = req.body;

        const order = await orderModel.findById(orderId);
        if (!order) {
            return res.json({ success: false, message: 'Order not found' });
        }

        if (order.refundStatus !== 'Pending') {
            return res.json({ success: false, message: 'Refund is not in Pending state.' });
        }

        // In a real app, integrate Stripe/Razorpay refund API here.
        // For COD, admin processes it manually or adds to Wallet.

        const now = Date.now();
        const history = order.statusHistory || [];
        history.push({
            status: 'Refund Completed',
            timestamp: now,
            updatedBy: 'Admin',
            note: `Refund of ${order.amount} processed successfully.`
        });

        order.refundStatus = 'Completed';
        order.refundAmount = order.amount;
        order.status = 'Returned'; // Final state of order
        order.statusHistory = history;
        order.updatedAt = now;

        await order.save();

        await sendNotification('user', order.userId, 'Refund Completed', `Your refund of ${order.amount} for Order #${order._id.toString().slice(-8).toUpperCase()} is completed.`, order._id);

        emitOrderUpdate(order);

        res.json({ success: true, message: 'Refund processed successfully.' });

    } catch (error) {
        console.error("Process Refund Error:", error);
        res.json({ success: false, message: error.message });
    }
};

export { autoAssignToDeliveryBoy, verifyRazorpay, verifyStripe, placeOrder, placeOrderStripe, placeOrderRazorpay, allOrders, userOrders, updateStatus, deleteOrder, getAdminAnalytics, getAdminDashboardSummary, requestCancellation, approveCancellation, rejectCancellation, assignWishmaster, requestReturn, processRefund }
