
import { NextResponse } from 'next/server';

import { connectDB } from '@/config/db';
import { getCurrentUser } from '@/utils/auth';

import Lead from '@/models/leads.model';
import LeadTask from '@/models/task.model';
import Call from '@/models/call.model';
import User from '@/models/user.model';
import Meeting from '@/models/meeting.model';

export async function GET(request) {
    try {
        await connectDB();

        // ============================================================
        // CURRENT USER
        // ============================================================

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

        const companyId = user.companyId;
        const userId = user._id;

        await user.populate({
            path: 'roleId',
            select: 'name isSystemRole permissions',
        });

        // ============================================================
        // ADMIN CHECK
        // ============================================================

        const isAdmin =
            user.roleId?.isSystemRole === true &&
            user.roleId?.name?.toLowerCase() === 'admin';

        // ============================================================
        // CURRENT DATE
        // ============================================================

        const now = new Date();

        const startOfToday = new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate()
        );

        const endOfToday = new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate() + 1
        );

        const dayOfWeek = now.getDay();

        const daysFromMonday =
            dayOfWeek === 0 ? 6 : dayOfWeek - 1;

        const startOfWeek = new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate() - daysFromMonday
        );

        const endOfWeek = new Date(
            startOfWeek.getFullYear(),
            startOfWeek.getMonth(),
            startOfWeek.getDate() + 7
        );

        const startOfMonth = new Date(
            now.getFullYear(),
            now.getMonth(),
            1
        );

        const startOfNextMonth = new Date(
            now.getFullYear(),
            now.getMonth() + 1,
            1
        );

        // ============================================================
        // SELECTED DATE RANGE
        // ============================================================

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

        const hasDateFilter =
            Object.keys(selectedDateFilter).length > 0;

        // ============================================================
        // VISIBILITY FILTERS
        // ============================================================

        const leadFilter = isAdmin
            ? { companyId }
            : {
                companyId,
                assignedTo: userId,
            };

        const taskFilter = isAdmin
            ? { companyId }
            : {
                companyId,
                $or: [
                    { createdBy: userId },
                    { assignedTo: userId },
                ],
            };

        const callFilter = isAdmin
            ? { companyId }
            : {
                companyId,
                callerId: userId,
            };

        // ============================================================
        // DATE-FILTERED ANALYTICS FILTERS
        // ============================================================

        const leadAnalyticsFilter = {
            ...leadFilter,
            ...(hasDateFilter && {
                createdAt: selectedDateFilter,
            }),
        };

        const taskAnalyticsFilter = {
            ...taskFilter,
            ...(hasDateFilter && {
                createdAt: selectedDateFilter,
            }),
        };

        const callAnalyticsFilter = {
            ...callFilter,
            ...(hasDateFilter && {
                calledAt: selectedDateFilter,
            }),
        };

        // ============================================================
        // WON THIS MONTH
        // ============================================================

        const wonThisMonthFilter = {
            ...leadFilter,
            stage: 'won',
            updatedAt: {
                $gte: startOfMonth,
                $lt: startOfNextMonth,
            },
        };

        // ============================================================
        // TODAY'S FOCUS TASKS
        // ============================================================

        const focusTaskFilter = {
            ...taskFilter,
            dueDate: {
                $lt: endOfToday,
            },
            status: {
                $nin: ['completed', 'cancelled'],
            },
        };

        // ============================================================
        // TASK STATUS FILTERS
        // ============================================================

        const pendingTaskFilter = {
            ...taskAnalyticsFilter,
            status: 'pending',
        };

        const completedTaskFilter = {
            ...taskAnalyticsFilter,
            status: 'completed',
        };

        const cancelledTaskFilter = {
            ...taskAnalyticsFilter,
            status: 'cancelled',
        };

        // ============================================================
        // DASHBOARD ANALYTICS QUERIES
        // ============================================================

        const [
            totalTasks,
            pendingTasks,
            completedTasks,
            cancelledTasks,
            overdueTasks,
            dueTodayTasks,
            dueThisWeekTasks,

            leadPipeline,
            leadStatus,
            leadSources,
            leadValue,
            pipelineValues,

            callStats,
            callsByStatus,
            dailyCalls,

            recentLeads,
            recentTasks,
            recentCalls,

            wonThisMonth,
            focusTasks,
        ] = await Promise.all([

            // --------------------------------------------------------
            // TASK COUNTS
            // --------------------------------------------------------

            LeadTask.countDocuments(taskAnalyticsFilter),

            LeadTask.countDocuments(pendingTaskFilter),

            LeadTask.countDocuments(completedTaskFilter),

            LeadTask.countDocuments(cancelledTaskFilter),

            LeadTask.countDocuments({
                ...taskAnalyticsFilter,
                dueDate: { $lt: now },
                status: {
                    $nin: ['completed', 'cancelled'],
                },
            }),

            LeadTask.countDocuments({
                ...taskAnalyticsFilter,
                dueDate: {
                    $gte: startOfToday,
                    $lt: endOfToday,
                },
                status: {
                    $nin: ['completed', 'cancelled'],
                },
            }),

            LeadTask.countDocuments({
                ...taskAnalyticsFilter,
                dueDate: {
                    $gte: startOfWeek,
                    $lt: endOfWeek,
                },
                status: {
                    $nin: ['completed', 'cancelled'],
                },
            }),

            // --------------------------------------------------------
            // LEAD PIPELINE COUNTS
            // --------------------------------------------------------

            Lead.aggregate([
                {
                    $match: leadAnalyticsFilter,
                },
                {
                    $group: {
                        _id: '$stage',
                        count: { $sum: 1 },
                    },
                },
            ]),

            // --------------------------------------------------------
            // LEAD STATUS
            // --------------------------------------------------------

            Lead.aggregate([
                {
                    $match: leadAnalyticsFilter,
                },
                {
                    $group: {
                        _id: '$status',
                        count: { $sum: 1 },
                    },
                },
            ]),

            // --------------------------------------------------------
            // LEAD SOURCES
            // --------------------------------------------------------

            Lead.aggregate([
                {
                    $match: leadAnalyticsFilter,
                },
                {
                    $group: {
                        _id: '$source',
                        count: { $sum: 1 },
                    },
                },
                {
                    $sort: {
                        count: -1,
                    },
                },
            ]),

            // --------------------------------------------------------
            // DEAL VALUE SUMMARY
            // --------------------------------------------------------

            Lead.aggregate([
                {
                    $match: leadAnalyticsFilter,
                },
                {
                    $group: {
                        _id: null,

                        totalValue: {
                            $sum: {
                                $ifNull: ['$dealValue', 0],
                            },
                        },

                        wonValue: {
                            $sum: {
                                $cond: [
                                    { $eq: ['$stage', 'won'] },
                                    { $ifNull: ['$dealValue', 0] },
                                    0,
                                ],
                            },
                        },

                        openPipelineValue: {
                            $sum: {
                                $cond: [
                                    {
                                        $and: [
                                            { $ne: ['$stage', 'won'] },
                                            { $ne: ['$stage', 'lost'] },
                                        ],
                                    },
                                    { $ifNull: ['$dealValue', 0] },
                                    0,
                                ],
                            },
                        },
                    },
                },
            ]),

            // --------------------------------------------------------
            // PIPELINE VALUE BY STAGE
            // --------------------------------------------------------

            Lead.aggregate([
                {
                    $match: leadAnalyticsFilter,
                },
                {
                    $group: {
                        _id: '$stage',

                        count: {
                            $sum: 1,
                        },

                        value: {
                            $sum: {
                                $ifNull: ['$dealValue', 0],
                            },
                        },
                    },
                },
            ]),

            // --------------------------------------------------------
            // CALL TOTALS
            // --------------------------------------------------------

            Call.aggregate([
                {
                    $match: callAnalyticsFilter,
                },
                {
                    $group: {
                        _id: null,

                        total: {
                            $sum: 1,
                        },

                        today: {
                            $sum: {
                                $cond: [
                                    {
                                        $and: [
                                            { $gte: ['$calledAt', startOfToday] },
                                            { $lt: ['$calledAt', endOfToday] },
                                        ],
                                    },
                                    1,
                                    0,
                                ],
                            },
                        },

                        week: {
                            $sum: {
                                $cond: [
                                    {
                                        $and: [
                                            { $gte: ['$calledAt', startOfWeek] },
                                            { $lt: ['$calledAt', endOfWeek] },
                                        ],
                                    },
                                    1,
                                    0,
                                ],
                            },
                        },

                        month: {
                            $sum: {
                                $cond: [
                                    {
                                        $and: [
                                            { $gte: ['$calledAt', startOfMonth] },
                                            { $lt: ['$calledAt', startOfNextMonth] },
                                        ],
                                    },
                                    1,
                                    0,
                                ],
                            },
                        },
                    },
                },
            ]),

            // --------------------------------------------------------
            // CALL STATUS
            // --------------------------------------------------------

            Call.aggregate([
                {
                    $match: callAnalyticsFilter,
                },
                {
                    $group: {
                        _id: '$status',
                        count: { $sum: 1 },
                    },
                },
            ]),

            // --------------------------------------------------------
            // DAILY CALL ACTIVITY
            // --------------------------------------------------------

            Call.aggregate([
                {
                    $match: callAnalyticsFilter,
                },
                {
                    $group: {
                        _id: {
                            $dateToString: {
                                format: '%Y-%m-%d',
                                date: '$calledAt',
                                timezone: 'Asia/Kolkata',
                            },
                        },

                        total: {
                            $sum: 1,
                        },

                        connected: {
                            $sum: {
                                $cond: [
                                    { $eq: ['$status', 'completed'] },
                                    1,
                                    0,
                                ],
                            },
                        },
                    },
                },
                {
                    $sort: {
                        _id: 1,
                    },
                },
            ]),

            // --------------------------------------------------------
            // RECENT LEADS
            // --------------------------------------------------------

            Lead.find(leadAnalyticsFilter)
                .sort({ updatedAt: -1 })
                .limit(5)
                .populate('assignedTo', 'name')
                .select(
                    'name phone companyName stage status assignedTo dealValue source updatedAt createdAt'
                )
                .lean(),

            // --------------------------------------------------------
            // RECENT TASKS
            // --------------------------------------------------------

            LeadTask.find(taskAnalyticsFilter)
                .sort({ updatedAt: -1 })
                .limit(5)
                .populate('assignedTo', 'name')
                .populate('leadId', 'name phone')
                .populate('createdBy', 'name')
                .select(
                    'title status priority assignedTo leadId createdBy dueDate updatedAt createdAt'
                )
                .lean(),

            // --------------------------------------------------------
            // RECENT CALLS
            // --------------------------------------------------------

            Call.find(callAnalyticsFilter)
                .sort({ calledAt: -1 })
                .limit(5)
                .populate('callerId', 'name')
                .populate('refId', 'name phone')
                .lean(),

            // --------------------------------------------------------
            // WON THIS MONTH
            // --------------------------------------------------------

            Lead.aggregate([
                {
                    $match: wonThisMonthFilter,
                },
                {
                    $group: {
                        _id: null,

                        count: {
                            $sum: 1,
                        },

                        value: {
                            $sum: {
                                $ifNull: ['$dealValue', 0],
                            },
                        },
                    },
                },
            ]),

            // --------------------------------------------------------
            // TODAY'S FOCUS TASKS
            // --------------------------------------------------------

            LeadTask.find(focusTaskFilter)
                .sort({ dueDate: 1 })
                .limit(10)
                .populate('assignedTo', 'name')
                .populate('leadId', 'name companyName')
                .select(
                    'title status priority assignedTo leadId dueDate'
                )
                .lean(),
        ]);

        // ============================================================
        // EMPLOYEE PERFORMANCE - ADMIN ONLY
        // ============================================================

        let employeePerformance = [];

        if (isAdmin) {
            const [
                employees,
                employeeLeads,
                employeeTasks,
                employeeCalls,
            ] = await Promise.all([

                User.find({
                    companyId,
                })
                    .select('name email status')
                    .sort({ name: 1 })
                    .lean(),

                // Employee leads
                Lead.aggregate([
                    {
                        $match: leadAnalyticsFilter,
                    },
                    {
                        $group: {
                            _id: '$assignedTo',

                            totalLeads: { $sum: 1 },

                            wonLeads: {
                                $sum: {
                                    $cond: [
                                        { $eq: ['$stage', 'won'] },
                                        1,
                                        0,
                                    ],
                                },
                            },

                            lostLeads: {
                                $sum: {
                                    $cond: [
                                        { $eq: ['$stage', 'lost'] },
                                        1,
                                        0,
                                    ],
                                },
                            },

                            totalDealValue: {
                                $sum: {
                                    $ifNull: ['$dealValue', 0],
                                },
                            },

                            wonDealValue: {
                                $sum: {
                                    $cond: [
                                        { $eq: ['$stage', 'won'] },
                                        { $ifNull: ['$dealValue', 0] },
                                        0,
                                    ],
                                },
                            },

                            lostDealValue: {
                                $sum: {
                                    $cond: [
                                        { $eq: ['$stage', 'lost'] },
                                        { $ifNull: ['$dealValue', 0] },
                                        0,
                                    ],
                                },
                            },
                        },
                    },
                ]),

                // Employee tasks
                LeadTask.aggregate([
                    {
                        $match: taskAnalyticsFilter,
                    },
                    {
                        $group: {
                            _id: '$assignedTo',

                            pendingTasks: {
                                $sum: {
                                    $cond: [
                                        { $eq: ['$status', 'pending'] },
                                        1,
                                        0,
                                    ],
                                },
                            },

                            completedTasks: {
                                $sum: {
                                    $cond: [
                                        { $eq: ['$status', 'completed'] },
                                        1,
                                        0,
                                    ],
                                },
                            },
                        },
                    },
                ]),

                // Employee calls
                Call.aggregate([
                    {
                        $match: callAnalyticsFilter,
                    },
                    {
                        $group: {
                            _id: '$callerId',

                            totalCalls: {
                                $sum: 1,
                            },
                        },
                    },
                ]),
            ]);

            // Employee meetings remain company-wide because the
            // Meeting date field has not yet been confirmed.
            const employeeMeetings = await Meeting.aggregate([
                {
                    $match: {
                        companyId,
                    },
                },
                {
                    $group: {
                        _id: '$assignedTo',

                        totalMeetings: {
                            $sum: 1,
                        },
                    },
                },
            ]);

            const leadMap = new Map(
                employeeLeads
                    .filter((item) => item._id)
                    .map((item) => [String(item._id), item])
            );

            const taskMap = new Map(
                employeeTasks
                    .filter((item) => item._id)
                    .map((item) => [String(item._id), item])
            );

            const callMap = new Map(
                employeeCalls
                    .filter((item) => item._id)
                    .map((item) => [String(item._id), item])
            );

            const meetingMap = new Map(
                employeeMeetings
                    .filter((item) => item._id)
                    .map((item) => [
                        String(item._id),
                        item.totalMeetings,
                    ])
            );

            employeePerformance = employees.map((employee) => {
                const id = String(employee._id);

                const leadData = leadMap.get(id) || {};
                const taskData = taskMap.get(id) || {};
                const callData = callMap.get(id) || {};

                const totalLeads = leadData.totalLeads || 0;
                const wonLeads = leadData.wonLeads || 0;
                const lostLeads = leadData.lostLeads || 0;

                const decidedLeads = wonLeads + lostLeads;

                return {
                    _id: employee._id,
                    name: employee.name,
                    email: employee.email,
                    status: employee.status,

                    totalLeads,
                    wonLeads,
                    lostLeads,

                    winRate: decidedLeads > 0
                        ? Number(
                            ((wonLeads / decidedLeads) * 100).toFixed(1)
                        )
                        : 0,

                    totalMeetings:
                        meetingMap.get(id) || 0,

                    totalDealValue:
                        leadData.totalDealValue || 0,

                    wonDealValue:
                        leadData.wonDealValue || 0,

                    lostDealValue:
                        leadData.lostDealValue || 0,

                    pendingTasks:
                        taskData.pendingTasks || 0,

                    completedTasks:
                        taskData.completedTasks || 0,

                    totalCalls:
                        callData.totalCalls || 0,
                };
            });
        }

        // ============================================================
        // TASK SUMMARY
        // ============================================================

        const taskSummary = {
            total: totalTasks,
            pending: pendingTasks,
            completed: completedTasks,
            cancelled: cancelledTasks,
            overdue: overdueTasks,
            dueToday: dueTodayTasks,
            dueThisWeek: dueThisWeekTasks,
        };

        // ============================================================
        // LEAD PIPELINE MAP
        // ============================================================

        const pipelineMap = {
            new: 0,
            contacted: 0,
            qualified: 0,
            proposal_sent: 0,
            negotiation: 0,
            won: 0,
            lost: 0,
        };

        leadPipeline.forEach((item) => {
            if (item._id in pipelineMap) {
                pipelineMap[item._id] = item.count;
            }
        });

        // ============================================================
        // PIPELINE VALUE MAP
        // ============================================================

        const pipelineValueMap = {
            new: { count: 0, value: 0 },
            contacted: { count: 0, value: 0 },
            qualified: { count: 0, value: 0 },
            proposal_sent: { count: 0, value: 0 },
            negotiation: { count: 0, value: 0 },
            won: { count: 0, value: 0 },
            lost: { count: 0, value: 0 },
        };

        pipelineValues.forEach((item) => {
            if (item._id in pipelineValueMap) {
                pipelineValueMap[item._id] = {
                    count: item.count,
                    value: item.value,
                };
            }
        });

        // ============================================================
        // LEAD STATUS MAP
        // ============================================================

        const leadStatusMap = {
            open: 0,
            closed: 0,
            junk: 0,
        };

        leadStatus.forEach((item) => {
            if (item._id in leadStatusMap) {
                leadStatusMap[item._id] = item.count;
            }
        });

        // ============================================================
        // LEAD SOURCE MAP
        // ============================================================

        const leadSourceMap = {};

        leadSources.forEach((item) => {
            if (item._id) {
                leadSourceMap[item._id] = item.count;
            }
        });

        // ============================================================
        // CALL STATUS MAP
        // ============================================================

        const callStatusMap = {
            initiated: 0,
            completed: 0,
            missed: 0,
            busy: 0,
            no_answer: 0,
            failed: 0,
        };

        callsByStatus.forEach((item) => {
            if (item._id in callStatusMap) {
                callStatusMap[item._id] = item.count;
            }
        });

        // ============================================================
        // CALL SUMMARY
        // ============================================================

        const callTotals = callStats[0] || {
            total: 0,
            today: 0,
            week: 0,
            month: 0,
        };

        const meaningfulCalls =
            callStatusMap.completed +
            callStatusMap.missed +
            callStatusMap.busy +
            callStatusMap.no_answer +
            callStatusMap.failed;

        const connectionRate =
            meaningfulCalls > 0
                ? Number(
                    (
                        (callStatusMap.completed / meaningfulCalls) * 100
                    ).toFixed(1)
                )
                : 0;

        // ============================================================
        // DAILY CALL SUMMARY
        // ============================================================

        const dailyCallSummary = dailyCalls.map((item) => ({
            date: item._id,
            total: item.total,
            connected: item.connected,
            notConnected: item.total - item.connected,
        }));

        // ============================================================
        // LEAD SUMMARY
        // ============================================================

        const totalLeads = Object.values(pipelineMap).reduce(
            (sum, value) => sum + value,
            0
        );

        const wonLeads = pipelineMap.won || 0;

        const conversionRate =
            totalLeads > 0
                ? Number(
                    ((wonLeads / totalLeads) * 100).toFixed(1)
                )
                : 0;

        // ============================================================
        // DEAL VALUE
        // ============================================================

        const dealValue = leadValue[0] || {
            totalValue: 0,
            wonValue: 0,
            openPipelineValue: 0,
        };

        // ============================================================
        // WON THIS MONTH SUMMARY
        // ============================================================

        const wonThisMonthSummary = wonThisMonth[0] || {
            count: 0,
            value: 0,
        };

        // ============================================================
        // TODAY'S FOCUS
        // ============================================================

        const todayFocus = focusTasks.map((task) => ({
            _id: task._id,
            title: task.title,
            status: task.status,
            priority: task.priority,
            dueDate: task.dueDate,
            assignedTo: task.assignedTo,
            lead: task.leadId,
            isOverdue: new Date(task.dueDate) < startOfToday,
        }));

        // ============================================================
        // RECENT ACTIVITY
        // ============================================================

        const recentActivity = [];

        recentTasks.forEach((task) => {
            recentActivity.push({
                id: `task-${task._id}`,
                type: 'task',
                action:
                    task.status === 'completed'
                        ? 'Task completed'
                        : 'Task updated',
                title: task.title,
                status: task.status,
                priority: task.priority,
                date: task.updatedAt,
                referenceId: task._id,
            });
        });

        recentCalls.forEach((call) => {
            recentActivity.push({
                id: `call-${call._id}`,
                type: 'call',
                action: 'Call made',
                title:
                    call.refId?.name ||
                    call.phoneNumber ||
                    'Call',
                status: call.status,
                date: call.calledAt,
                referenceId: call._id,
            });
        });

        recentLeads.forEach((lead) => {
            recentActivity.push({
                id: `lead-${lead._id}`,
                type: 'lead',
                action: 'Lead updated',
                title: lead.name,
                status: lead.stage,
                date: lead.updatedAt,
                referenceId: lead._id,
            });
        });

        recentActivity.sort(
            (a, b) =>
                new Date(b.date).getTime() -
                new Date(a.date).getTime()
        );

        const limitedRecentActivity = recentActivity.slice(0, 8);

        // ============================================================
        // RESPONSE
        // ============================================================

        return NextResponse.json({
            success: true,

            data: {
                isAdmin,

                employeePerformance,

                // TASK ANALYTICS
                tasks: taskSummary,

                // TODAY'S FOCUS
                todayFocus,

                // LEAD ANALYTICS
                leads: {
                    total: totalLeads,
                    pipeline: pipelineMap,
                    pipelineValues: pipelineValueMap,
                    status: leadStatusMap,
                    conversionRate,
                    won: wonLeads,

                    dealValue: {
                        total: dealValue.totalValue || 0,
                        won: dealValue.wonValue || 0,
                        openPipeline: dealValue.openPipelineValue || 0,
                    },

                    sources: leadSourceMap,
                },

                // TOP-LEVEL PIPELINE VALUES
                pipelineValues: pipelineValueMap,

                // WON THIS MONTH
                wonThisMonth: {
                    count: wonThisMonthSummary.count,
                    value: wonThisMonthSummary.value,
                },

                // CALL ANALYTICS
                calls: {
                    total: callTotals.total || 0,
                    today: callTotals.today || 0,
                    week: callTotals.week || 0,
                    month: callTotals.month || 0,
                    byStatus: callStatusMap,
                    connectionRate,
                    daily: dailyCallSummary,
                },

                // TOP-LEVEL DAILY CALL DATA
                dailyCalls: dailyCallSummary,

                // RECENT ACTIVITY
                recentActivity: limitedRecentActivity,

                // RECENT DATA
                recentLeads,
                recentTasks,
            },
        });
    } catch (error) {
        console.error('GET DASHBOARD ANALYTICS ERROR:', error);

        return NextResponse.json(
            {
                success: false,
                message:
                    error.message ||
                    'Failed to fetch dashboard analytics.',
            },
            { status: 400 }
        );
    }
}
