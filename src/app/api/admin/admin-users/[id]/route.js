
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/config/db";
import AdminUser from "@/models/adminUser.model";
import { getAuthenticatedAdmin } from "@/lib/admin/adminAuth";

const allowedRoles = [
    "owner",
    "superadmin",
    "sales",
    "support",
    "accounts",
    "developer",
];

export async function PATCH(request, { params }) {
    try {
        await connectDB();

        const auth = await getAuthenticatedAdmin(request);

        if (auth.error) {
            return NextResponse.json(
                { success: false, message: auth.error },
                { status: auth.status }
            );
        }

        const { id } = await params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return NextResponse.json(
                { success: false, message: "Invalid admin ID" },
                { status: 400 }
            );
        }

        const target = await AdminUser.findById(id);

        if (!target) {
            return NextResponse.json(
                { success: false, message: "Admin user not found" },
                { status: 404 }
            );
        }

        // Never allow changing the current logged-in account here.
        if (target._id.equals(auth.admin._id)) {
            return NextResponse.json(
                { success: false, message: "Use your profile settings to update your own account" },
                { status: 400 }
            );
        }

        // A superadmin cannot modify an owner or another superadmin.
        if (
            auth.admin.role !== "owner" &&
            ["owner", "superadmin"].includes(target.role)
        ) {
            return NextResponse.json(
                { success: false, message: "You cannot modify this administrator" },
                { status: 403 }
            );
        }

        const body = await request.json();

        const update = {};

        if (body.role !== undefined) {
            if (!allowedRoles.includes(body.role)) {
                return NextResponse.json(
                    { success: false, message: "Invalid role" },
                    { status: 400 }
                );
            }

            if (
                ["owner", "superadmin"].includes(body.role) &&
                auth.admin.role !== "owner"
            ) {
                return NextResponse.json(
                    { success: false, message: "Only the owner can assign this role" },
                    { status: 403 }
                );
            }

            update.role = body.role;
        }

        if (body.status !== undefined) {
            if (!["active", "inactive", "blocked"].includes(body.status)) {
                return NextResponse.json(
                    { success: false, message: "Invalid status" },
                    { status: 400 }
                );
            }

            update.status = body.status;
        }

        if (body.permissions !== undefined) {
            if (
                !Array.isArray(body.permissions) ||
                !body.permissions.every((item) => typeof item === "string")
            ) {
                return NextResponse.json(
                    { success: false, message: "Invalid permissions" },
                    { status: 400 }
                );
            }

            update.permissions = body.permissions;
        }

        if (!Object.keys(update).length) {
            return NextResponse.json(
                { success: false, message: "No valid fields provided" },
                { status: 400 }
            );
        }

        const updatedAdmin = await AdminUser.findByIdAndUpdate(
            id,
            { $set: update },
            { new: true, runValidators: true }
        )
            .select("-password")
            .lean();

        return NextResponse.json({
            success: true,
            message: "Admin user updated successfully",
            data: updatedAdmin,
        });
    } catch (error) {
        console.error("Admin users PATCH:", error);

        return NextResponse.json(
            { success: false, message: "Failed to update admin user" },
            { status: 500 }
        );
    }
}
