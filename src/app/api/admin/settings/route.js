
import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import AdminUser from "@/models/adminUser.model";
import { getAuthenticatedAdmin } from "@/lib//admin/adminAuth";

export async function GET(request) {
    try {
        await connectDB();

        const auth = await getAuthenticatedAdmin(request);

        if (auth.error) {
            return NextResponse.json(
                { success: false, message: auth.error },
                { status: auth.status }
            );
        }

        const admin = await AdminUser.findById(auth.admin._id).lean();

        return NextResponse.json({
            success: true,
            data: admin,
        });
    } catch (error) {
        console.error("Settings GET:", error);

        return NextResponse.json(
            { success: false, message: "Failed to load admin settings" },
            { status: 500 }
        );
    }
}

export async function PATCH(request) {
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

        const { name, email, phone, profileImage } = body;

        if (!name?.trim() || !email?.trim()) {
            return NextResponse.json(
                { success: false, message: "Name and email are required" },
                { status: 400 }
            );
        }

        const normalizedEmail = email.trim().toLowerCase();

        const existing = await AdminUser.findOne({
            email: normalizedEmail,
            _id: { $ne: auth.admin._id },
        });

        if (existing) {
            return NextResponse.json(
                { success: false, message: "Email is already in use" },
                { status: 409 }
            );
        }

        const updatedAdmin = await AdminUser.findByIdAndUpdate(
            auth.admin._id,
            {
                $set: {
                    name: name.trim(),
                    email: normalizedEmail,
                    phone: phone?.trim() || "",
                    profileImage: profileImage || "",
                },
            },
            {
                new: true,
                runValidators: true,
            }
        ).select("-password");

        return NextResponse.json({
            success: true,
            message: "Profile updated successfully",
            data: updatedAdmin,
        });
    } catch (error) {
        console.error("Settings PATCH:", error);

        return NextResponse.json(
            { success: false, message: "Failed to update profile" },
            { status: 500 }
        );
    }
}
