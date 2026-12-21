
// src/controllers/user/reportsController.js

import Lead from '@/models/leads.model.js';
import LeadTask from '@/models/task.model.js';
import Call from '@/models/call.model.js';
import User from '@/models/user.model.js';

// ============================================================
// CONSTANTS
// ============================================================

const STAGES = [
    'new',
    'contacted',
    'qualified',
    'proposal_sent',
    'negotiation',
    'won',
    'lost',
];

const SOURCES = {
    facebook: 'Facebook',
    google: 'Google Ads',
    website: 'Website',
    whatsapp: 'WhatsApp',
    manual: 'Manual',
    indiamart: 'IndiaMART',
    tradeindia: 'TradeIndia',
    other: 'Other',
};

const CALL_STATUSES = [
    'initiated',
    'completed',
    'missed',
    'busy',
    'no_answer',
    'failed',
];

// ============================================================
// DATE HELPERS
// ============================================================

function startOfDay(date) {
    const result = new Date(date);
    result.setHours(0, 0, 0, 0);
    return result;
}

function endOfDayExclusive(date) {
    const result = startOfDay(date);
    result.setDate(result.getDate() + 1);
    return result;
}

function getDateRange(range, from, to) {
    const now = new Date();
    const today = startOfDay(now);
    const tomorrow = endOfDayExclusive(now);

    if (range === 'custom') {
        if (!from || !to) {
            throw new Error('Custom date range requires from and to dates.');
        }

        const start = new Date(`${from}T00:00:00`);
        const endDate = new Date(`${to}T00:00:00`);

        if (
            Number.isNaN(start.getTime()) ||
            Number.isNaN(endDate.getTime())
        ) {
            throw new Error('Invalid custom date range.');
        }

        if (start > endDate) {
            throw new Error('From date cannot be after To date.');
        }

        return {
            start,
            end: endOfDayExclusive(endDate),
        };
    }

    if (range === 'today') {
        return { start: today, end: tomorrow };
    }

    if (range === 'last_3_days') {
        const start = new Date(today);
        start.setDate(start.getDate() - 2);

        return { start, end: tomorrow };
    }

    if (range === 'this_month') {
        return {
            start: new Date(now.getFullYear(), now.getMonth(), 1),
            end: tomorrow,
        };
    }

    if (range === 'last_month') {
        return {
            start: new Date(now.getFullYear(), now.getMonth() - 1, 1),
            end: new Date(now.getFullYear(), now.getMonth(), 1),
        };
    }

    if (range === 'last_3_months') {
        return {
            start: new Date(now.getFullYear(), now.getMonth() - 2, 1),
            end: tomorrow,
        };
    }

    return {
        start: new Date(now.getFullYear(), now.getMonth(), 1),
        end: tomorrow,
    };
}

// Previous period has the same duration as the selected period.
function getPreviousDateRange(start, end) {
    const duration = end.getTime() - start.getTime();

    return {
        start: new Date(start.getTime() - duration),
        end: new Date(start),
    };
}

// ============================================================
// COMPARISON HELPER
// ============================================================

function getPercentageChange(current, previous) {
    const currentValue = Number(current || 0);
    const previousValue = Number(previous || 0);

    if (previousValue === 0) {
        return {
            value: currentValue > 0 ? 100 : 0,
            direction: currentValue > 0 ? 'up' : 'same',
            current: currentValue,
            previous: previousValue,
        };
    }

    const percentage = Number(
        (((currentValue - previousValue) / Math.abs(previousValue)) * 100).toFixed(1)
    );

    return {
        value: Math.abs(percentage),
        direction:
            percentage > 0 ? 'up' : percentage < 0 ? 'down' : 'same',
        current: currentValue,
        previous: previousValue,
    };
}

// ============================================================
// AGGREGATION HELPERS
// ============================================================

