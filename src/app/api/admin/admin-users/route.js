
import { NextResponse } from "next/server";
import { connectDB } from "@/config/db";
import AdminUser from "@/models/adminUser.model";
import { getAuthenticatedAdmin } from "@/lib/admin/adminAuth";
import { hashPassword } from "@/utils/hashPassword";

const allowedRoles = [
    "owner",
    "superadmin",
    "sales",
    "support",
    "accounts",
    "developer",
];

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

        const admins = await AdminUser.find()
            .select("-password")
            .populate("createdBy", "name email")
            .sort({ createdAt: -1 })
            .lean();

        return NextResponse.json({
            success: true,
            data: admins,
            total: admins.length,
        });
    } catch (error) {
        console.error("Admin users GET:", error);

        return NextResponse.json(
            { success: false, message: "Failed to fetch admin users" },
            { status: 500 }
        );
    }
}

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
            name,
            email,
            phone,
            password,
            role,
            permissions = [],
        } = body;

        if (!name?.trim() || !email?.trim() || !password || !role) {
            return NextResponse.json(
                { success: false, message: "Name, email, password and role are required" },
                { status: 400 }
            );
        }

        if (!allowedRoles.includes(role)) {
            return NextResponse.json(
                { success: false, message: "Invalid admin role" },
                { status: 400 }
            );
        }

        // Only the owner can create another owner or superadmin.
        if (
            ["owner", "superadmin"].includes(role) &&
            auth.admin.role !== "owner"
        ) {
            return NextResponse.json(
                { success: false, message: "Only the owner can create owner or superadmin accounts" },
                { status: 403 }
            );
        }

        if (password.length < 8) {
            return NextResponse.json(
                { success: false, message: "Password must be at least 8 characters" },
                { status: 400 }
            );
        }

        const normalizedEmail = email.trim().toLowerCase();

        const existing = await AdminUser.findOne({
            email: normalizedEmail,
        });

        if (existing) {
            return NextResponse.json(
                { success: false, message: "Email already exists" },
                { status: 409 }
            );
        }

        if (
            !Array.isArray(permissions) ||
            !permissions.every((permission) => typeof permission === "string")
        ) {
            return NextResponse.json(
                { success: false, message: "Invalid permissions" },
                { status: 400 }
            );
        }

        const hashedPassword = await hashPassword(password);

        const newAdmin = await AdminUser.create({
            name: name.trim(),
            email: normalizedEmail,
            phone: phone?.trim() || "",
            password: hashedPassword,
            role,
            permissions,
            status: "active",
            createdBy: auth.admin._id,
        });

        const safeAdmin = await AdminUser.findById(newAdmin._id)
            .select("-password")
            .populate("createdBy", "name email")
            .lean();

        return NextResponse.json(
            {
                success: true,
                message: "Admin user created successfully",
                data: safeAdmin,
            },
            { status: 201 }
        );
    } catch (error) {
        console.error("Admin users POST:", error);

        return NextResponse.json(
            { success: false, message: "Failed to create admin user" },
            { status: 500 }
        );
    }
}
