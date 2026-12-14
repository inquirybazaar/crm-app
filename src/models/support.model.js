
import mongoose from "mongoose";

const supportMessageSchema = new mongoose.Schema(
    {
        senderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "AdminUser",
            required: true,
        },
        senderRole: {
            type: String,
            enum: ["admin", "user"],
            default: "admin",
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
        subject: {
            type: String,
            required: true,
            trim: true,
        },
        userName: {
            type: String,
            default: "Customer",
        },
        userEmail: {
            type: String,
            default: "",
        },
        companyName: {
            type: String,
            default: "",
        },
        messages: [supportMessageSchema],
        status: {
            type: String,
            enum: ["open", "closed"],
            default: "open",
        },
    },
    { timestamps: true }
);

export default mongoose.models.Support || mongoose.model("Support", supportSchema);
