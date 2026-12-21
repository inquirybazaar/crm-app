import mongoose from 'mongoose';

const GoogleEmailAccountSchema = new mongoose.Schema(
    {
        companyId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Company',
            required: true,
            index: true,
        },

        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true,
        },

        email: {
            type: String,
            required: true,
            lowercase: true,
            trim: true,
        },

        accessToken: {
            type: String,
            required: true,
            select: false,
        },

        refreshToken: {
            type: String,
            required: true,
            select: false,
        },

        expiryDate: {
            type: Date,
            default: null,
        },

        scopes: {
            type: [String],
            default: [],
        },

        historyId: {
            type: String,
            default: null,
        },

        isConnected: {
            type: Boolean,
            default: true,
        },

        lastSyncedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

// One Gmail account per CRM employee.
GoogleEmailAccountSchema.index(
    { userId: 1 },
    { unique: true }
);

export default mongoose.models.GoogleEmailAccount ||
    mongoose.model(
        'GoogleEmailAccount',
        GoogleEmailAccountSchema
    );