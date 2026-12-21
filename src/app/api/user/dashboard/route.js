
// src/app/api/user/dashboard/route.js

import { NextResponse } from 'next/server';

import { connectDB } from '@/config/db';
import { getCurrentUser } from '@/utils/auth';
import '@/models/index.js';

import User from '@/models/user.model';
import Lead from '@/models/leads.model';
import LeadTask from '@/models/task.model';
import Call from '@/models/call.model';

export async function GET(request) {
    try {
        await connectDB();

        const user = await getCurrentUser(request);

        if (!user) {
            return NextResponse.json(
                { success: false, message: 'User not found.' },
                { status: 401 }
            );
        }

        const companyId = user.companyId;
        const userId = user._id;

        await user.populate({
            path: 'roleId',
            select: 'name isSystemRole permissions',
        });

        const isAdmin =
            user.roleId?.isSystemRole === true &&
            user.roleId?.name?.toLowerCase() === 'admin';

        // ------------------------------------------------------------
        // DATE RANGE
        // ------------------------------------------------------------

        const { searchParams } = new URL(request.url);

        const startDateParam = searchParams.get('startDate');
        const endDateParam = searchParams.get('endDate');

        let selectedDateFilter = {};

        if (startDateParam || endDateParam) {
            const startDate = startDateParam
                ? new Date(startDateParam)
                : null;

            const endDate = endDateParam
                ? new Date(endDateParam)
                : null;

            if (
                (startDate && Number.isNaN(startDate.getTime())) ||
                (endDate && Number.isNaN(endDate.getTime()))
            ) {
                return NextResponse.json(
                    {
                        success: false,
                        message: 'Invalid date range.',
                    },
                    { status: 400 }
                );
            }

            if (startDate && endDate && startDate > endDate) {
                return NextResponse.json(
                    {
                        success: false,
                        message: 'Start date cannot be after end date.',
                    },
                    { status: 400 }
                );
            }

            selectedDateFilter = {
                ...(startDate && { $gte: startDate }),
                ...(endDate && { $lte: endDate }),
            };
        }

        // ------------------------------------------------------------
        // VISIBILITY FILTERS
        // ------------------------------------------------------------

        const leadVisibilityFilter = isAdmin
            ? { companyId }
            : {
                companyId,
                assignedTo: userId,
            };

        const taskVisibilityFilter = isAdmin
            ? { companyId }
            : {
                companyId,
                $or: [
                    { createdBy: userId },
                    { assignedTo: userId },
                ],
            };

        const callVisibilityFilter = isAdmin
            ? { companyId }
            : {
                companyId,
                callerId: userId,
            };

        // ------------------------------------------------------------
        // APPLY SELECTED DATE RANGE
        // ------------------------------------------------------------

        const leadDateFilter = {
            ...leadVisibilityFilter,
            ...(Object.keys(selectedDateFilter).length > 0 && {
                createdAt: selectedDateFilter,
            }),
        };

        const taskDateFilter = {
            ...taskVisibilityFilter,
            ...(Object.keys(selectedDateFilter).length > 0 && {
                createdAt: selectedDateFilter,
            }),
        };

        const callDateFilter = {
            ...callVisibilityFilter,
            ...(Object.keys(selectedDateFilter).length > 0 && {
                calledAt: selectedDateFilter,
            }),
        };

        // ------------------------------------------------------------
        // STANDARD TIME RANGES
        // ------------------------------------------------------------

        const now = new Date();

        const startOfToday = new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate()
        );

        const startOfWeek = new Date(
            now.getTime() - 7 * 24 * 60 * 60 * 1000
        );

        const startOfMonth = new Date(
            now.getTime() - 30 * 24 * 60 * 60 * 1000
        );

        // ------------------------------------------------------------
        // DASHBOARD DATA
        // ------------------------------------------------------------

        const [
            usersCount,
            leadsCount,
            tasksCount,
            callsTotal,
            wonDealsCount,
            callsToday,
            callsWeek,
            callsMonth,
            callsByStatus,
            callsByCaller,
            recentCalls,
            recentLeads,
            recentTasks,
        ] = await Promise.all([
            // Total company users (not date-filtered)
            isAdmin
                ? User.countDocuments({ companyId })
                : Promise.resolve(0),

            // Leads in selected date range
            Lead.countDocuments(leadDateFilter),

            // Tasks in selected date range
            LeadTask.countDocuments(taskDateFilter),

            // Calls in selected date range
            Call.countDocuments(callDateFilter),

            // Won leads in selected date range
            Lead.countDocuments({
                ...leadDateFilter,
                stage: 'won',
            }),

            // Calls today
            Call.countDocuments({
                ...callDateFilter,
                calledAt: {
                    $gte: startOfToday,
                    ...(Object.keys(selectedDateFilter).length > 0
                        ? {
                            ...(selectedDateFilter.$gte && {
                                $gte: new Date(
                                    Math.max(
                                        startOfToday.getTime(),
                                        selectedDateFilter.$gte.getTime()
                                    )
                                ),
                            }),
                            ...(selectedDateFilter.$lte && {
                                $lte: selectedDateFilter.$lte,
                            }),
                        }
                        : {}),
                },
            }),

            // Calls in the last 7 days
            Call.countDocuments({
                ...callDateFilter,
                calledAt: {
                    $gte:
                        selectedDateFilter.$gte &&
                            selectedDateFilter.$gte > startOfWeek
                            ? selectedDateFilter.$gte
                            : startOfWeek,
                    ...(selectedDateFilter.$lte && {
                        $lte: selectedDateFilter.$lte,
                    }),
                },
            }),

            // Calls in the last 30 days
            Call.countDocuments({
                ...callDateFilter,
                calledAt: {
                    $gte:
                        selectedDateFilter.$gte &&
                            selectedDateFilter.$gte > startOfMonth
                            ? selectedDateFilter.$gte
                            : startOfMonth,
                    ...(selectedDateFilter.$lte && {
                        $lte: selectedDateFilter.$lte,
                    }),
                },
            }),

            // Calls by status
            Call.aggregate([
                {
                    $match: callDateFilter,
                },
                {
                    $group: {
                        _id: '$status',
                        count: { $sum: 1 },
                    },
                },
            ]),

            // Calls by caller
            Call.aggregate([
                {
                    $match: callDateFilter,
                },
                {
                    $group: {
                        _id: '$callerId',
                        count: { $sum: 1 },
                    },
                },
                {
                    $sort: { count: -1 },
                },
                {
                    $limit: 5,
                },
                {
                    $lookup: {
                        from: 'users',
                        localField: '_id',
                        foreignField: '_id',
                        as: 'user',
                    },
                },
                {
                    $unwind: {
                        path: '$user',
                        preserveNullAndEmptyArrays: true,
                    },
                },
                {
                    $project: {
                        _id: 1,
                        count: 1,
                        name: '$user.name',
                        email: '$user.email',
                    },
                },
            ]),

            // Recent calls
            Call.find(callDateFilter)
                .sort({ calledAt: -1 })
                .limit(5)
                .populate('callerId', 'name email')
                .populate('refId', 'name phone')
                .lean(),

            // Recent leads
            Lead.find(leadDateFilter)
                .sort({ updatedAt: -1 })
                .limit(5)
                .populate('assignedTo', 'name')
                .select(
                    'name phone companyName stage status assignedTo updatedAt createdAt'
                )
                .lean(),

            // Recent tasks
            LeadTask.find(taskDateFilter)
                .sort({ updatedAt: -1 })
                .limit(5)
                .populate('assignedTo', 'name')
                .populate('leadId', 'name phone')
                .populate('createdBy', 'name')
                .select(
                    'title status priority assignedTo leadId createdBy dueDate updatedAt createdAt'
                )
                .lean(),
        ]);

        // ------------------------------------------------------------
        // CALL STATUS MAP
        // ------------------------------------------------------------

        const statusMap = callsByStatus.reduce((acc, item) => {
            acc[item._id] = item.count;
            return acc;
        }, {});

        // ------------------------------------------------------------
        // RESPONSE
        // ------------------------------------------------------------

        return NextResponse.json({
            success: true,

            data: {
                isAdmin,

                users: usersCount,
                leads: leadsCount,
                calls: callsTotal,
                tasks: tasksCount,
                wonDeals: wonDealsCount,

                recentLeads,
                recentTasks,

                callsDetail: {
                    total: callsTotal,
                    today: callsToday,
                    week: callsWeek,
                    month: callsMonth,

                    byStatus: {
                        initiated: statusMap.initiated || 0,
                        completed: statusMap.completed || 0,
                        missed: statusMap.missed || 0,
                        busy: statusMap.busy || 0,
                        no_answer: statusMap.no_answer || 0,
                        failed: statusMap.failed || 0,
                    },

                    byCaller: callsByCaller,
                    recent: recentCalls,
                },
            },
        });
    } catch (error) {
        console.error('GET DASHBOARD ERROR:', error);

        return NextResponse.json(
            {
                success: false,
                message:
                    error.message || 'Failed to fetch dashboard data.',
            },
            { status: 400 }
        );
    }
}
