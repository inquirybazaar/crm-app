
import { NextResponse } from 'next/server';

import { connectDB } from '@/config/db';
import { getCurrentUser } from '@/utils/auth';

import {
    getMonthlyComparisonService,
} from '@/controllers/user/reportsController';

export async function GET(request) {
    try {
        await connectDB();

        const user = await getCurrentUser(request);

        if (!user) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'User not found.',
                },
                { status: 401 }
            );
        }

        await user.populate({
            path: 'roleId',
            select: 'name isSystemRole permissions',
        });

        if (!user.companyId) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'Company not found.',
                },
                { status: 400 }
            );
        }

        const { searchParams } = new URL(request.url);

        const month = searchParams.get('month');
        const previousMonth = searchParams.get('previousMonth');

        if (!month || !previousMonth) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'Both month and previousMonth are required.',
                },
                { status: 400 }
            );
        }

        const data = await getMonthlyComparisonService({
            user,
            month,
            previousMonth,
        });

        return NextResponse.json({
            success: true,
            data,
        });
    } catch (error) {
        console.error('MONTHLY COMPARISON ERROR:', error);

        return NextResponse.json(
            {
                success: false,
                message:
                    error?.message ||
                    'Failed to fetch monthly comparison.',
            },
            { status: 500 }
        );
    }
}
