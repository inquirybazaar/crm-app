
'use client';

import React from 'react';

import {
    Activity,
    ArrowRight,
    CalendarClock,
    CheckCircle2,
    CircleAlert,
    Clock3,
    Phone,
    Users,
    Video,
    TrendingUp,
    ListTodo,
    Target,
    Building2,
    PhoneCall,
    FileText,
} from 'lucide-react';

import Link from 'next/link';

// ============================================================
// CONSTANTS
// ============================================================

const PIPELINE_STAGES = [
    { key: 'new', label: 'New', color: 'bg-blue-500' },
    { key: 'contacted', label: 'Contacted', color: 'bg-cyan-500' },
    { key: 'qualified', label: 'Qualified', color: 'bg-violet-500' },
    { key: 'proposal_sent', label: 'Proposal Sent', color: 'bg-amber-500' },
    { key: 'negotiation', label: 'Negotiation', color: 'bg-orange-500' },
    { key: 'won', label: 'Won', color: 'bg-emerald-500' },
    { key: 'lost', label: 'Lost', color: 'bg-red-500' },
];

const ACTIVITY_ICONS = {
    task: ListTodo,
    call: PhoneCall,
    lead: Users,
};

// ============================================================
// FORMATTERS
// ============================================================

const numberFormat = (value = 0) =>
    new Intl.NumberFormat('en-IN').format(Number(value) || 0);

const currencyFormat = (value = 0) =>
    new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        notation: 'compact',
        maximumFractionDigits: 2,
    }).format(Number(value) || 0);

const shortDate = (value) => {
    if (!value) return '';

    return new Date(value).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
    });
};

const dateTime = (value) => {
    if (!value) return '';

    return new Date(value).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
    });
};

const titleCase = (value = '') =>
    String(value)
        .replaceAll('_', ' ')
        .replace(/\b\w/g, (char) => char.toUpperCase());

// ============================================================
// MAIN COMPONENT
// ============================================================

