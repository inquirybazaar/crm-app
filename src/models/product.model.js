
import mongoose from 'mongoose';

const ProductSchema = new mongoose.Schema(
    {
        companyId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Company',
            required: true,
            index: true,
        },

        name: {
            type: String,
            required: true,
            trim: true,
        },

        sku: {
            type: String,
            trim: true,
            default: '',
        },

        description: {
            type: String,
            trim: true,
            default: '',
        },

        specifications: [
            {
                label: {
                    type: String,
                    trim: true,
                    required: true,
                },
                value: {
                    type: String,
                    trim: true,
                    required: true,
                },
            },
        ],

        image: {
            url: {
                type: String,
                default: '',
            },
            key: {
                type: String,
                default: '',
            },
        },

        price: {
            type: Number,
            required: true,
            min: 0,
            default: 0,
        },

        currency: {
            type: String,
            default: 'INR',
            uppercase: true,
        },

        unit: {
            type: String,
            default: 'Piece',
            trim: true,
        },

        status: {
            type: String,
            enum: ['active', 'inactive'],
            default: 'active',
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

ProductSchema.index({ companyId: 1, name: 1 });
ProductSchema.index({ companyId: 1, sku: 1 });

const Product =
    mongoose.models.Product ||
    mongoose.model('Product', ProductSchema);

export default Product;
