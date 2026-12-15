
import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";

import Support from "@/models/support.model";
import User from "@/models/user.model";
import Company from "@/models/company.model";
import AdminUser from "@/models/adminUser.model";

import { getAuthenticatedAdmin } from "@/lib/admin/adminAuth";

export async function GET(request) {
    try {
        await connectDB();

        const auth = await getAuthenticatedAdmin(request);

        if (!auth?.admin) {
            return NextResponse.json(
                { success: false, message: "Unauthorized" },
                { status: 401 }
            );
        }

        const supports = await Support.find()
            .populate("userId", "name email phone")
            .populate("companyId", "name email website logoUrl")
            .populate("messages.senderId", "name email profileImage role")
            .sort({ updatedAt: -1 })
            .lean();

        return NextResponse.json({
            success: true,
            supports,
        });

    } catch (error) {
        console.error("Admin Support GET Error:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Failed to fetch support questions",
            },
            { status: 500 }
        );
    }
}