export default function DashboardAnalytics({
    analytics,
    loading = false,
}) {
    const tasks = analytics?.tasks || {};
    const leads = analytics?.leads || {};
    const calls = analytics?.calls || {};

    const todayFocus = analytics?.todayFocus || [];
    const dailyCalls = analytics?.dailyCalls || calls?.daily || [];
    const recentActivity = analytics?.recentActivity || [];
    const recentLeads = analytics?.recentLeads || [];
    const recentTasks = analytics?.recentTasks || [];
    const employeePerformance = analytics?.employeePerformance || [];

    const isAdmin = analytics?.isAdmin === true;

    const totalTasks = Number(tasks.total || 0);
    const completedTasks = Number(tasks.completed || 0);

    const taskCompletion = totalTasks > 0
        ? Math.round((completedTasks / totalTasks) * 100)
        : 0;

    const pipelineValues = leads.pipelineValues || analytics?.pipelineValues || {};

    const maxPipelineValue = Math.max(
        1,
        ...PIPELINE_STAGES.map(
            (stage) => Number(pipelineValues?.[stage.key]?.value || 0)
        )
    );

    const sourceEntries = Object.entries(leads.sources || {})
        .sort((a, b) => b[1] - a[1]);

    const totalSources = sourceEntries.reduce(
        (sum, [, value]) => sum + Number(value || 0),
        0
    );

    const maxSource = Math.max(
        1,
        ...sourceEntries.map(([, value]) => Number(value || 0))
    );

    const maxCalls = Math.max(
        1,
        ...dailyCalls.map((item) => Number(item.total || 0))
    );

    if (loading && !analytics) {
        return <AnalyticsSkeleton />;
    }

    return (
        <div className="space-y-5 mt-5">

            {/* ================================================== */}
            {/* TODAY'S FOCUS */}
            {/* ================================================== */}
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                <Panel
                    title="Today's Focus"
                    subtitle={`${todayFocus.length} tasks need your attention`}
                    icon={Target}
                    action={
                        <Link
                            href="/tasks"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-500 hover:text-blue-600"
                        >
                            All tasks <ArrowRight size={14} />
                        </Link>
                    }
                >
                    <div className="mb-4 grid grid-cols-3 gap-2 sm:gap-3">
                        <FocusCount
                            label="Overdue"
                            value={tasks.overdue || 0}
                            color="text-red-500"
                            bg="bg-red-500/10"
                        />

                        <FocusCount
                            label="Due Today"
                            value={tasks.dueToday || 0}
                            color="text-amber-500"
                            bg="bg-amber-500/10"
                        />

                        <FocusCount
                            label="Completed"
                            value={tasks.completed || 0}
                            color="text-emerald-500"
                            bg="bg-emerald-500/10"
                        />
                    </div>

                    {todayFocus.length === 0 ? (
                        <EmptyState
                            icon={CheckCircle2}
                            title="You're all caught up"
                            description="No overdue or due-today tasks right now."
                        />
                    ) : (
                        <div className="divide-y divide-app">
                            {todayFocus.slice(0, 5).map((task) => (
                                <div
                                    key={task._id}
                                    className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                                >
                                    <div className="flex min-w-0 items-start gap-3">
                                        <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${task.isOverdue
                                            ? 'bg-red-500/10 text-red-500'
                                            : 'bg-amber-500/10 text-amber-500'
                                            }`}>
                                            <ListTodo size={17} />
                                        </div>

                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-semibold text-app">
                                                {task.title}
                                            </p>

                                            <p className="mt-1 truncate text-xs text-muted">
                                                {task.lead?.name ||
                                                    task.lead?.companyName ||
                                                    'No linked lead'}
                                                {task.assignedTo?.name
                                                    ? ` · ${task.assignedTo.name}`
                                                    : ''}
                                            </p>

                                            <p className="mt-1 text-xs text-muted">
                                                Due: {dateTime(task.dueDate)}
                                            </p>
                                        </div>
                                    </div>

                                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${task.isOverdue
                                        ? 'bg-red-500/10 text-red-500'
                                        : 'bg-amber-500/10 text-amber-500'
                                        }`}>
                                        {task.isOverdue ? 'Overdue' : 'Due today'}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </Panel>

                {/* TASK OVERVIEW */}
                <Panel
                    title="Tasks This Week"
                    subtitle={`${numberFormat(totalTasks)} total tasks`}
                    icon={CalendarClock}
                    action={
                        <Link
                            href="/tasks"
                            className="text-xs font-semibold text-blue-500 hover:text-blue-600"
                        >
                            View tasks
                        </Link>
                    }
                >
                    <div className="flex flex-col items-center gap-5 sm:flex-row">
                        <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
                            <svg
                                viewBox="0 0 120 120"
                                className="h-full w-full -rotate-90"
                            >
                                <circle
                                    cx="60"
                                    cy="60"
                                    r="48"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="10"
                                    className="text-app"
                                />

                                <circle
                                    cx="60"
                                    cy="60"
                                    r="48"
                                    fill="none"
                                    stroke="#10b981"
                                    strokeWidth="10"
                                    strokeLinecap="round"
                                    strokeDasharray={`${taskCompletion * 3.016} 301.6`}
                                />
                            </svg>

                            <div className="absolute text-center">
                                <p className="text-3xl font-bold text-app">
                                    {taskCompletion}%
                                </p>
                                <p className="text-[10px] text-muted">
                                    Completed
                                </p>
                            </div>
                        </div>

                        <div className="grid w-full grid-cols-2 gap-4">
                            <TaskMetric
                                label="Completed"
                                value={tasks.completed || 0}
                                color="bg-emerald-500"
                            />

                            <TaskMetric
                                label="Pending"
                                value={tasks.pending || 0}
                                color="bg-blue-500"
                            />

                            <TaskMetric
                                label="Due Today"
                                value={tasks.dueToday || 0}
                                color="bg-amber-500"
                            />

                            <TaskMetric
                                label="Overdue"
                                value={tasks.overdue || 0}
                                color="bg-red-500"
                            />
                        </div>
                    </div>

                    <div className="mt-5 border-t border-app pt-4">
                        <div className="flex items-center justify-between text-xs text-muted">
                            <span>{completedTasks} of {totalTasks} tasks completed</span>
                            <span>{tasks.cancelled || 0} cancelled</span>
                        </div>

                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-app">
                            <div
                                className="h-full rounded-full bg-emerald-500"
                                style={{
                                    width: `${taskCompletion}%`,
                                }}
                            />
                        </div>
                    </div>
                </Panel>
            </div>

            {/* ================================================== */}
            {/* PIPELINE + TASK OVERVIEW */}
            {/* ================================================== */}

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                {/* PIPELINE */}
                <Panel
                    title="Lead Pipeline"
                    subtitle={`${numberFormat(leads.total || 0)} leads in your pipeline`}
                    icon={TrendingUp}
                    action={
                        <Link
                            href="/leads"
                            className="text-xs font-semibold text-blue-500 hover:text-blue-600"
                        >
                            View leads
                        </Link>
                    }
                >
                    <div className="space-y-4">
                        {PIPELINE_STAGES.map((stage) => {
                            const item = pipelineValues?.[stage.key] || {};

                            const count = Number(
                                item.count ?? leads.pipeline?.[stage.key] ?? 0
                            );

                            const value = Number(item.value || 0);

                            const width = Math.min(
                                100,
                                (value / maxPipelineValue) * 100
                            );

                            return (
                                <div key={stage.key}>
                                    <div className="mb-1.5 flex items-center justify-between gap-3">
                                        <div className="flex min-w-0 items-center gap-2">
                                            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${stage.color}`} />
                                            <span className="truncate text-sm font-medium text-app">
                                                {stage.label}
                                            </span>
                                            <span className="text-xs text-muted">
                                                {count}
                                            </span>
                                        </div>

                                        <span className="shrink-0 text-xs font-semibold text-app">
                                            {currencyFormat(value)}
                                        </span>
                                    </div>

                                    <div className="h-2 overflow-hidden rounded-full bg-app">
                                        <div
                                            className={`h-full rounded-full transition-all ${stage.color}`}
                                            style={{ width: `${width}%` }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-3 border-t border-app pt-4">
                        <SmallMetric
                            label="Open Pipeline"
                            value={currencyFormat(leads.dealValue?.openPipeline || 0)}
                        />

                        <SmallMetric
                            label="Conversion Rate"
                            value={`${leads.conversionRate || 0}%`}
                        />
                    </div>
                </Panel>

                {/* LEAD SOURCES */}
                <Panel
                    title="Lead Sources"
                    subtitle={`${numberFormat(totalSources)} leads by source`}
                    icon={Building2}
                >
                    {sourceEntries.length === 0 ? (
                        <EmptyState
                            icon={Users}
                            title="No lead sources found"
                            description="Lead source statistics will appear here."
                        />
                    ) : (
                        <div className="space-y-5">
                            {sourceEntries.slice(0, 7).map(([source, value], index) => {
                                const count = Number(value || 0);
                                const percentage = totalSources > 0
                                    ? Math.round((count / totalSources) * 100)
                                    : 0;

                                const colors = [
                                    'bg-blue-500',
                                    'bg-violet-500',
                                    'bg-emerald-500',
                                    'bg-amber-500',
                                    'bg-cyan-500',
                                    'bg-pink-500',
                                    'bg-orange-500',
                                ];

                                return (
                                    <div key={source}>
                                        <div className="mb-2 flex items-center justify-between gap-3">
                                            <span className="truncate text-sm font-medium text-app">
                                                {titleCase(source)}
                                            </span>

                                            <span className="shrink-0 text-xs text-muted">
                                                {count} · {percentage}%
                                            </span>
                                        </div>

                                        <div className="h-2.5 overflow-hidden rounded-full bg-app">
                                            <div
                                                className={`h-full rounded-full ${colors[index % colors.length]}`}
                                                style={{
                                                    width: `${(count / maxSource) * 100}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </Panel>
            </div>

            {/* ================================================== */}
            {/* CALL ACTIVITY + LEAD SOURCES */}
            {/* ================================================== */}

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                {/* CALL GRAPH */}
                <Panel
                    title="Call Activity"
                    subtitle={`${numberFormat(calls.total || 0)} calls in selected date range`}
                    icon={Phone}
                >
                    <div className="mb-5 grid grid-cols-3 gap-3">
                        <SmallMetric
                            label="Today"
                            value={numberFormat(calls.today || 0)}
                        />

                        <SmallMetric
                            label="This Week"
                            value={numberFormat(calls.week || 0)}
                        />

                        <SmallMetric
                            label="Connected"
                            value={`${calls.connectionRate || 0}%`}
                        />
                    </div>

                    {dailyCalls.length === 0 ? (
                        <EmptyState
                            icon={Phone}
                            title="No call activity"
                            description="Call activity will appear here when calls are recorded."
                        />
                    ) : (
                        <>
                            <div className="flex h-44 items-end gap-2 border-b border-app pb-2 sm:gap-3">
                                {dailyCalls.map((item) => {
                                    const height = Math.max(
                                        4,
                                        (Number(item.total || 0) / maxCalls) * 100
                                    );

                                    const connectedHeight =
                                        item.total > 0
                                            ? (Number(item.connected || 0) /
                                                Number(item.total)) * height
                                            : 0;

                                    return (
                                        <div
                                            key={item.date}
                                            className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                                        >
                                            <span className="text-[10px] font-semibold text-app">
                                                {item.total}
                                            </span>

                                            <div
                                                className="relative flex w-full max-w-10 flex-col justify-end overflow-hidden rounded-t-md bg-blue-500/15"
                                                style={{
                                                    height: `${height}%`,
                                                }}
                                                title={`${item.total} calls, ${item.connected} connected`}
                                            >
                                                <div
                                                    className="w-full rounded-t-sm bg-blue-500"
                                                    style={{
                                                        height: `${item.total > 0
                                                            ? (connectedHeight / height) * 100
                                                            : 0}%`,
                                                    }}
                                                />
                                            </div>

                                            <span className="whitespace-nowrap text-[10px] text-muted">
                                                {shortDate(item.date)}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="mt-4 flex flex-wrap items-center gap-4">
                                <Legend color="bg-blue-500" label="Connected" />
                                <Legend color="bg-blue-500/15" label="Not connected" />
                            </div>
                        </>
                    )}

                    <div className="mt-5 grid grid-cols-2 gap-3 border-t border-app pt-4">
                        <SmallMetric
                            label="Connected"
                            value={numberFormat(calls.byStatus?.completed || 0)}
                        />
                        <SmallMetric
                            label="Not Connected"
                            value={numberFormat(
                                (calls.total || 0) -
                                (calls.byStatus?.completed || 0)
                            )}
                        />
                    </div>
                </Panel>

                {/* ================================================== */}
                {/* RECENT ACTIVITY */}
                {/* ================================================== */}
                <Panel
                    title="Recent Activity"
                    subtitle="Latest updates across your CRM"
                    icon={Activity}
                >
                    {recentActivity.length === 0 ? (
                        <EmptyState
                            icon={Activity}
                            title="No recent activity"
                            description="Your recent CRM activity will appear here."
                        />
                    ) : (
                        <div className="space-y-4">
                            {recentActivity.slice(0, 8).map((activity) => {
                                const Icon =
                                    ACTIVITY_ICONS[activity.type] || Activity;

                                return (
                                    <div
                                        key={activity.id}
                                        className="flex items-start gap-3"
                                    >
                                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-500">
                                            <Icon size={17} />
                                        </div>

                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm font-semibold text-app">
                                                {activity.action}
                                            </p>

                                            <p className="mt-0.5 truncate text-xs text-muted">
                                                {activity.title}
                                            </p>
                                        </div>

                                        <span className="shrink-0 text-[10px] text-muted">
                                            {dateTime(activity.date)}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </Panel>
            </div>

            {/* ================================================== */}
            {/* TEAM PERFORMANCE */}
            {/* ================================================== */}

            {isAdmin && (
                <Panel
                    title="Team Performance"
                    subtitle={`${employeePerformance.length} team members`}
                    icon={Users}
                    action={
                        <Link
                            href="/team"
                            className="text-xs font-semibold text-blue-500 hover:text-blue-600"
                        >
                            View team
                        </Link>
                    }
                >
                    {employeePerformance.length === 0 ? (
                        <EmptyState
                            icon={Users}
                            title="No team performance data"
                            description="Employee performance will appear here."
                        />
                    ) : (
                        <>
                            {/* MOBILE CARDS */}

                            <div className="space-y-3 md:hidden">
                                {employeePerformance.map((employee) => (
                                    <div
                                        key={employee._id}
                                        className="rounded-xl border border-app p-4"
                                    >
                                        <div className="flex items-center justify-between gap-3">
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-semibold text-app">
                                                    {employee.name}
                                                </p>
                                                <p className="mt-1 truncate text-xs text-muted">
                                                    {employee.email}
                                                </p>
                                            </div>

                                            <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${employee.status === 'active'
                                                ? 'bg-emerald-500/10 text-emerald-500'
                                                : 'bg-slate-500/10 text-muted'
                                                }`}>
                                                {titleCase(employee.status)}
                                            </span>
                                        </div>

                                        <div className="mt-4 grid grid-cols-2 gap-3">
                                            <SmallMetric
                                                label="Leads"
                                                value={employee.totalLeads || 0}
                                            />
                                            <SmallMetric
                                                label="Win Rate"
                                                value={`${employee.winRate || 0}%`}
                                            />
                                            <SmallMetric
                                                label="Won Value"
                                                value={currencyFormat(employee.wonDealValue || 0)}
                                            />
                                            <SmallMetric
                                                label="Calls"
                                                value={employee.totalCalls || 0}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* DESKTOP TABLE */}

                            <div className="hidden overflow-x-auto md:block">
                                <table className="w-full min-w-[750px] text-left">
                                    <thead>
                                        <tr className="border-b border-app text-xs text-muted">
                                            <th className="px-3 py-3 font-medium">Employee</th>
                                            <th className="px-3 py-3 font-medium">Leads</th>
                                            <th className="px-3 py-3 font-medium">Won / Lost</th>
                                            <th className="px-3 py-3 font-medium">Win Rate</th>
                                            <th className="px-3 py-3 font-medium">Won Value</th>
                                            <th className="px-3 py-3 font-medium">Calls</th>
                                            <th className="px-3 py-3 font-medium">Tasks Done</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {employeePerformance.map((employee) => (
                                            <tr
                                                key={employee._id}
                                                className="border-b border-app last:border-0"
                                            >
                                                <td className="px-3 py-4">
                                                    <p className="text-sm font-semibold text-app">
                                                        {employee.name}
                                                    </p>
                                                    <p className="mt-1 text-xs text-muted">
                                                        {employee.email}
                                                    </p>
                                                </td>

                                                <td className="px-3 py-4 text-sm text-app">
                                                    {numberFormat(employee.totalLeads || 0)}
                                                </td>

                                                <td className="px-3 py-4 text-sm text-app">
                                                    {employee.wonLeads || 0} / {employee.lostLeads || 0}
                                                </td>

                                                <td className="px-3 py-4">
                                                    <span className="text-sm font-semibold text-emerald-500">
                                                        {employee.winRate || 0}%
                                                    </span>
                                                </td>

                                                <td className="px-3 py-4 text-sm font-semibold text-app">
                                                    {currencyFormat(employee.wonDealValue || 0)}
                                                </td>

                                                <td className="px-3 py-4 text-sm text-app">
                                                    {numberFormat(employee.totalCalls || 0)}
                                                </td>

                                                <td className="px-3 py-4 text-sm text-app">
                                                    {numberFormat(employee.completedTasks || 0)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}
                </Panel>
            )}



            {/* ================================================== */}
            {/* RECENT LEADS + TASKS */}
            {/* ================================================== */}

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">

                <Panel
                    title="Recent Leads"
                    subtitle="Recently updated leads"
                    icon={Users}
                    action={
                        <Link
                            href="/leads"
                            className="text-xs font-semibold text-blue-500 hover:text-blue-600"
                        >
                            View all
                        </Link>
                    }
                >
                    {recentLeads.length === 0 ? (
                        <EmptyState
                            icon={Users}
                            title="No recent leads"
                            description="Your latest leads will appear here."
                        />
                    ) : (
                        <div className="divide-y divide-app">
                            {recentLeads.map((lead) => (
                                <div
                                    key={lead._id}
                                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold text-app">
                                            {lead.name}
                                        </p>
                                        <p className="mt-1 truncate text-xs text-muted">
                                            {lead.companyName || lead.phone || 'No company'}
                                        </p>
                                        <p className="mt-1 text-[10px] text-muted">
                                            {lead.source || 'Unknown source'}
                                        </p>
                                    </div>

                                    <div className="shrink-0 text-right">
                                        <span className="rounded-full bg-blue-500/10 px-2.5 py-1 text-[10px] font-semibold text-blue-500">
                                            {titleCase(lead.stage)}
                                        </span>
                                        <p className="mt-2 text-xs font-semibold text-app">
                                            {currencyFormat(lead.dealValue || 0)}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </Panel>

                <Panel
                    title="Recent Tasks"
                    subtitle="Latest task updates"
                    icon={ListTodo}
                    action={
                        <Link
                            href="/tasks"
                            className="text-xs font-semibold text-blue-500 hover:text-blue-600"
                        >
                            View all
                        </Link>
                    }
                >
                    {recentTasks.length === 0 ? (
                        <EmptyState
                            icon={ListTodo}
                            title="No recent tasks"
                            description="Your latest tasks will appear here."
                        />
                    ) : (
                        <div className="divide-y divide-app">
                            {recentTasks.map((task) => (
                                <div
                                    key={task._id}
                                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold text-app">
                                            {task.title}
                                        </p>
                                        <p className="mt-1 truncate text-xs text-muted">
                                            {task.leadId?.name || 'No linked lead'}
                                        </p>
                                        <p className="mt-1 text-[10px] text-muted">
                                            Due: {shortDate(task.dueDate)}
                                        </p>
                                    </div>

                                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${task.status === 'completed'
                                        ? 'bg-emerald-500/10 text-emerald-500'
                                        : task.status === 'cancelled'
                                            ? 'bg-slate-500/10 text-muted'
                                            : 'bg-amber-500/10 text-amber-500'
                                        }`}>
                                        {titleCase(task.status)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </Panel>
            </div>
        </div>
    );
}

// ============================================================
// PANEL
// ============================================================

function Panel({
    title,
    subtitle,
    icon: Icon,
    action,
    children,
}) {
    return (
        <section className="min-w-0 rounded-2xl border border-app bg-surface p-4 shadow-sm sm:p-5">
            <div className="mb-5 flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                    {Icon && (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-app text-muted">
                            <Icon size={19} />
                        </div>
                    )}

                    <div className="min-w-0">
                        <h3 className="text-base font-bold text-app">
                            {title}
                        </h3>

                        {subtitle && (
                            <p className="mt-1 text-xs text-muted">
                                {subtitle}
                            </p>
                        )}
                    </div>
                </div>

                {action && (
                    <div className="shrink-0">
                        {action}
                    </div>
                )}
            </div>

            {children}
        </section>
    );
}

// ============================================================
// FOCUS COUNT
// ============================================================

function FocusCount({ label, value, color, bg }) {
    return (
        <div className={`rounded-xl p-3 ${bg}`}>
            <p className={`text-xl font-bold ${color}`}>
                {numberFormat(value)}
            </p>
            <p className="mt-1 text-[11px] font-medium text-muted">
                {label}
            </p>
        </div>
    );
}

// ============================================================
// SMALL METRIC
// ============================================================

function SmallMetric({ label, value }) {
    return (
        <div className="min-w-0">
            <p className="truncate text-xs text-muted">
                {label}
            </p>
            <p className="mt-1 break-words text-base font-bold text-app">
                {value}
            </p>
        </div>
    );
}

// ============================================================
// TASK METRIC
// ============================================================

function TaskMetric({ label, value, color }) {
    return (
        <div className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${color}`} />

            <div className="min-w-0">
                <p className="text-base font-bold text-app">
                    {numberFormat(value)}
                </p>
                <p className="truncate text-xs text-muted">
                    {label}
                </p>
            </div>
        </div>
    );
}

// ============================================================
// LEGEND
// ============================================================

function Legend({ color, label }) {
    return (
        <div className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-sm ${color}`} />
            <span className="text-xs text-muted">
                {label}
            </span>
        </div>
    );
}

// ============================================================
// EMPTY STATE
// ============================================================

function EmptyState({
    icon: Icon,
    title,
    description,
}) {
    return (
        <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-app text-muted">
                <Icon size={21} />
            </div>

            <p className="text-sm font-semibold text-app">
                {title}
            </p>

            <p className="mt-1 max-w-xs text-xs text-muted">
                {description}
            </p>
        </div>
    );
}

// ============================================================
// SKELETON
// ============================================================

function AnalyticsSkeleton() {
    return (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            {Array.from({ length: 6 }).map((_, index) => (
                <div
                    key={index}
                    className="animate-pulse rounded-2xl border border-app bg-surface p-5"
                >
                    <div className="h-5 w-36 rounded bg-app" />
                    <div className="mt-3 h-3 w-52 rounded bg-app" />

                    <div className="mt-7 space-y-4">
                        <div className="h-3 w-full rounded bg-app" />
                        <div className="h-3 w-4/5 rounded bg-app" />
                        <div className="h-3 w-3/5 rounded bg-app" />
                        <div className="h-3 w-full rounded bg-app" />
                    </div>
                </div>
            ))}
        </div>
    );
}
