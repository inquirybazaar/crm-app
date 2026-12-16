
import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/config/db';
import { getCurrentUser } from '@/utils/auth';
import { hasPermission } from '@/utils/permissions';
import Support from '@/models/support.model';

export async function GET(request, { params }) {
    try {
        await connectDB();

        const user = await getCurrentUser(request);

        if (!hasPermission(user?.roleId, 'settings', 'access')) {
            return NextResponse.json(
                { message: 'You do not have permission to access support.' },
                { status: 403 }
            );
        }

        const { id } = await params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return NextResponse.json(
                { message: 'Invalid ticket ID.' },
                { status: 400 }
            );
        }

        const ticket = await Support.findOne({
            _id: id,
            userId: user._id,
            companyId: user.companyId,
        }).populate({
            path: 'messages.senderId',
            select: 'name email',
        });

        if (!ticket) {
            return NextResponse.json(
                { message: 'Support ticket not found.' },
                { status: 404 }
            );
        }

        return NextResponse.json({ ticket }, { status: 200 });
    } catch (error) {
        console.error('Support detail GET error:', error);

        return NextResponse.json(
            { message: 'Failed to fetch ticket.' },
            { status: 500 }
        );
    }
}

export async function POST(request, { params }) {
    try {
        await connectDB();

        const user = await getCurrentUser(request);

        if (!hasPermission(user?.roleId, 'settings', 'access')) {
            return NextResponse.json(
                { message: 'You do not have permission to reply.' },
                { status: 403 }
            );
        }

        const { id } = await params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return NextResponse.json(
                { message: 'Invalid ticket ID.' },
                { status: 400 }
            );
        }

        const { message } = await request.json();

        if (!message?.trim()) {
            return NextResponse.json(
                { message: 'Message is required.' },
                { status: 400 }
            );
        }

        if (message.trim().length > 5000) {
            return NextResponse.json(
                { message: 'Message is too long.' },
                { status: 400 }
            );
        }

        const ticket = await Support.findOne({
            _id: id,
            userId: user._id,
            companyId: user.companyId,
        });

        if (!ticket) {
            return NextResponse.json(
                { message: 'Support ticket not found.' },
                { status: 404 }
            );
        }

        if (ticket.status === 'closed') {
            return NextResponse.json(
                { message: 'This ticket is closed and cannot receive replies.' },
                { status: 400 }
            );
        }

        ticket.messages.push({
            senderId: user._id,
            senderModel: 'User',
            senderRole: 'user',
            message: message.trim(),
        });

        await ticket.save();

        await ticket.populate({
            path: 'messages.senderId',
            select: 'name email',
        });

        return NextResponse.json(
            {
                message: 'Reply sent successfully.',
                ticket,
            },
            { status: 200 }
        );
    } catch (error) {
        console.error('Support reply error:', error);

        return NextResponse.json(
            { message: 'Failed to send reply.' },
            { status: 500 }
        );
    }
}
