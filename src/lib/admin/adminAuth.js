
import jwt from "jsonwebtoken";
import AdminUser from "@/models/adminUser.model";
import { ENV } from "@/config/env";

export async function getAuthenticatedAdmin(request) {
    try {
        const token = request.cookies.get(ENV.ADMIN_COOKIE_NAME)?.value;

        if (!token) {
            return {
                error: "Unauthorized",
                status: 401,
            };
        }

        const decoded = jwt.verify(token, ENV.JWT_ADMIN_SECRET);

        const admin = await AdminUser.findById(decoded.id);

        if (!admin || admin.status !== "active") {
            return {
                error: "Admin account is unavailable",
                status: 403,
            };
        }

        if (!["owner", "superadmin"].includes(admin.role)) {
            return {
                error: "You do not have permission to access this resource",
                status: 403,
            };
        }

        return { admin };
    } catch (error) {
        return {
            error: "Invalid or expired session",
            status: 401,
        };
    }
}
