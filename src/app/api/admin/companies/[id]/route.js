
import { connectDB } from '@/config/db';
import Company from '@/models/company.model';
import User from '@/models/user.model';
import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { ENV } from '@/config/env';
import { hashPassword } from '@/utils/hashPassword';
import mongoose from 'mongoose';
import Role from '@/models/role.model';

async function authenticateAdmin(request) {
    try {
        const token = request.cookies.get(ENV.ADMIN_COOKIE_NAME)?.value;

        if (!token) return false;

        jwt.verify(token, ENV.JWT_ADMIN_SECRET);
        return true;
    } catch {
        return false;
    }
}

// GET: Fetch company and its admin user
export async function GET(request, { params }) {
    try {
        await connectDB();

        if (!(await authenticateAdmin(request))) {
            return NextResponse.json(
                { success: false, message: 'Unauthorized' },
                { status: 401 }
            );
        }

        const { id } = await params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return NextResponse.json(
                { success: false, message: 'Invalid company ID' },
                { status: 400 }
            );
        }

        const company = await Company.findById(id).lean();

        if (!company) {
            return NextResponse.json(
                { success: false, message: 'Company not found' },
                { status: 404 }
            );
        }

        // Fetch ALL employees belonging to this company
        const employees = await User.find({
            companyId: company._id,
        })
            .select('name email phone status roleId createdAt')
            .populate('roleId', 'name description')
            .sort({ createdAt: -1 })
            .lean();

        // Find company admin
        const admin = employees.find(
            (employee) => employee.roleId?.name === 'Admin'
        ) || null;

        return NextResponse.json({
            success: true,
            data: {
                company,
                user: admin,
                employees,
            },
        });

    } catch (error) {
        console.error('GET COMPANY:', error);

        return NextResponse.json(
            { success: false, message: 'Failed to fetch company' },
            { status: 500 }
        );
    }
}

// PUT: Update company and admin user
export async function PUT(request, { params }) {
    try {
        await connectDB();

        if (!(await authenticateAdmin(request))) {
            return NextResponse.json(
                { success: false, message: 'Unauthorized' },
                { status: 401 }
            );
        }

        const { id } = await params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return NextResponse.json(
                { success: false, message: 'Invalid company ID' },
                { status: 400 }
            );
        }

        const body = await request.json();

        const {
            userName,
            userEmail,
            userPhone,
            password,
            userStatus,
            companyName,
            website,
            crmDomain,
            plan,
            status,
            address,
            state,
            country,
            gst,
            maxEmployees
        } = body;

        if (!userName?.trim() || !userEmail?.trim() ||
            !companyName?.trim() || !website?.trim() ||
            !crmDomain?.trim()) {
            return NextResponse.json(
                { success: false, message: 'Please fill all required fields' },
                { status: 400 }
            );
        }

        const email = userEmail.trim().toLowerCase();
        const normalizedWebsite = website.trim();
        const normalizedDomain = crmDomain.trim().toLowerCase();

        if (!['free', 'starter', 'growth', 'pro', 'elite'].includes(plan)) {
            return NextResponse.json(
                { success: false, message: 'Invalid subscription plan' },
                { status: 400 }
            );
        }

        if (!['active', 'inactive', 'blocked'].includes(status)) {
            return NextResponse.json(
                { success: false, message: 'Invalid company status' },
                { status: 400 }
            );
        }

        const company = await Company.findById(id);

        if (!company) {
            return NextResponse.json(
                { success: false, message: 'Company not found' },
                { status: 404 }
            );
        }

        const user = await User.findOne({
            companyId: company._id,
            email: company.email
        });

        if (!user) {
            return NextResponse.json(
                { success: false, message: 'Company admin user not found' },
                { status: 404 }
            );
        }

        // Check duplicate company website/domain/email
        const duplicateCompany = await Company.findOne({
            _id: { $ne: company._id },
            $or: [
                { website: normalizedWebsite },
                { crmDomain: normalizedDomain },
                { email }
            ]
        });

        if (duplicateCompany) {
            return NextResponse.json(
                { success: false, message: 'Website, CRM domain or email already exists' },
                { status: 409 }
            );
        }

        // Check duplicate user email
        const duplicateUser = await User.findOne({
            _id: { $ne: user._id },
            email
        });

        if (duplicateUser) {
            return NextResponse.json(
                { success: false, message: 'User email already exists' },
                { status: 409 }
            );
        }

        company.name = companyName.trim();
        company.email = email;
        company.phone = userPhone?.trim() || '';
        company.website = normalizedWebsite;
        company.crmDomain = normalizedDomain;
        company.plan = plan;
        company.status = status;
        company.address = address || '';
        company.state = state || '';
        company.country = country || 'India';
        company.gst = gst || '';

        if (maxEmployees !== '' && maxEmployees !== undefined) {
            company.maxEmployees = Number(maxEmployees);
        }

        user.name = userName.trim();
        user.email = email;
        user.phone = userPhone?.trim() || '';

        if (userStatus) {
            if (!['active', 'inactive'].includes(userStatus)) {
                return NextResponse.json(
                    { success: false, message: 'Invalid user status' },
                    { status: 400 }
                );
            }

            user.status = userStatus;
        }

        // Password changes only when entered
        if (password?.trim()) {
            user.password = await hashPassword(password);
        }

        await company.save();
        await user.save();

        return NextResponse.json({
            success: true,
            message: 'Company and user updated successfully'
        });

    } catch (error) {
        console.error('UPDATE COMPANY:', error);

        if (error.code === 11000) {
            return NextResponse.json(
                { success: false, message: 'Email, website or CRM domain already exists' },
                { status: 409 }
            );
        }

        return NextResponse.json(
            { success: false, message: 'Failed to update company' },
            { status: 500 }
        );
    }
}
