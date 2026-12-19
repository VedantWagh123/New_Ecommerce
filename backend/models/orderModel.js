import mongoose from 'mongoose'

const orderSchema = new mongoose.Schema({
    userId: { type: String, required: true },
    items: { type: Array, required: true },
    amount: { type: Number, required: true },
    tax: { type: Number, default: 0 },
    platformFee: { type: Number, default: 0 },
    subtotal: { type: Number, default: 0 },
    deliveryFee: { type: Number, default: 0 },
    address: { type: Object, required: true },
    status: { type: String, required: true, default: 'Packing' },
    statusHistory: { type: Array, default: [] },
    paymentMethod: { type: String, required: true },
    payment: { type: Boolean, required: true, default: false },
    estimatedDelivery: { type: String, default: '' },
    couponCode: { type: String, default: '' },
    couponDiscount: { type: Number, default: 0 },
    date: { type: Number, required: true },
    updatedAt: { type: Number, default: Date.now },
    cancelStatus: { type: String, default: 'None', enum: ['None', 'Requested', 'Approved', 'Rejected'] },
    cancelReason: { type: String, default: '' },
    returnStatus: { type: String, default: 'None', enum: ['None', 'Requested', 'Approved', 'Rejected', 'In Transit', 'Received', 'QC Failed'] },
    returnReason: { type: String, default: '' },
    returnImages: { type: Array, default: [] },
    returnDate: { type: Number, default: null },
    refundStatus: { type: String, default: 'None', enum: ['None', 'Pending', 'Completed', 'Failed'] },
    refundAmount: { type: Number, default: 0 },
    assignedWarehouse: { type: String, default: 'Legacy' },
    deliveryPartnerId: { type: String, default: null },
    pickupOTP: { type: String, default: '' },
    deliveryOTP: { type: String, default: '' },
    codReceipt: {
        status: { type: String, default: 'Pending' },
        amount: { type: Number, default: 0 },
        collectedAt: { type: Number, default: null },
        method: { type: String, default: '' },
        referenceId: { type: String, default: '' }
    }
})

orderSchema.index({ userId: 1, date: -1 });
orderSchema.index({ userId: 1, couponCode: 1 });
orderSchema.index({ deliveryPartnerId: 1, date: -1 });
orderSchema.index({ status: 1, date: -1 });
orderSchema.index({ 'items.sellerId': 1, date: -1 });
orderSchema.index({ assignedWarehouse: 1, date: -1 });
orderSchema.index({ payment: 1, status: 1, date: -1 });
orderSchema.index({ paymentMethod: 1, date: -1 });
orderSchema.index({ returnStatus: 1, date: -1 });
orderSchema.index({ date: -1 });

const orderModel = mongoose.models.order || mongoose.model('order', orderSchema)
export default orderModel;