async function getLeadSummary(filter) {
    const [total, stages, values, sources] = await Promise.all([
        Lead.countDocuments(filter),

        Lead.aggregate([
            { $match: filter },
            {
                $group: {
                    _id: '$stage',
                    count: { $sum: 1 },
                    value: {
                        $sum: { $ifNull: ['$dealValue', 0] },
                    },
                },
            },
        ]),

        Lead.aggregate([
            { $match: filter },
            {
                $group: {
                    _id: null,
                    totalValue: {
                        $sum: { $ifNull: ['$dealValue', 0] },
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
                    lostValue: {
                        $sum: {
                            $cond: [
                                { $eq: ['$stage', 'lost'] },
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

        Lead.aggregate([
            { $match: filter },
            {
                $group: {
                    _id: '$source',
                    leads: { $sum: 1 },
                    won: {
                        $sum: {
                            $cond: [
                                { $eq: ['$stage', 'won'] },
                                1,
                                0,
                            ],
                        },
                    },
                },
            },
        ]),
    ]);

    const pipeline = {};

    STAGES.forEach((stage) => {
        pipeline[stage] = { count: 0, value: 0 };
    });

    stages.forEach((item) => {
        if (pipeline[item._id]) {
            pipeline[item._id] = {
                count: item.count,
                value: item.value || 0,
            };
        }
    });

    const deal = values[0] || {
        totalValue: 0,
        wonValue: 0,
        lostValue: 0,
        openPipelineValue: 0,
    };

    const sourceMap = Object.fromEntries(
        sources.map((item) => [
            item._id,
            {
                source: item._id,
                label: SOURCES[item._id] || item._id || 'Other',
                leads: item.leads,
                won: item.won,
                conversion: item.leads
                    ? Number(((item.won / item.leads) * 100).toFixed(1))
                    : 0,
            },
        ])
    );

    const leadSources = Object.keys(SOURCES).map(
        (source) =>
            sourceMap[source] || {
                source,
                label: SOURCES[source],
                leads: 0,
                won: 0,
                conversion: 0,
            }
    );

    const won = pipeline.won.count;
    const lost = pipeline.lost.count;
    const decided = won + lost;

    return {
        total,
        pipeline,
        won,
        conversionRate: total
            ? Number(((won / total) * 100).toFixed(1))
            : 0,
        winRate: decided
            ? Number(((won / decided) * 100).toFixed(1))
            : 0,
        sources: leadSources,
        deals: {
            totalValue: deal.totalValue || 0,
            wonValue: deal.wonValue || 0,
            lostValue: deal.lostValue || 0,
            openPipelineValue: deal.openPipelineValue || 0,
        },
    };
}

// ============================================================
// TASK SUMMARY
// ============================================================

async function getTaskSummary(filter, start, end) {
    const [total, statuses, timing, overdue] = await Promise.all([
        LeadTask.countDocuments(filter),

        LeadTask.aggregate([
            { $match: filter },
            {
                $group: {
                    _id: '$status',
                    count: { $sum: 1 },
                },
            },
        ]),

        LeadTask.aggregate([
            {
                $match: {
                    ...filter,
                    status: 'completed',
                    completedAt: { $gte: start, $lt: end },
                },
            },
            {
                $project: {
                    onTime: {
                        $lte: ['$completedAt', '$dueDate'],
                    },
                },
            },
            {
                $group: {
                    _id: '$onTime',
                    count: { $sum: 1 },
                },
            },
        ]),

        LeadTask.countDocuments({
            ...filter,
            status: 'pending',
            dueDate: { $lt: new Date() },
        }),
    ]);

    const result = {
        pending: 0,
        completed: 0,
        cancelled: 0,
    };

    statuses.forEach((item) => {
        if (item._id in result) {
            result[item._id] = item.count;
        }
    });

    const completedTiming = {
        completedOnTime: 0,
        completedLate: 0,
    };

    timing.forEach((item) => {
        if (item._id === true) {
            completedTiming.completedOnTime = item.count;
        }

        if (item._id === false) {
            completedTiming.completedLate = item.count;
        }
    });

    const completed = result.completed;
    const completionRate = total
        ? Number(((completed / total) * 100).toFixed(1))
        : 0;

    return {
        total,
        ...result,
        ...completedTiming,
        overdue,
        completionRate,
    };
}

// ============================================================
// CALL SUMMARY
// ============================================================

async function getCallSummary(filter) {
    const [total, statuses, stats, daily] = await Promise.all([
        Call.countDocuments(filter),

        Call.aggregate([
            { $match: filter },
            {
                $group: {
                    _id: '$status',
                    count: { $sum: 1 },
                },
            },
        ]),

        Call.aggregate([
            { $match: filter },
            {
                $group: {
                    _id: null,
                    totalDuration: {
                        $sum: { $ifNull: ['$durationSeconds', 0] },
                    },
                    averageDuration: {
                        $avg: { $ifNull: ['$durationSeconds', 0] },
                    },
                },
            },
        ]),

        Call.aggregate([
            { $match: filter },
            {
                $group: {
                    _id: {
                        $dateToString: {
                            format: '%Y-%m-%d',
                            date: '$calledAt',
                            timezone: 'Asia/Kolkata',
                        },
                    },
                    total: { $sum: 1 },
                    connected: {
                        $sum: {
                            $cond: [
                                { $eq: ['$status', 'completed'] },
                                1,
                                0,
                            ],
                        },
                    },
                    notConnected: {
                        $sum: {
                            $cond: [
                                { $ne: ['$status', 'completed'] },
                                1,
                                0,
                            ],
                        },
                    },
                },
            },
            { $sort: { _id: 1 } },
        ]),
    ]);

    const callStatus = Object.fromEntries(
        CALL_STATUSES.map((status) => [status, 0])
    );

    statuses.forEach((item) => {
        if (item._id in callStatus) {
            callStatus[item._id] = item.count;
        }
    });

    const meaningfulCalls =
        callStatus.completed +
        callStatus.missed +
        callStatus.busy +
        callStatus.no_answer +
        callStatus.failed;

    const connectionRate = meaningfulCalls
        ? Number(((callStatus.completed / meaningfulCalls) * 100).toFixed(1))
        : 0;

    const callStats = stats[0] || {
        totalDuration: 0,
        averageDuration: 0,
    };

    return {
        total,
        ...callStatus,
        connectionRate,
        totalDuration: callStats.totalDuration || 0,
        averageDuration: Number(
            callStats.averageDuration || 0
        ).toFixed(1),
        daily: daily.map((item) => ({
            date: item._id,
            total: item.total,
            connected: item.connected,
            notConnected: item.notConnected,
        })),
    };
}

// ============================================================
// MAIN REPORT SERVICE
// ============================================================

export const getReportsService = async ({
    user,
    range = 'this_month',
    from,
    to,
    compare = true,
}) => {
    if (!user) {
        throw new Error('User not found.');
    }

    const companyId = user.companyId;
    const userId = user._id;

    const isAdmin =
        user.roleId?.isSystemRole === true &&
        user.roleId?.name?.toLowerCase() === 'admin';

    const { start, end } = getDateRange(range, from, to);

    const previousRange = getPreviousDateRange(start, end);

    // --------------------------------------------------------
    // DATA VISIBILITY
    // --------------------------------------------------------

    const leadFilter = isAdmin
        ? { companyId }
        : { companyId, assignedTo: userId };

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
        : { companyId, callerId: userId };

    // --------------------------------------------------------
    // DATE FILTERS
    // --------------------------------------------------------

    const leadDateFilter = {
        ...leadFilter,
        createdAt: { $gte: start, $lt: end },
    };

    const taskDateFilter = {
        ...taskFilter,
        createdAt: { $gte: start, $lt: end },
    };

    const callDateFilter = {
        ...callFilter,
        calledAt: { $gte: start, $lt: end },
    };

    const previousLeadFilter = {
        ...leadFilter,
        createdAt: {
            $gte: previousRange.start,
            $lt: previousRange.end,
        },
    };

    const previousTaskFilter = {
        ...taskFilter,
        createdAt: {
            $gte: previousRange.start,
            $lt: previousRange.end,
        },
    };

    const previousCallFilter = {
        ...callFilter,
        calledAt: {
            $gte: previousRange.start,
            $lt: previousRange.end,
        },
    };

    // --------------------------------------------------------
    // MAIN REPORT DATA
    // --------------------------------------------------------

    const [
        leadSummary,
        taskSummary,
        callSummary,
        previousLeadSummary,
        previousTaskSummary,
        previousCallSummary,
    ] = await Promise.all([
        getLeadSummary(leadDateFilter),
        getTaskSummary(taskDateFilter, start, end),
        getCallSummary(callDateFilter),

        ...(compare
            ? [
                getLeadSummary(previousLeadFilter),
                getTaskSummary(
                    previousTaskFilter,
                    previousRange.start,
                    previousRange.end
                ),
                getCallSummary(previousCallFilter),
            ]
            : [
                Promise.resolve(null),
                Promise.resolve(null),
                Promise.resolve(null),
            ]),
    ]);

    // --------------------------------------------------------
    // TEAM PERFORMANCE
    // --------------------------------------------------------

    const PER_USER_LIMIT = 25;

    const usersToReport = isAdmin
        ? await User.find({
            companyId,
            status: 'active',
        })
            .select('_id name email')
            .sort({ name: 1 })
            .limit(PER_USER_LIMIT)
            .lean()
        : await User.find({ _id: userId })
            .select('_id name email')
            .lean();

    const userIds = usersToReport.map((item) => item._id);

    const [leadsByUser, tasksByUser, callsByUser] =
        await Promise.all([
            Lead.aggregate([
                {
                    $match: {
                        ...leadDateFilter,
                        assignedTo: { $in: userIds },
                    },
                },
                {
                    $group: {
                        _id: '$assignedTo',
                        leads: { $sum: 1 },
                        won: {
                            $sum: {
                                $cond: [
                                    { $eq: ['$stage', 'won'] },
                                    1,
                                    0,
                                ],
                            },
                        },
                        pipelineValue: {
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
                        wonValue: {
                            $sum: {
                                $cond: [
                                    { $eq: ['$stage', 'won'] },
                                    { $ifNull: ['$dealValue', 0] },
                                    0,
                                ],
                            },
                        },
                    },
                },
            ]),

            LeadTask.aggregate([
                {
                    $match: {
                        ...taskDateFilter,
                        $or: [
                            { assignedTo: { $in: userIds } },
                            { createdBy: { $in: userIds } },
                        ],
                    },
                },
                {
                    $group: {
                        _id: '$assignedTo',
                        tasks: { $sum: 1 },
                        completed: {
                            $sum: {
                                $cond: [
                                    { $eq: ['$status', 'completed'] },
                                    1,
                                    0,
                                ],
                            },
                        },
                        pending: {
                            $sum: {
                                $cond: [
                                    { $eq: ['$status', 'pending'] },
                                    1,
                                    0,
                                ],
                            },
                        },
                    },
                },
            ]),

            Call.aggregate([
                {
                    $match: {
                        ...callDateFilter,
                        callerId: { $in: userIds },
                    },
                },
                {
                    $group: {
                        _id: '$callerId',
                        calls: { $sum: 1 },
                        connected: {
                            $sum: {
                                $cond: [
                                    { $eq: ['$status', 'completed'] },
                                    1,
                                    0,
                                ],
                            },
                        },
                        duration: {
                            $sum: {
                                $ifNull: ['$durationSeconds', 0],
                            },
                        },
                    },
                },
            ]),
        ]);

    const makeMap = (items) =>
        items.reduce((acc, item) => {
            if (item._id) {
                acc[String(item._id)] = item;
            }

            return acc;
        }, {});

    const leadsMap = makeMap(leadsByUser);
    const tasksMap = makeMap(tasksByUser);
    const callsMap = makeMap(callsByUser);

    const perUser = usersToReport.map((employee) => {
        const key = String(employee._id);

        const leadData = leadsMap[key] || {};
        const taskData = tasksMap[key] || {};
        const callData = callsMap[key] || {};

        const leads = leadData.leads || 0;
        const won = leadData.won || 0;

        return {
            userId: employee._id,
            name: employee.name || '—',
            email: employee.email || '—',

            leads,
            won,
            conversionRate: leads
                ? Number(((won / leads) * 100).toFixed(1))
                : 0,

            wonValue: leadData.wonValue || 0,
            pipelineValue: leadData.pipelineValue || 0,

            tasks: taskData.tasks || 0,
            tasksCompleted: taskData.completed || 0,
            tasksPending: taskData.pending || 0,

            calls: callData.calls || 0,
            callsConnected: callData.connected || 0,
            callDuration: callData.duration || 0,
        };
    });

    perUser.sort((a, b) => b.leads - a.leads);

    // --------------------------------------------------------
    // TEAM TOTALS
    // --------------------------------------------------------

    const teamTotals = perUser.reduce(
        (acc, employee) => {
            acc.leads += employee.leads;
            acc.won += employee.won;
            acc.pipelineValue += employee.pipelineValue;
            acc.wonValue += employee.wonValue;
            acc.tasks += employee.tasks;
            acc.tasksCompleted += employee.tasksCompleted;
            acc.calls += employee.calls;
            acc.callsConnected += employee.callsConnected;

            return acc;
        },
        {
            leads: 0,
            won: 0,
            pipelineValue: 0,
            wonValue: 0,
            tasks: 0,
            tasksCompleted: 0,
            calls: 0,
            callsConnected: 0,
        }
    );

    teamTotals.conversionRate = teamTotals.leads
        ? Number(
            ((teamTotals.won / teamTotals.leads) * 100).toFixed(1)
        )
        : 0;

    teamTotals.connectionRate = teamTotals.calls
        ? Number(
            ((teamTotals.callsConnected / teamTotals.calls) * 100).toFixed(1)
        )
        : 0;

    // --------------------------------------------------------
    // PREVIOUS PERIOD COMPARISONS
    // --------------------------------------------------------

    const comparison = compare
        ? {
            leads: getPercentageChange(
                leadSummary.total,
                previousLeadSummary.total
            ),

            dealValue: getPercentageChange(
                leadSummary.deals.totalValue,
                previousLeadSummary.deals.totalValue
            ),

            calls: getPercentageChange(
                callSummary.total,
                previousCallSummary.total
            ),

            tasksCompleted: getPercentageChange(
                taskSummary.completed,
                previousTaskSummary.completed
            ),

            wonValue: getPercentageChange(
                leadSummary.deals.wonValue,
                previousLeadSummary.deals.wonValue
            ),
        }
        : null;

    // --------------------------------------------------------
    // RETURN
    // --------------------------------------------------------

    return {
        range: {
            type: range,
            from: start,
            to: end,
        },

        previousRange: {
            from: previousRange.start,
            to: previousRange.end,
        },

        isAdmin,

        leads: {
            total: leadSummary.total,
            pipeline: leadSummary.pipeline,
            conversionRate: leadSummary.conversionRate,
            winRate: leadSummary.winRate,
            won: leadSummary.won,
            sources: leadSummary.sources,
        },

        deals: leadSummary.deals,

        tasks: taskSummary,

        calls: callSummary,

        perUser,

        teamTotals,

        comparison,
    };
};

// ============================================================
// MONTHLY COMPARISON SERVICE
// ============================================================

export const getMonthlyComparisonService = async ({
    user,
    month,
    previousMonth,
}) => {
    if (!user) {
        throw new Error('User not found.');
    }

    const isValidMonth = (value) => {
        if (!/^\d{4}-\d{2}$/.test(value || '')) return false;

        const [year, monthNumber] = value.split('-').map(Number);

        return (
            year >= 2000 &&
            monthNumber >= 1 &&
            monthNumber <= 12
        );
    };

    if (!isValidMonth(month) || !isValidMonth(previousMonth)) {
        throw new Error(
            'Invalid month. Both months must use YYYY-MM format.'
        );
    }

    const getMonthRange = (value) => {
        const [year, monthNumber] = value.split('-').map(Number);

        return {
            start: new Date(year, monthNumber - 1, 1),
            end: new Date(year, monthNumber, 1),
        };
    };

    const currentRange = getMonthRange(month);
    const previousRange = getMonthRange(previousMonth);

    const companyId = user.companyId;
    const userId = user._id;

    const isAdmin =
        user.roleId?.isSystemRole === true &&
        user.roleId?.name?.toLowerCase() === 'admin';

    // --------------------------------------------------------
    // DATA VISIBILITY
    // --------------------------------------------------------

    const leadFilter = isAdmin
        ? { companyId }
        : { companyId, assignedTo: userId };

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
        : { companyId, callerId: userId };

    // --------------------------------------------------------
    // DATE FILTERS
    // --------------------------------------------------------

    const currentLeadFilter = {
        ...leadFilter,
        createdAt: {
            $gte: currentRange.start,
            $lt: currentRange.end,
        },
    };

    const previousLeadFilter = {
        ...leadFilter,
        createdAt: {
            $gte: previousRange.start,
            $lt: previousRange.end,
        },
    };

    const currentTaskFilter = {
        ...taskFilter,
        createdAt: {
            $gte: currentRange.start,
            $lt: currentRange.end,
        },
    };

    const previousTaskFilter = {
        ...taskFilter,
        createdAt: {
            $gte: previousRange.start,
            $lt: previousRange.end,
        },
    };

    const currentCallFilter = {
        ...callFilter,
        calledAt: {
            $gte: currentRange.start,
            $lt: currentRange.end,
        },
    };

    const previousCallFilter = {
        ...callFilter,
        calledAt: {
            $gte: previousRange.start,
            $lt: previousRange.end,
        },
    };

    // --------------------------------------------------------
    // FETCH BOTH MONTHS
    // --------------------------------------------------------

    const [
        currentLeads,
        previousLeads,
        currentTasks,
        previousTasks,
        currentCalls,
        previousCalls,
    ] = await Promise.all([
        getLeadSummary(currentLeadFilter),
        getLeadSummary(previousLeadFilter),

        getTaskSummary(
            currentTaskFilter,
            currentRange.start,
            currentRange.end
        ),
        getTaskSummary(
            previousTaskFilter,
            previousRange.start,
            previousRange.end
        ),

        getCallSummary(currentCallFilter),
        getCallSummary(previousCallFilter),
    ]);

    // --------------------------------------------------------
    // FORMAT MONTH DATA
    // --------------------------------------------------------

    const makeSnapshot = (leads, tasks, calls) => ({
        leads: {
            total: leads.total,
            won: leads.won,
            lost: leads.pipeline.lost.count,
            conversionRate: leads.conversionRate,
            winRate: leads.winRate,
            pipeline: leads.pipeline,
            sources: leads.sources,
        },

        deals: {
            totalValue: leads.deals.totalValue,
            wonValue: leads.deals.wonValue,
            lostValue: leads.deals.lostValue,
            openPipelineValue: leads.deals.openPipelineValue,
        },

        calls: {
            total: calls.total,
            initiated: calls.initiated,
            completed: calls.completed,
            missed: calls.missed,
            busy: calls.busy,
            noAnswer: calls.no_answer,
            failed: calls.failed,
            connectionRate: calls.connectionRate,
            totalDuration: calls.totalDuration,
            averageDuration: Number(calls.averageDuration || 0),
            daily: calls.daily,
        },

        tasks: {
            total: tasks.total,
            completed: tasks.completed,
            pending: tasks.pending,
            cancelled: tasks.cancelled,
            overdue: tasks.overdue,
            completionRate: tasks.completionRate,
            completedOnTime: tasks.completedOnTime,
            completedLate: tasks.completedLate,
        },
    });

    const current = makeSnapshot(
        currentLeads,
        currentTasks,
        currentCalls
    );

    const previous = makeSnapshot(
        previousLeads,
        previousTasks,
        previousCalls
    );

    // --------------------------------------------------------
    // COMPARISON METRICS
    // --------------------------------------------------------

    const comparisons = {
        leads: getPercentageChange(
            current.leads.total,
            previous.leads.total
        ),

        wonLeads: getPercentageChange(
            current.leads.won,
            previous.leads.won
        ),

        conversionRate: getPercentageChange(
            current.leads.conversionRate,
            previous.leads.conversionRate
        ),

        totalDealValue: getPercentageChange(
            current.deals.totalValue,
            previous.deals.totalValue
        ),

        wonDealValue: getPercentageChange(
            current.deals.wonValue,
            previous.deals.wonValue
        ),

        lostDealValue: getPercentageChange(
            current.deals.lostValue,
            previous.deals.lostValue
        ),

        openPipelineValue: getPercentageChange(
            current.deals.openPipelineValue,
            previous.deals.openPipelineValue
        ),

        calls: getPercentageChange(
            current.calls.total,
            previous.calls.total
        ),

        completedCalls: getPercentageChange(
            current.calls.completed,
            previous.calls.completed
        ),

        connectionRate: getPercentageChange(
            current.calls.connectionRate,
            previous.calls.connectionRate
        ),

        averageCallDuration: getPercentageChange(
            current.calls.averageDuration,
            previous.calls.averageDuration
        ),

        tasks: getPercentageChange(
            current.tasks.total,
            previous.tasks.total
        ),

        completedTasks: getPercentageChange(
            current.tasks.completed,
            previous.tasks.completed
        ),

        overdueTasks: getPercentageChange(
            current.tasks.overdue,
            previous.tasks.overdue
        ),
    };

    return {
        month,
        previousMonth,
        isAdmin,

        currentMonth: {
            from: currentRange.start,
            to: currentRange.end,
            data: current,
        },

        previousMonthData: {
            from: previousRange.start,
            to: previousRange.end,
            data: previous,
        },

        comparisons,
    };
};

