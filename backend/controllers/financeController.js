import orderModel from '../models/orderModel.js';
import payoutModel from '../models/payoutModel.js';
import userModel from '../models/userModel.js';
import settingsModel from '../models/settingsModel.js';
import { calculateSellerShare } from '../utils/financeUtils.js';
import { sendNotification, emitFinanceUpdate } from '../config/socket.js';

const round2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

const computeSellerFinancesMap = async () => {
    const [deliveredOrders, settings, allPayouts, allSellers] = await Promise.all([
        orderModel.find({ status: 'Delivered' }).select('items paymentMethod payment subtotal amount tax platformFee deliveryFee couponDiscount').lean(),
        settingsModel.findOne().select('platformCommission').lean(),
        payoutModel.find({}).sort({ date: -1 }).lean(),
        userModel.find({ $or: [{ isSeller: true }, { role: 'seller' }] })
            .select('_id name storeName email storeCity storePhone bankDetails razorpayAccountId sellerStatus')
            .lean()
    ]);

    const commissionRate = settings ? (settings.platformCommission / 100) : 0.10;
    const commissionRatePct = settings ? settings.platformCommission : 10;

    let grossSales = 0;
    let platformCommission = 0;
    let sellerEarnings = 0;
    let automatedPaid = 0;

    const perSeller = new Map();
    const ensureSellerBucket = (sId) => {
        const key = String(sId);
        if (!perSeller.has(key)) {
            perSeller.set(key, {
                sellerId: key,
                grossSales: 0,
                commissionDeducted: 0,
                totalEarned: 0,
                automatedPaid: 0,
                completedPayouts: 0,
                pendingRequestsAmount: 0
            });
        }
        return perSeller.get(key);
    };

    allSellers.forEach((s) => ensureSellerBucket(s._id));

    deliveredOrders.forEach((order) => {
        const uniqueSellers = [...new Set((order.items || []).map(i => i.sellerId).filter(id => id && id !== 'admin'))];

        uniqueSellers.forEach((sellerId) => {
            const { sellerShare, platformCommission: comm, sellerItems } = calculateSellerShare(order, sellerId, commissionRate);
            const bucket = ensureSellerBucket(sellerId);

            platformCommission += comm;
            sellerEarnings += sellerShare;
            bucket.commissionDeducted += comm;
            bucket.totalEarned += sellerShare;

            const hasRazorpayAccount = sellerItems.some(i => i.razorpayAccountId);
            if (order.paymentMethod === 'Razorpay' && order.payment && hasRazorpayAccount) {
                automatedPaid += sellerShare;
                bucket.automatedPaid += sellerShare;
            }

            const itemTotal = sellerItems.reduce((acc, item) => acc + (item.price * item.quantity), 0);
            grossSales += itemTotal;
            bucket.grossSales += itemTotal;
        });

        const adminItems = (order.items || []).filter(i => !i.sellerId || i.sellerId === 'admin');
        const adminTotal = adminItems.reduce((acc, item) => acc + (item.price * item.quantity), 0);
        platformCommission += adminTotal;
        grossSales += adminTotal;
    });

    let manualPaid = 0;
    allPayouts.forEach((p) => {
        if (!p.sellerId) return;
        const bucket = ensureSellerBucket(p.sellerId);
        if (p.status === 'completed') {
            manualPaid += p.amount;
            bucket.completedPayouts += p.amount;
        } else if (p.status === 'pending') {
            bucket.pendingRequestsAmount += p.amount;
        }
    });

    const totalPaid = manualPaid + automatedPaid;
    const pendingPayables = Math.max(0, sellerEarnings - totalPaid);

    const sellerInfoIds = [...new Set([...allSellers.map(s => s._id.toString()), ...Array.from(perSeller.keys())])];
    const missingSellerIds = sellerInfoIds.filter(id => !allSellers.some(s => s._id.toString() === id));
    const extraSellers = missingSellerIds.length > 0
        ? await userModel.find({ _id: { $in: missingSellerIds } }).select('_id name storeName email storeCity storePhone bankDetails razorpayAccountId sellerStatus').lean()
        : [];

    const sellerUserMap = new Map();
    [...allSellers, ...extraSellers].forEach((u) => {
        sellerUserMap.set(u._id.toString(), u);
    });

    const sellerBalances = Array.from(perSeller.values())
        .map((b) => {
            const info = sellerUserMap.get(b.sellerId) || {};
            const netPayableBalance = Math.max(0, round2(b.totalEarned - b.automatedPaid - b.completedPayouts));
            const availableForDirectPay = Math.max(0, round2(netPayableBalance - b.pendingRequestsAmount));
            return {
                sellerId: b.sellerId,
                name: info.name || 'Seller',
                storeName: info.storeName || info.name || 'Store',
                email: info.email || '—',
                storeCity: info.storeCity || '',
                storePhone: info.storePhone || '',
                sellerStatus: info.sellerStatus || 'approved',
                bankDetails: info.bankDetails || {},
                razorpayAccountId: info.razorpayAccountId || '',
                grossSales: round2(b.grossSales),
                commissionDeducted: round2(b.commissionDeducted),
                totalEarned: round2(b.totalEarned),
                automatedPaid: round2(b.automatedPaid),
                completedPayouts: round2(b.completedPayouts),
                pendingRequestsAmount: round2(b.pendingRequestsAmount),
                netPayableBalance,
                availableForDirectPay
            };
        })
        .filter(s => s.totalEarned > 0 || s.completedPayouts > 0 || s.pendingRequestsAmount > 0 || s.sellerStatus === 'approved')
        .sort((a, b) => (b.netPayableBalance - a.netPayableBalance) || (b.totalEarned - a.totalEarned));

    const enrichedPayouts = allPayouts.map((p) => {
        const sUser = p.sellerId ? sellerUserMap.get(String(p.sellerId)) : null;
        return {
            ...p,
            sellerName: sUser?.name || 'Unknown',
            storeName: sUser?.storeName || 'Unknown',
            email: sUser?.email || 'Unknown',
            bankDetails: (p.bankDetails && p.bankDetails.accountNumber) ? p.bankDetails : (sUser?.bankDetails || {})
        };
    });

    return {
        summary: {
            grossSales: round2(grossSales),
            platformCommission: round2(platformCommission),
            commissionRatePct,
            sellerEarnings: round2(sellerEarnings),
            totalPaid: round2(totalPaid),
            pendingPayables: round2(pendingPayables)
        },
        sellerBalances,
        payouts: enrichedPayouts
    };
};

