import mongoose from 'mongoose';

// ============================================================
// QUOTATION ITEM
// ============================================================

const QuotationItemSchema = new mongoose.Schema(
    {
        productId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Product',
            required: true,
        },

        quantity: {
            type: Number,
            required: true,
            min: 0.01,
            default: 1,
        },

        total: {
            type: Number,
            required: true,
            min: 0,
            default: 0,
        },
    },
    { _id: true }
);

// ============================================================
// QUOTATION SCHEMA
// ============================================================

const QuotationSchema = new mongoose.Schema(
    {
        companyId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Company',
            required: true,
            index: true,
        },

        quotationNumber: {
            type: String,
            required: true,
            trim: true,
        },

        leadId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Lead',
            required: true,
        },

        items: {
            type: [QuotationItemSchema],
            validate: {
                validator: (items) => items.length > 0,
                message: 'At least one product is required',
            },
        },

        subtotal: {
            type: Number,
            required: true,
            default: 0,
        },

        discountType: {
            type: String,
            enum: ['percentage', 'fixed'],
            default: 'fixed',
        },

        discountValue: {
            type: Number,
            default: 0,
            min: 0,
        },

        discountAmount: {
            type: Number,
            default: 0,
            min: 0,
        },

        gstPercentage: {
            type: Number,
            default: 0,
            min: 0,
        },

        gstAmount: {
            type: Number,
            default: 0,
            min: 0,
        },

        totalAmount: {
            type: Number,
            required: true,
            default: 0,
        },

        currency: {
            type: String,
            default: 'INR',
            uppercase: true,
        },

        quotationDate: {
            type: Date,
            default: Date.now,
        },

        validUntil: {
            type: Date,
            default: null,
        },

        paymentTerms: {
            type: String,
            default: '',
        },

        deliveryTerms: {
            type: String,
            default: '',
        },

        notes: {
            type: String,
            default: '',
        },

        termsAndConditions: {
            type: String,
            default: '',
        },

        status: {
            type: String,
            enum: [
                'draft',
                'sent',
                'accepted',
                'rejected',
                'expired',
                'converted',
            ],
            default: 'draft',
            index: true,
        },

        pdfUrl: {
            type: String,
            default: '',
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            default: null,
        },

        updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

// ============================================================
// AUTOMATIC QUOTATION NUMBER
// ============================================================

QuotationSchema.pre('validate', function () {
    if (!this.quotationNumber && this._id) {
        this.quotationNumber = `QT-${this._id.toString().toUpperCase()}`;
    }
});

// ============================================================
// INDEXES
// ============================================================

QuotationSchema.index(
    { companyId: 1, quotationNumber: 1 },
    { unique: true }
);

QuotationSchema.index({ companyId: 1, createdAt: -1 });
QuotationSchema.index({ companyId: 1, leadId: 1 });
QuotationSchema.index({ companyId: 1, status: 1 });

export default mongoose.models.Quotation ||
    mongoose.model('Quotation', QuotationSchema);