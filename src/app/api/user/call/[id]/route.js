import { NextResponse } from 'next/server';
import mongoose from 'mongoose';

import { connectDB } from '@/config/db';
import Call from '@/models/call.model';
import { getCurrentUser } from '@/utils/auth';
import { hasPermission } from '@/utils/permissions';

const getScope = (user) => {
    const permission = user.roleId?.permissions?.find(
        (item) => item.module === 'call_logs'
    );

    return permission?.scope || 'own';
};

const checkCallAccess = (call, user, scope) => {
    if (!call) return false;

    const callCompanyId = call.companyId?._id || call.companyId;
    const callCallerId = call.callerId?._id || call.callerId;

    if (String(callCompanyId) !== String(user.companyId)) {
        return false;
    }

    if (scope === 'own') {
        return String(callCallerId) === String(user._id);
    }

    if (scope === 'all') {
        return true;
    }

    // Team scope will be implemented using your User model.
    return false;
};

export async function GET(request, { params }) {
    try {
        await connectDB();

        const user = await getCurrentUser(request);
        const { id } = await params;

        if (!hasPermission(user?.roleId, 'call_logs', 'access')) {
            return NextResponse.json(
                { message: 'You do not have permission to access call logs.' },
                { status: 403 }
            );
        }

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return NextResponse.json(
                { message: 'Invalid call ID.' },
                { status: 400 }
            );
        }

        const scope = getScope(user);

        if (scope === 'team') {
            return NextResponse.json(
                { message: 'Team scope is not configured yet.' },
                { status: 501 }
            );
        }

        const call = await Call.findOne({
            _id: id,
            companyId: user.companyId,
        })
            .populate('callerId', 'name fullName email')
            .populate('refId');

        if (!call) {
            return NextResponse.json(
                { message: 'Call record not found.' },
                { status: 404 }
            );
        }

        if (!checkCallAccess(call, user, scope)) {
            return NextResponse.json(
                { message: 'You cannot access this call record.' },
                { status: 403 }
            );
        }

        return NextResponse.json({
            success: true,
            call,
        });

    } catch (error) {
        console.error('GET CALL ERROR:', error);

        return NextResponse.json(
            { message: error.message || 'Failed to fetch call details.' },
            { status: 500 }
        );
    }
}

export async function PUT(request, { params }) {
    try {
        await connectDB();

        const user = await getCurrentUser(request);
        const { id } = await params;

        if (!hasPermission(user?.roleId, 'call_logs', 'access')) {
            return NextResponse.json(
                { message: 'You do not have permission to access call logs.' },
                { status: 403 }
            );
        }

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return NextResponse.json(
                { message: 'Invalid call ID.' },
                { status: 400 }
            );
        }

        const scope = getScope(user);

        if (scope === 'team') {
            return NextResponse.json(
                { message: 'Team scope requires your User model team hierarchy.' },
                { status: 501 }
            );
        }

        const call = await Call.findOne({
            _id: id,
            companyId: user.companyId,
        });

        if (!call || !checkCallAccess(call, user, scope)) {
            return NextResponse.json(
                { message: 'Call record not found or access denied.' },
                { status: 404 }
            );
        }

        const body = await request.json();

        const allowedStatuses = [
            'initiated',
            'completed',
            'missed',
            'busy',
            'no_answer',
            'failed',
        ];

        const allowedOutcomes = [
            '',
            'connected',
            'not_connected',
            'interested',
            'not_interested',
            'callback',
            'wrong_number',
            'converted',
        ];

        if (
            body.status !== undefined &&
            !allowedStatuses.includes(body.status)
        ) {
            return NextResponse.json(
                { message: 'Invalid call status.' },
                { status: 400 }
            );
        }

        if (
            body.outcome !== undefined &&
            !allowedOutcomes.includes(body.outcome)
        ) {
            return NextResponse.json(
                { message: 'Invalid call outcome.' },
                { status: 400 }
            );
        }

        if (body.durationSeconds !== undefined) {
            const duration = Number(body.durationSeconds);

            if (!Number.isFinite(duration) || duration < 0) {
                return NextResponse.json(
                    { message: 'Invalid call duration.' },
                    { status: 400 }
                );
            }

            call.durationSeconds = duration;
        }

        if (body.status !== undefined) {
            call.status = body.status;
        }

        if (body.outcome !== undefined) {
            call.outcome = body.outcome;
        }

        if (body.notes !== undefined) {
            if (typeof body.notes !== 'string') {
                return NextResponse.json(
                    { message: 'Invalid call notes.' },
                    { status: 400 }
                );
            }

            call.notes = body.notes.trim();
        }

        if (body.followUpAt !== undefined) {
            if (body.followUpAt === null || body.followUpAt === '') {
                call.followUpAt = null;
            } else {
                const followUpDate = new Date(body.followUpAt);

                if (Number.isNaN(followUpDate.getTime())) {
                    return NextResponse.json(
                        { message: 'Invalid follow-up date.' },
                        { status: 400 }
                    );
                }

                call.followUpAt = followUpDate;
            }
        }

        await call.save();

        const updatedCall = await Call.findById(call._id)
            .populate('callerId', 'name fullName email')
            .populate('refId');

        return NextResponse.json({
            success: true,
            message: 'Call log updated successfully.',
            call: updatedCall,
        });

    } catch (error) {
        console.error('UPDATE CALL ERROR:', error);

        return NextResponse.json(
            { message: error.message || 'Failed to update call log.' },
            { status: 500 }
        );
    }
}