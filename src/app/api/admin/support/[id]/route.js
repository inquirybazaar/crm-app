
import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/config/db';
import { getAuthenticatedAdmin } from '@/lib/admin/adminAuth';
import Support from '@/models/support.model';

const populateTicket = async (ticket) => {
    await ticket.populate([
        {
            path: 'userId',
            select: 'name email',
        },
        {
            path: 'companyId',
            select: 'name',
        },
        {
            path: 'messages.senderId',
            select: 'name email',
        },
    ]);

    return ticket;
};

export async function PATCH(request, { params }) {
    try {
        await connectDB();

        // Admin authentication
        const auth = await getAuthenticatedAdmin(request);

        if (auth.error) {
            return NextResponse.json(
                { message: auth.error },
                { status: auth.status || 401 }
            );
        }

        const admin = auth.admin;
        const { id } = await params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return NextResponse.json(
                { message: 'Invalid support ticket ID.' },
                { status: 400 }
            );
        }

        const { message, status } = await request.json();

        const ticket = await Support.findById(id);

        if (!ticket) {
            return NextResponse.json(
                { message: 'Support ticket not found.' },
                { status: 404 }
            );
        }

        // Add admin reply
        if (message !== undefined) {
            if (typeof message !== 'string' || !message.trim()) {
                return NextResponse.json(
                    { message: 'Reply message is required.' },
                    { status: 400 }
                );
            }

            if (message.trim().length > 5000) {
                return NextResponse.json(
                    { message: 'Reply cannot exceed 5000 characters.' },
                    { status: 400 }
                );
            }

            if (ticket.status === 'closed') {
                return NextResponse.json(
                    { message: 'This conversation is closed. Reopen it before replying.' },
                    { status: 400 }
                );
            }

            ticket.messages.push({
                senderId: admin._id,
                senderModel: 'AdminUser',
                senderRole: 'admin',
                message: message.trim(),
            });
        }

        // Update ticket status
        if (status !== undefined) {
            if (!['open', 'closed'].includes(status)) {
                return NextResponse.json(
                    { message: 'Invalid ticket status.' },
                    { status: 400 }
                );
            }

            ticket.status = status;
        }

        if (message === undefined && status === undefined) {
            return NextResponse.json(
                { message: 'Nothing to update.' },
                { status: 400 }
            );
        }

        await ticket.save();

        // Populate data required by the frontend
        await populateTicket(ticket);

        return NextResponse.json(
            {
                success: true,
                message: message !== undefined
                    ? 'Reply sent successfully.'
                    : 'Ticket status updated successfully.',
                support: ticket,
            },
            { status: 200 }
        );

    } catch (error) {
        console.error('Admin Support PATCH Error:', error);

        return NextResponse.json(
            { message: 'Failed to update support ticket.' },
            { status: 500 }
        );
    }
}