export const getPlatformFinances = async (req, res) => {
    try {
        const ledger = await computeSellerFinancesMap();
        res.json({
            success: true,
            ...ledger
        });
    } catch (error) {
        console.error('Get Platform Finances Error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

export const updatePayoutStatus = async (req, res) => {
    try {
        const { payoutId, status, note, transactionId, paymentMethod } = req.body;
        const payout = await payoutModel.findById(payoutId);

        if (!payout) {
            return res.status(404).json({ success: false, message: 'Payout request not found' });
        }

        if (payout.status === 'completed' && status === 'completed') {
            return res.json({ success: false, message: 'Payout is already completed' });
        }

        if (status === 'completed' && payout.sellerId) {
            const seller = await userModel.findById(payout.sellerId).select('bankDetails name storeName').lean();
            if ((!payout.bankDetails || !payout.bankDetails.accountNumber) && seller?.bankDetails?.accountNumber) {
                payout.bankDetails = seller.bankDetails;
            }
            if (!payout.transactionId) {
                payout.transactionId = (transactionId && transactionId.trim()) || `TXN-${Date.now().toString().slice(-6).toUpperCase()}`;
            }
            if (paymentMethod) payout.paymentMethod = paymentMethod;
        }

        payout.status = status;
        if (note !== undefined) payout.note = note;
        await payout.save();

        if (payout.sellerId) {
            const title = status === 'completed' ? 'Bank Payout Credited' : 'Payout Request Updated';
            const msg = status === 'completed'
                ? `₹${payout.amount} has been transferred to your bank account (Ref: ${payout.transactionId}).`
                : `Your payout request of ₹${payout.amount} was ${status}${note ? `: ${note}` : '.'}`;
            await sendNotification('seller', payout.sellerId, title, msg);
            emitFinanceUpdate(payout.sellerId);
        } else {
            emitFinanceUpdate(null);
        }

        res.json({
            success: true,
            message: status === 'completed'
                ? `Transferred ₹${payout.amount} & marked completed (Ref: ${payout.transactionId})`
                : `Payout marked as ${status}`,
            payout
        });
    } catch (error) {
        console.error('Update Payout Error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// Direct Admin -> Seller Bank Transfer
export const paySellerDirect = async (req, res) => {
    try {
        const { sellerId, amount, paymentMethod, transactionId, note } = req.body;
        const payAmount = round2(Number(amount));

        if (!sellerId || !payAmount || payAmount <= 0) {
            return res.json({ success: false, message: 'Please enter a valid positive amount' });
        }

        const ledger = await computeSellerFinancesMap();
        const sellerEntry = ledger.sellerBalances.find(s => String(s.sellerId) === String(sellerId));

        if (!sellerEntry) {
            return res.status(404).json({ success: false, message: 'Seller not found' });
        }

        if (payAmount > sellerEntry.netPayableBalance + 0.01) {
            return res.json({
                success: false,
                message: `Amount exceeds seller net payable balance (₹${sellerEntry.netPayableBalance})`
            });
        }

        const seller = await userModel.findById(sellerId).select('bankDetails storeName name').lean();
        const bankDetails = seller?.bankDetails || sellerEntry.bankDetails || {};
        if (!bankDetails.accountNumber) {
            return res.json({
                success: false,
                message: `Seller "${sellerEntry.storeName}" has not added Bank Account details yet.`
            });
        }

        const txnRef = (transactionId && transactionId.trim()) || `TXN-${Date.now().toString().slice(-6).toUpperCase()}`;

        const created = await payoutModel.create({
            sellerId: String(sellerId),
            userType: 'seller',
            amount: payAmount,
            status: 'completed',
            paymentMethod: paymentMethod || 'Bank Transfer (IMPS/NEFT)',
            bankDetails,
            transactionId: txnRef,
            note: note || `Direct settlement by Admin to A/C ending ${String(bankDetails.accountNumber).slice(-4)}`,
            date: Date.now()
        });

        await sendNotification(
            'seller',
            String(sellerId),
            'Direct Bank Payout Credited',
            `Admin transferred ₹${payAmount} directly to your bank account ending in ${String(bankDetails.accountNumber).slice(-4)} (Ref: ${txnRef}).`
        );
        emitFinanceUpdate(String(sellerId));

        res.json({
            success: true,
            message: `₹${payAmount} transferred to ${sellerEntry.storeName}'s Bank A/C (Ref: ${txnRef})!`,
            payout: created
        });
    } catch (error) {
        console.error('Direct Seller Payout Error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};
