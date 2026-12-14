
import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import AdminUser from "@/models/adminUser.model";
import { getAuthenticatedAdmin } from "@/lib/admin/adminAuth";
import {
    hashPassword,
    comparePassword,
} from "@/utils/hashPassword";

export async function POST(request) {
    try {
        await connectDB();

        const auth = await getAuthenticatedAdmin(request);

        if (auth.error) {
            return NextResponse.json(
                { success: false, message: auth.error },
                { status: auth.status }
            );
        }

        const body = await request.json();

        const {
            currentPassword,
            newPassword,
            confirmPassword,
        } = body;

        if (!currentPassword || !newPassword || !confirmPassword) {
            return NextResponse.json(
                { success: false, message: "All password fields are required" },
                { status: 400 }
            );
        }

        if (newPassword.length < 8) {
            return NextResponse.json(
                { success: false, message: "Password must be at least 8 characters" },
                { status: 400 }
            );
        }

        if (newPassword !== confirmPassword) {
            return NextResponse.json(
                { success: false, message: "New passwords do not match" },
                { status: 400 }
            );
        }

        if (currentPassword === newPassword) {
            return NextResponse.json(
                { success: false, message: "New password must be different" },
                { status: 400 }
            );
        }

        const admin = await AdminUser.findById(auth.admin._id).select("+password");

        const isMatch = await comparePassword(
            currentPassword,
            admin.password
        );

        if (!isMatch) {
            return NextResponse.json(
                { success: false, message: "Current password is incorrect" },
                { status: 400 }
            );
        }

        const hashedPassword = await hashPassword(newPassword);

        admin.password = hashedPassword;

        await admin.save();

        return NextResponse.json({
            success: true,
            message: "Password changed successfully",
        });
    } catch (error) {
        console.error("Change password:", error);

        return NextResponse.json(
            { success: false, message: "Failed to change password" },
            { status: 500 }
        );
    }
}
