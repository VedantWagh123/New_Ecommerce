import flashSaleModel from '../models/flashSaleModel.js';
import productModel from '../models/productModel.js';
import { getIO } from '../config/socket.js';

/**
 * Get active Flash Sale configuration & selected products
 * GET /api/flash-sale/active
 */
export const getActiveFlashSale = async (req, res) => {
    try {
        let flashSale = await flashSaleModel
            .findOne()
            .sort({ createdAt: -1 })
            .populate('selectedProducts.productId', 'name price image category subCategory sizes')
            .lean();
        
        // If no configuration exists, seed a default one with 24 hours validity
        if (!flashSale) {
            const defaultProducts = await productModel.find({}).select('_id').limit(4).lean();
            const defaultEndTime = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours from now

            const created = await flashSaleModel.create({
                title: 'LIMITED TIME MIDNIGHT SALE',
                subtitle: 'Exclusive Flash Deals — Up to 40% OFF',
                isActive: true,
                endTime: defaultEndTime,
                discountPercent: 35,
                stockClaimedPercent: 85,
                selectedProducts: defaultProducts.map((p, idx) => ({
                    productId: p._id,
                    discountPercent: 35,
                    allocatedStock: 50,
                    claimedStock: 42 + idx * 2
                }))
            });

            flashSale = await flashSaleModel
                .findById(created._id)
                .populate('selectedProducts.productId', 'name price image category subCategory sizes')
                .lean();
        }

        const isExpired = Boolean(flashSale?.endTime && new Date(flashSale.endTime).getTime() <= Date.now());

        res.json({
            success: true,
            isExpired,
            serverTime: Date.now(),
            flashSale
        });
    } catch (error) {
        console.error("Get Flash Sale Error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Admin: Update Flash Sale configuration & selected products
 * POST /api/flash-sale/update
 */
export const updateFlashSale = async (req, res) => {
    try {
        const { 
            title, 
            subtitle, 
            isActive, 
            endTime, 
            discountPercent, 
            stockClaimedPercent, 
            selectedProducts 
        } = req.body;

        let flashSale = await flashSaleModel.findOne().sort({ createdAt: -1 });

        if (flashSale) {
            flashSale.title = title !== undefined ? title : flashSale.title;
            flashSale.subtitle = subtitle !== undefined ? subtitle : flashSale.subtitle;
            flashSale.isActive = isActive !== undefined ? isActive : flashSale.isActive;
            flashSale.endTime = endTime ? new Date(endTime) : flashSale.endTime;
            flashSale.discountPercent = discountPercent !== undefined ? discountPercent : flashSale.discountPercent;
            flashSale.stockClaimedPercent = stockClaimedPercent !== undefined ? stockClaimedPercent : flashSale.stockClaimedPercent;
            
            if (Array.isArray(selectedProducts)) {
                flashSale.selectedProducts = selectedProducts;
            }

            await flashSale.save();
        } else {
            flashSale = await flashSaleModel.create({
                title: title || 'LIMITED TIME MIDNIGHT SALE',
                subtitle: subtitle || 'Exclusive Flash Deals — Up to 40% OFF',
                isActive: isActive !== undefined ? isActive : true,
                endTime: endTime ? new Date(endTime) : new Date(Date.now() + 24 * 60 * 60 * 1000),
                discountPercent: discountPercent || 35,
                stockClaimedPercent: stockClaimedPercent || 85,
                selectedProducts: selectedProducts || []
            });
        }

        const updated = await flashSaleModel
            .findById(flashSale._id)
            .populate('selectedProducts.productId', 'name price image category subCategory sizes')
            .lean();

        const serverTime = Date.now();

        // Broadcast real-time update so storefront visitors immediately show newly activated or cleared deals
        try {
            const io = getIO();
            io?.emit('flashSaleUpdated', updated);
        } catch (_) {
            // Socket optional when running scripts
        }

        res.json({
            success: true,
            serverTime,
            message: "Flash Sale configuration updated successfully!",
            flashSale: updated
        });
    } catch (error) {
        console.error("Update Flash Sale Error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};
