// src/controllers/admin/companyController.js

import { NextResponse } from 'next/server';
import Company from '@/models/company.model.js';
import Role from '@/models/role.model.js';
import User from '@/models/user.model.js';
import { hashPassword } from '@/utils/hashPassword';
import jwt from 'jsonwebtoken';
import { ENV } from '@/config/env';
import AdminUser from '@/models/adminUser.model.js';
import { PERMISSION_MODULES } from '@/constants/permissions';

const generateCrmDomain = (website) => {
    if (!website) {
        throw new Error('Website is required');
    }

    let formattedWebsite = website.trim();
    if (!formattedWebsite.startsWith('http')) {
        formattedWebsite = `https://${formattedWebsite}`;
    }

    const url = new URL(formattedWebsite);
    const hostname = url.hostname.replace('www.', '');

    return `crm.${hostname}`;
};

export const createCompanyUser = async (request) => {
    try {
        const body = await request.json();

        const {
            userName,
            userEmail,
            userPhone,
            password,

            companyName,
            website,
            plan = 'free',
        } = body;

        const token = request.cookies.get(ENV.ADMIN_COOKIE_NAME)?.value;

        if (!token) {
            return NextResponse.json(
                { success: false, message: 'Unauthorized' },
                { status: 401 }
            );
        }

        const decoded = jwt.verify(token, ENV.JWT_ADMIN_SECRET);
        const adminId = decoded.id;

        const validPlans = {
            free: 1,
            starter: 3,
            growth: 5,
            pro: 10,
            elite: 20,
        };

        if (
            !userName?.trim() ||
            !userEmail?.trim() ||
            !password ||
            !companyName?.trim() ||
            !website?.trim()
        ) {
            return NextResponse.json(
                { success: false, message: 'Required fields missing' },
                { status: 400 }
            );
        }

        if (!Object.hasOwn(validPlans, plan)) {
            return NextResponse.json(
                { success: false, message: 'Invalid subscription plan' },
                { status: 400 }
            );
        }

        const email = userEmail.trim().toLowerCase();
        const finalDomain = generateCrmDomain(website);

        // Automatically assign employee limit
        const maxEmployees = validPlans[plan];

        // Check existing user
        const existingUser = await User.findOne({ email });

        if (existingUser) {
            return NextResponse.json(
                { success: false, message: 'User email already exists' },
                { status: 409 }
            );
        }

        // Check existing company
        const existingCompany = await Company.findOne({
            $or: [
                { email },
                { website: website.trim() },
                { crmDomain: finalDomain },
            ],
        });

        if (existingCompany) {
            return NextResponse.json(
                { success: false, message: 'Company already exists' },
                { status: 409 }
            );
        }

        // Create Company
        const company = await Company.create({
            name: companyName.trim(),
            email,
            phone: userPhone,
            website: website.trim(),
            crmDomain: finalDomain,
            plan,
            maxEmployees,
            createdBy: adminId,
        });

        const companyId = company._id;

        // Admin permissions
        const adminPermissions = PERMISSION_MODULES.map((module) => ({
            module: module.key,
            actions: module.actions,
            scope: 'all',
        }));

        // Create Admin Role
        const adminRole = await Role.create({
            companyId,
            name: 'Admin',
            description: 'Full access to the company CRM',
            permissions: adminPermissions,
            isSystemRole: true,
            createdBy: null,
        });

        // Hash password
        const hashedPassword = await hashPassword(password);

        // Create Company Admin
        await User.create({
            name: userName.trim(),
            email,
            phone: userPhone,
            password: hashedPassword,
            roleId: adminRole._id,
            companyId,
        });

        return NextResponse.json(
            {
                success: true,
                message: 'Company and user created successfully',
                data: {
                    companyId,
                    plan,
                    maxEmployees,
                },
            },
            { status: 201 }
        );

    } catch (error) {
        console.log(error);

        return NextResponse.json(
            { success: false, message: error.message },
            { status: 500 }
        );
    }
};

export const getAllCompanies = async (request) => {
    try {
        const { searchParams } = new URL(request.url);

        // Pagination
        const page = Number(searchParams.get('page')) || 1;
        const limit = Number(searchParams.get('limit')) || 10;
        const skip = (page - 1) * limit;

        // Search
        const search = searchParams.get('search') || '';

        // Filters
        const status = searchParams.get('status');
        const plan = searchParams.get('plan');

        let query = {};
        if (search) {
            query.$or = [
                { name: { $regex: search, $options: 'i' } },
                { email: { $regex: search, $options: 'i' } },
                { website: { $regex: search, $options: 'i' } },
                { crmDomain: { $regex: search, $options: 'i' } },
            ];
        }

        // Status Filter
        if (status) {
            query.status = status;
        }

        // Plan Filter
        if (plan) {
            query.plan = plan;
        }

        // Total Count
        const total = await Company.countDocuments(query);

        // Data
        const companies = await Company.find(query)
            .select('name email website logoUrl plan status createdBy createdAt')
            .populate('createdBy', 'name email')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        return NextResponse.json(
            {
                success: true,
                data: companies,

                pagination: {
                    total,
                    page,
                    limit,
                    totalPages: Math.ceil(total / limit),
                },
            },
            { status: 200 }
        );
    } catch (error) {
        console.log(error);

        return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }
};
