import mongoose from "mongoose";

const productSchema = new mongoose.Schema({
    name: { type: String, required: true },
    description: { type: String, required: true },
    price: { type: Number, required: true },
    image: { type: Array, required: true },
    category: { type: Array, required: true, default: [] },
    subCategory: { type: String, required: true },
    sizes: { type: Array, required: true },
    warehouseInventory: { type: Array, default: [] },
    stock: { type: mongoose.Schema.Types.Mixed, default: {} },
    bestseller: { type: Boolean },
    isFeatured: { type: Boolean, default: false },
    returnAvailable: { type: Boolean, default: true },
    cashOnDelivery: { type: Boolean, default: true },
    date: { type: Number, required: true },
    // Rating Aggregates
    averageRating: { type: Number, default: 0 },
    totalReviews: { type: Number, default: 0 },
    // Detailed Specifications
    brand: { type: String, default: 'Forever' },
    fabric: { type: String, default: '' },
    pattern: { type: String, default: '' },
    fit: { type: String, default: '' },
    sleeve: { type: String, default: '' },
    neck: { type: String, default: '' },
    occasion: { type: String, default: '' },
    season: { type: String, default: '' },
    careInstructions: { type: String, default: '' },
    // Multi-Vendor / Seller Fields
    sellerId: { type: String, default: null },
    approvalStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'approved' },
    rejectionReason: { type: String, default: '' },
    discount: { type: Number, default: 0 },
    colors: { type: Array, default: [] },
    material: { type: String, default: '' },
    // Admin-Controlled Trending Sub-Document
    trending: {
        enabled: { type: Boolean, default: false },
        status: { type: String, enum: ['NONE', 'PENDING', 'SCHEDULED', 'ACTIVE', 'REJECTED', 'EXPIRED', 'REMOVED'], default: 'NONE' },
        startAt: { type: Date, default: null },
        endAt: { type: Date, default: null },
        priority: { type: Number, default: 0 },
        requestedBy: { type: String, default: null },
        requestedAt: { type: Date, default: null },
        approvedBy: { type: String, default: null },
        approvedAt: { type: Date, default: null },
        rejectedAt: { type: Date, default: null },
        rejectionReason: { type: String, default: '' },
        removedAt: { type: Date, default: null }
    }
})

// Define indexes BEFORE compiling the model so Mongoose creates them properly
productSchema.index({ approvalStatus: 1, date: -1 });
productSchema.index({ sellerId: 1, approvalStatus: 1, date: -1 });
productSchema.index({ 'trending.enabled': 1, approvalStatus: 1, 'trending.priority': 1, 'trending.approvedAt': -1 });
productSchema.index({ bestseller: 1, approvalStatus: 1 });
productSchema.index({ isFeatured: 1, approvalStatus: 1 });
productSchema.index({ category: 1, subCategory: 1, price: 1 });
productSchema.index({ subCategory: 1 });
productSchema.index({ price: 1 });
productSchema.index({ 'warehouseInventory.warehouseId': 1 });
productSchema.index({ date: -1 });
productSchema.index(
  { name: 'text', description: 'text', subCategory: 'text', brand: 'text' },
  { weights: { name: 10, subCategory: 5, brand: 4, description: 1 }, name: 'product_text_search' }
);

const productModel = mongoose.models.product || mongoose.model("product", productSchema);

export default productModel;