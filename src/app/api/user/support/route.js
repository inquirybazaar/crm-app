
import { NextResponse } from 'next/server';
import { connectDB } from '@/config/db';
import { getCurrentUser } from '@/utils/auth';
import { hasPermission } from '@/utils/permissions';
import Support from '@/models/support.model';

export async function GET(request) {
    try {
        await connectDB();

        const user = await getCurrentUser(request);

        if (!hasPermission(user?.roleId, 'settings', 'access')) {
            return NextResponse.json(
                { message: 'You do not have permission to access support.' },
                { status: 403 }
            );
        }

        const tickets = await Support.find({
            userId: user._id,
            companyId: user.companyId,
        })
            .sort({ updatedAt: -1 })
            .select('-messages');

        return NextResponse.json({ tickets }, { status: 200 });
    } catch (error) {
        console.error('Support GET error:', error);

        return NextResponse.json(
            { message: 'Failed to fetch support tickets.' },
            { status: 500 }
        );
    }
}

export async function POST(request) {
    try {
        await connectDB();

        const user = await getCurrentUser(request);

        if (!hasPermission(user?.roleId, 'settings', 'access')) {
            return NextResponse.json(
                { message: 'You do not have permission to create support tickets.' },
                { status: 403 }
            );
        }

        const { subject, message } = await request.json();

        if (!subject?.trim() || !message?.trim()) {
            return NextResponse.json(
                { message: 'Subject and message are required.' },
                { status: 400 }
            );
        }

        if (subject.trim().length > 150 || message.trim().length > 5000) {
            return NextResponse.json(
                { message: 'Subject or message is too long.' },
                { status: 400 }
            );
        }

        const ticket = await Support.create({
            userId: user._id,
            companyId: user.companyId,
            subject: subject.trim(),
            status: 'open',
            messages: [
                {
                    senderId: user._id,
                    senderModel: 'User',
                    senderRole: 'user',
                    message: message.trim(),
                },
            ],
        });

        return NextResponse.json(
            {
                message: 'Support ticket created successfully.',
                ticket,
            },
            { status: 201 }
        );
    } catch (error) {
        console.error('Support POST error:', error);

        return NextResponse.json(
            { message: 'Failed to create support ticket.' },
            { status: 500 }
        );
    }
}
