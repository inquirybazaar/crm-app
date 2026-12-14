
import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';

import { connectDB } from '@/config/db';
import { ENV } from '@/config/env';

import Company from '@/models/company.model';
import User from '@/models/user.model';

export async function GET(request) {
    try {
        // Super Admin authentication
        const token = request.cookies.get(
            ENV.ADMIN_COOKIE_NAME
        )?.value;

        if (!token) {
            return NextResponse.json(
                { success: false, message: 'Unauthorized access' },
                { status: 401 }
            );
        }

        jwt.verify(token, ENV.JWT_ADMIN_SECRET);

        await connectDB();

        const plans = ['free', 'starter', 'growth', 'pro', 'elite'];

        const currentYear = new Date().getFullYear();

        const yearStart = new Date(currentYear, 0, 1);
        const nextYearStart = new Date(currentYear + 1, 0, 1);

        // Only users belonging to client companies
        const clientUserFilter = {
            companyId: { $exists: true, $ne: null },
        };

        const [
            totalCompanies,
            activeCompanies,
            inactiveCompanies,
            blockedCompanies,
            totalEmployees,
            activeUsers,
            inactiveUsers,
            planStats,
            employeeStats,
            recentCompanies,
            monthlyRegistrations,
        ] = await Promise.all([

            // Total companies
            Company.countDocuments(),

            // Active companies
            Company.countDocuments({ status: 'active' }),

            // Inactive companies
            Company.countDocuments({ status: 'inactive' }),

            // Blocked companies
            Company.countDocuments({ status: 'blocked' }),

            // Total client employees
            User.countDocuments(clientUserFilter),

            // Active employees
            User.countDocuments({
                ...clientUserFilter,
                status: 'active',
            }),

            // Inactive employees
            User.countDocuments({
                ...clientUserFilter,
                status: 'inactive',
            }),

            // Subscription distribution
            Company.aggregate([
                {
                    $group: {
                        _id: '$plan',
                        count: { $sum: 1 },
                    },
                },
            ]),

            // Employee count grouped by company
            User.aggregate([
                {
                    $match: clientUserFilter,
                },
                {
                    $group: {
                        _id: '$companyId',
                        total: { $sum: 1 },
                        active: {
                            $sum: {
                                $cond: [
                                    { $eq: ['$status', 'active'] },
                                    1,
                                    0,
                                ],
                            },
                        },
                    },
                },
            ]),

            // Recently added companies
            Company.find()
                .sort({ createdAt: -1 })
                .limit(6)
                .select(
                    'name email phone website plan status createdAt maxEmployees'
                )
                .lean(),

            // Monthly company registrations
            Company.aggregate([
                {
                    $match: {
                        createdAt: {
                            $gte: yearStart,
                            $lt: nextYearStart,
                        },
                    },
                },
                {
                    $group: {
                        _id: {
                            $month: '$createdAt',
                        },
                        count: { $sum: 1 },
                    },
                },
                {
                    $sort: { _id: 1 },
                },
            ]),
        ]);

        // Plan distribution with calculated percentages
        const planMap = {};

        planStats.forEach((item) => {
            planMap[item._id] = item.count;
        });

        const subscriptionPlans = plans.map((plan) => {
            const count = planMap[plan] || 0;

            return {
                name: plan,
                companies: count,
                percentage: totalCompanies
                    ? Number(((count / totalCompanies) * 100).toFixed(1))
                    : 0,
            };
        });

        // Employee counts indexed by company ID
        const employeeMap = {};

        employeeStats.forEach((item) => {
            employeeMap[item._id.toString()] = {
                total: item.total,
                active: item.active,
            };
        });

        // Add employee counts to recent companies
        const recentCompanyData = recentCompanies.map((company) => {
            const employeeData =
                employeeMap[company._id.toString()] || {
                    total: 0,
                    active: 0,
                };

            return {
                _id: company._id,
                name: company.name,
                email: company.email,
                phone: company.phone,
                website: company.website,
                plan: company.plan,
                status: company.status,
                createdAt: company.createdAt,
                maxEmployees: company.maxEmployees,
                totalEmployees: employeeData.total,
                activeEmployees: employeeData.active,
            };
        });

        // Monthly registration chart data
        const monthNames = [
            'Jan', 'Feb', 'Mar', 'Apr',
            'May', 'Jun', 'Jul', 'Aug',
            'Sep', 'Oct', 'Nov', 'Dec',
        ];

        const registrationMap = {};

        monthlyRegistrations.forEach((item) => {
            registrationMap[item._id] = item.count;
        });

        const companyGrowth = monthNames.map((month, index) => ({
            month,
            companies: registrationMap[index + 1] || 0,
        }));

        return NextResponse.json({
            success: true,
            data: {
                overview: {
                    totalCompanies,
                    activeCompanies,
                    inactiveCompanies,
                    blockedCompanies,
                    totalEmployees,
                    activeUsers,
                    inactiveUsers,
                },

                subscriptionPlans,

                companyGrowth,

                recentCompanies: recentCompanyData,

                generatedAt: new Date(),
            },
        });

    } catch (error) {
        console.error('Super Admin Dashboard API Error:', error);

        if (
            error.name === 'JsonWebTokenError' ||
            error.name === 'TokenExpiredError'
        ) {
            return NextResponse.json(
                { success: false, message: 'Invalid or expired session' },
                { status: 401 }
            );
        }

        return NextResponse.json(
            {
                success: false,
                message: 'Failed to load dashboard data',
            },
            { status: 500 }
        );
    }
}
