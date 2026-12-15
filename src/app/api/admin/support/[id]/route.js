
import { NextResponse } from "next/server";
import mongoose from "mongoose";

import { connectDB } from "@/config/db";
import Support from "@/models/support.model";
import User from "@/models/user.model";
import Company from "@/models/company.model";
import AdminUser from "@/models/adminUser.model";

import { getAuthenticatedAdmin } from "@/lib/admin/adminAuth";

export async function PATCH(request, { params }) {
    try {
        await connectDB();

        const auth = await getAuthenticatedAdmin();

        if (!auth?.admin) {
            return NextResponse.json(
                { success: false, message: "Unauthorized" },
                { status: 401 }
            );
        }

        const { id } = await params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return NextResponse.json(
                { success: false, message: "Invalid support ID" },
                { status: 400 }
            );
        }

        const body = await request.json();
        const { message, status } = body;

        const support = await Support.findById(id);

        if (!support) {
            return NextResponse.json(
                { success: false, message: "Support question not found" },
                { status: 404 }
            );
        }

        // Admin reply
        if (message !== undefined) {
            if (
                typeof message !== "string" ||
                !message.trim() ||
                message.trim().length > 5000
            ) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Reply must be between 1 and 5000 characters",
                    },
                    { status: 400 }
                );
            }

            if (support.status === "closed") {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Reopen this conversation before replying",
                    },
                    { status: 400 }
                );
            }

            support.messages.push({
                senderId: auth.admin._id,
                senderModel: "AdminUser",
                senderRole: "admin",
                message: message.trim(),
            });
        }

        // Update status
        if (status !== undefined) {
            if (!["open", "closed"].includes(status)) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Invalid support status",
                    },
                    { status: 400 }
                );
            }

            support.status = status;
        }

        await support.save();

        const updatedSupport = await Support.findById(id)
            .populate("userId", "name email phone")
            .populate("companyId", "name email website logoUrl")
            .populate("messages.senderId", "name email profileImage role")
            .lean();

        return NextResponse.json({
            success: true,
            message: "Support updated successfully",
            support: updatedSupport,
        });

    } catch (error) {
        console.error("Admin Support PATCH Error:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Failed to update support",
            },
            { status: 500 }
        );
    }
}
