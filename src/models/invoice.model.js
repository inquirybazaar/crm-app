
import mongoose from 'mongoose';

// ============================================================
// INVOICE ITEM
// ============================================================

const InvoiceItemSchema = new mongoose.Schema(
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
// INVOICE SCHEMA
// ============================================================

const InvoiceSchema = new mongoose.Schema(
    {
        companyId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Company',
            required: true,
            index: true,
        },

        invoiceNumber: {
            type: String,
            required: true,
            trim: true,
        },

        quotationId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Quotation',
            default: null,
        },

        leadId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Lead',
            required: true,
        },

        items: {
            type: [InvoiceItemSchema],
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

        invoiceDate: {
            type: Date,
            default: Date.now,
        },

        dueDate: {
            type: Date,
            default: null,
        },

        // Invoice lifecycle
        status: {
            type: String,
            enum: ['draft', 'sent', 'cancelled'],
            default: 'draft',
            index: true,
        },

        // Payment tracking
        paymentStatus: {
            type: String,
            enum: [
                'unpaid',
                'partially_paid',
                'paid',
                'overdue',
            ],
            default: 'unpaid',
            index: true,
        },

        paidAmount: {
            type: Number,
            default: 0,
            min: 0,
        },

        paymentTerms: {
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
// AUTOMATIC INVOICE NUMBER
// ============================================================

InvoiceSchema.pre('validate', function () {
    if (!this.invoiceNumber && this._id) {
        this.invoiceNumber = `INV-${this._id.toString().toUpperCase()}`;
    }
});

// ============================================================
// INDEXES
// ============================================================

InvoiceSchema.index(
    { companyId: 1, invoiceNumber: 1 },
    { unique: true }
);

InvoiceSchema.index({ companyId: 1, createdAt: -1 });
InvoiceSchema.index({ companyId: 1, leadId: 1 });
InvoiceSchema.index({ companyId: 1, status: 1 });
InvoiceSchema.index({ companyId: 1, paymentStatus: 1 });

export default mongoose.models.Invoice ||
    mongoose.model('Invoice', InvoiceSchema);
