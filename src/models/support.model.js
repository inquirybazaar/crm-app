
import mongoose from "mongoose";

const supportMessageSchema = new mongoose.Schema(
    {
        senderId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true,
            refPath: "senderModel",
        },

        senderModel: {
            type: String,
            required: true,
            enum: ["User", "AdminUser"],
        },

        senderRole: {
            type: String,
            required: true,
            enum: ["user", "admin"],
        },

        message: {
            type: String,
            required: true,
            trim: true,
        },
    },
    { timestamps: true }
);

const supportSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },

        companyId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Company",
            required: true,
            index: true,
        },

        subject: {
            type: String,
            required: true,
            trim: true,
        },

        messages: [supportMessageSchema],

        status: {
            type: String,
            enum: ["open", "closed"],
            default: "open",
            index: true,
        },
    },
    { timestamps: true }
);

supportSchema.index({ updatedAt: -1 });

export default mongoose.models.Support ||
    mongoose.model("Support", supportSchema);
