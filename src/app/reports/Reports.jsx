
'use client';

import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import {
    BarChart3,
    CalendarDays,
    CheckCircle2,
    Download,
    IndianRupee,
    ListTodo,
    Phone,
    RefreshCw,
    Target,
    TrendingUp,
    Users,
    XCircle,
    Clock3,
    LayoutDashboard,
} from 'lucide-react';
import Link from 'next/link';

const RANGES = [
    { label: 'Today', value: 'today' },
    { label: 'Last 3 Days', value: 'last_3_days' },
    { label: 'This Month', value: 'this_month' },
    { label: 'Last Month', value: 'last_month' },
    { label: 'Last 3 Months', value: 'last_3_months' },
    { label: 'Custom Range', value: 'custom' },
];

const TABS = [
    { label: 'Overview', icon: LayoutDashboard },
    { label: 'Deals & Pipeline', icon: TrendingUp },
    { label: 'Calls', icon: Phone },
    { label: 'Tasks', icon: ListTodo },
    { label: 'Team', icon: Users },
];

const STAGES = [
    { key: 'new', label: 'New', color: 'bg-sky-500' },
    { key: 'contacted', label: 'Contacted', color: 'bg-cyan-500' },
    { key: 'qualified', label: 'Qualified', color: 'bg-violet-500' },
    { key: 'proposal_sent', label: 'Proposal Sent', color: 'bg-amber-500' },
    { key: 'negotiation', label: 'Negotiation', color: 'bg-orange-500' },
    { key: 'won', label: 'Won', color: 'bg-emerald-500' },
    { key: 'lost', label: 'Lost', color: 'bg-rose-500' },
];

const CALL_STATUSES = [
    { key: 'completed', label: 'Completed', color: 'bg-emerald-500' },
    { key: 'initiated', label: 'Initiated', color: 'bg-sky-500' },
    { key: 'missed', label: 'Missed', color: 'bg-rose-500' },
    { key: 'no_answer', label: 'No Answer', color: 'bg-amber-500' },
    { key: 'busy', label: 'Busy', color: 'bg-orange-500' },
    { key: 'failed', label: 'Failed', color: 'bg-slate-500' },
];

const number = (value) => Number(value || 0);

const money = (value) =>
    new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0,
    }).format(number(value));

const compactMoney = (value) =>
    new Intl.NumberFormat('en-IN', {
        notation: 'compact',
        maximumFractionDigits: 1,
    }).format(number(value));

const percentage = (value) =>
    `${Math.min(100, Math.max(0, number(value))).toFixed(1)}%`;

const duration = (seconds) => {
    const total = number(seconds);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const remainingSeconds = total % 60;

    if (hours) return `${hours}h ${minutes}m`;
    if (minutes) return `${minutes}m ${remainingSeconds}s`;
    return `${remainingSeconds}s`;
};

const dateLabel = (value) => {
    if (!value) return '-';

    return new Date(value).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
};

const titleCase = (value = '') =>
    value
        .replaceAll('_', ' ')
        .replace(/\b\w/g, (char) => char.toUpperCase());

function Panel({ title, subtitle, icon: Icon, children, action }) {
    return (
        <section className="bg-card border border-app rounded-2xl shadow-sm overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-app">
                <div className="flex items-center gap-3 min-w-0">
                    {Icon && (
                        <div className="w-10 h-10 rounded-xl bg-surface border border-app flex items-center justify-center shrink-0">
                            <Icon size={19} className="text-app" />
                        </div>
                    )}

                    <div className="min-w-0">
                        <h3 className="font-semibold text-app">{title}</h3>
                        {subtitle && (
                            <p className="text-xs text-muted mt-1">{subtitle}</p>
                        )}
                    </div>
                </div>

                {action}
            </div>

            <div className="p-5">{children}</div>
        </section>
    );
}

function Metric({
    title,
    value,
    subtitle,
    icon: Icon,
    color = 'blue',
}) {
    const colors = {
        blue: 'bg-blue-500/10 text-blue-500',
        green: 'bg-emerald-500/10 text-emerald-500',
        orange: 'bg-orange-500/10 text-orange-500',
        purple: 'bg-violet-500/10 text-violet-500',
        red: 'bg-rose-500/10 text-rose-500',
        cyan: 'bg-cyan-500/10 text-cyan-500',
    };

    return (
        <div className="bg-card border border-app rounded-2xl p-5 shadow-sm min-w-0">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-sm text-muted font-medium">{title}</p>
                    <h3 className="text-2xl font-bold text-app mt-3 break-words">
                        {value}
                    </h3>
                    {subtitle && (
                        <p className="text-xs text-muted mt-2">{subtitle}</p>
                    )}
                </div>

                {Icon && (
                    <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${colors[color]}`}
                    >
                        <Icon size={21} />
                    </div>
                )}
            </div>
        </div>
    );
}

function ProgressBar({ value, color = 'bg-blue-500' }) {
    return (
        <div className="w-full h-2 rounded-full bg-surface overflow-hidden">
            <div
                className={`h-full rounded-full transition-all duration-500 ${color}`}
                style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
            />
        </div>
    );
}

function StageBars({ pipeline = {} }) {
    const maxValue = Math.max(
        1,
        ...STAGES.map((stage) => number(pipeline?.[stage.key]?.count))
    );

    return (
        <div className="space-y-5">
            {STAGES.map((stage) => {
                const item = pipeline?.[stage.key] || {};
                const count = number(item.count);
                const value = number(item.value);
                const width = (count / maxValue) * 100;

                return (
                    <div key={stage.key}>
                        <div className="flex flex-wrap justify-between gap-2 mb-2">
                            <span className="text-sm font-medium text-app">
                                {stage.label}
                            </span>

                            <div className="text-right">
                                <span className="text-sm font-semibold text-app">
                                    {count}
                                </span>
                                <span className="text-xs text-muted ml-2">
                                    {money(value)}
                                </span>
                            </div>
                        </div>

                        <div className="h-3 rounded-full bg-surface overflow-hidden">
                            <div
                                className={`h-full rounded-full ${stage.color} transition-all duration-500`}
                                style={{ width: `${width}%` }}
                            />
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

function CallsStatusChart({ calls = {} }) {
    const maxCount = Math.max(
        1,
        ...CALL_STATUSES.map((item) => number(calls[item.key]))
    );

    return (
        <div className="space-y-5">
            {CALL_STATUSES.map((item) => {
                const count = number(calls[item.key]);

                return (
                    <div key={item.key}>
                        <div className="flex justify-between items-center gap-3 mb-2">
                            <span className="text-sm text-app font-medium">
                                {item.label}
                            </span>
                            <span className="text-sm font-semibold text-app">
                                {count}
                            </span>
                        </div>

                        <div className="h-3 rounded-full bg-surface overflow-hidden">
                            <div
                                className={`h-full rounded-full ${item.color} transition-all duration-500`}
                                style={{
                                    width: `${(count / maxCount) * 100}%`,
                                }}
                            />
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

function TaskSummary({ tasks = {} }) {
    const total = number(tasks.total);
    const completed = number(tasks.completed);
    const pending = number(tasks.pending);
    const cancelled = number(tasks.cancelled);
    const overdue = number(tasks.overdue);

    const completionRate = total
        ? (completed / total) * 100
        : 0;

    const segments = [
        { label: 'Completed', value: completed, color: 'bg-emerald-500' },
        { label: 'Pending', value: pending, color: 'bg-amber-500' },
        { label: 'Cancelled', value: cancelled, color: 'bg-slate-500' },
    ];

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-surface border border-app rounded-xl p-4">
                    <p className="text-sm text-muted">Completion Rate</p>
                    <p className="text-3xl font-bold text-app mt-2">
                        {percentage(completionRate)}
                    </p>
                    <div className="mt-4">
                        <ProgressBar
                            value={completionRate}
                            color="bg-emerald-500"
                        />
                    </div>
                </div>

                <div className="bg-surface border border-app rounded-xl p-4">
                    <p className="text-sm text-muted">Overdue Tasks</p>
                    <p className="text-3xl font-bold text-rose-500 mt-2">
                        {overdue}
                    </p>
                    <p className="text-xs text-muted mt-2">
                        Tasks past their due date
                    </p>
                </div>
            </div>

            <div>
                <div className="flex justify-between items-center mb-3">
                    <h4 className="text-sm font-semibold text-app">
                        Task Distribution
                    </h4>
                    <span className="text-xs text-muted">
                        {total} total tasks
                    </span>
                </div>

                <div className="flex h-4 rounded-full overflow-hidden bg-surface">
                    {segments.map((segment) => (
                        <div
                            key={segment.label}
                            className={segment.color}
                            style={{
                                width: total
                                    ? `${(segment.value / total) * 100}%`
                                    : '0%',
                            }}
                            title={`${segment.label}: ${segment.value}`}
                        />
                    ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
                    {segments.map((segment) => (
                        <div
                            key={segment.label}
                            className="flex items-center gap-2"
                        >
                            <span
                                className={`w-2.5 h-2.5 rounded-full ${segment.color}`}
                            />
                            <span className="text-xs text-muted">
                                {segment.label}
                            </span>
                            <span className="text-sm font-semibold text-app ml-auto">
                                {segment.value}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="border border-app rounded-xl p-4">
                    <p className="text-xs text-muted">Completed On Time</p>
                    <p className="text-xl font-bold text-emerald-500 mt-1">
                        {number(tasks.completedOnTime)}
                    </p>
                </div>

                <div className="border border-app rounded-xl p-4">
                    <p className="text-xs text-muted">Completed Late</p>
                    <p className="text-xl font-bold text-orange-500 mt-1">
                        {number(tasks.completedLate)}
                    </p>
                </div>
            </div>
        </div>
    );
}

function TeamTable({ users = [] }) {
    if (!users.length) {
        return (
            <div className="text-center py-12">
                <Users size={35} className="mx-auto text-muted mb-3" />
                <p className="font-medium text-app">No team data available</p>
                <p className="text-sm text-muted mt-1">
                    Team performance will appear here.
                </p>
            </div>
        );
    }

    return (
        <>
            <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-sm">
                    <thead>
                        <tr className="border-b border-app text-left">
                            {[
                                'Team Member',
                                'Leads',
                                'Won',
                                'Conversion',
                                'Pipeline',
                                'Tasks',
                                'Calls',
                            ].map((heading) => (
                                <th
                                    key={heading}
                                    className="px-4 py-3 text-xs font-semibold text-muted whitespace-nowrap"
                                >
                                    {heading}
                                </th>
                            ))}
                        </tr>
                    </thead>

                    <tbody>
                        {users.map((user, index) => (
                            <tr
                                key={user.userId || index}
                                className="border-b border-app last:border-0 hover-app transition-colors"
                            >
                                <td className="px-4 py-4">
                                    <p className="font-semibold text-app">
                                        {user.name || 'Unknown User'}
                                    </p>
                                    <p className="text-xs text-muted mt-1">
                                        {user.email || '-'}
                                    </p>
                                </td>

                                <td className="px-4 py-4 text-app">
                                    {number(user.leads)}
                                </td>

                                <td className="px-4 py-4 text-emerald-500 font-semibold">
                                    {number(user.won)}
                                </td>

                                <td className="px-4 py-4 text-app">
                                    {percentage(user.conversionRate)}
                                </td>

                                <td className="px-4 py-4 text-app font-medium">
                                    {money(user.pipelineValue)}
                                </td>

                                <td className="px-4 py-4 text-app">
                                    {number(user.tasksCompleted)} /{' '}
                                    {number(user.tasks)}
                                </td>

                                <td className="px-4 py-4 text-app">
                                    {number(user.calls)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="lg:hidden space-y-3">
                {users.map((user, index) => (
                    <div
                        key={user.userId || index}
                        className="bg-surface border border-app rounded-xl p-4"
                    >
                        <div className="mb-4">
                            <p className="font-semibold text-app">
                                {user.name || 'Unknown User'}
                            </p>
                            <p className="text-xs text-muted mt-1">
                                {user.email || '-'}
                            </p>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                            {[
                                ['Leads', number(user.leads)],
                                ['Won', number(user.won)],
                                ['Conversion', percentage(user.conversionRate)],
                                ['Pipeline', money(user.pipelineValue)],
                                [
                                    'Tasks',
                                    `${number(user.tasksCompleted)} / ${number(user.tasks)}`,
                                ],
                                ['Calls', number(user.calls)],
                            ].map(([label, value]) => (
                                <div key={label}>
                                    <p className="text-xs text-muted">{label}</p>
                                    <p className="text-sm font-semibold text-app mt-1 break-words">
                                        {value}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </>
    );
}

function LoadingSkeleton() {
    return (
        <div className="space-y-6 animate-pulse">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((item) => (
                    <div
                        key={item}
                        className="h-32 rounded-2xl bg-surface border border-app"
                    />
                ))}
            </div>

            <div className="h-72 rounded-2xl bg-surface border border-app" />
        </div>
    );
}

export default function Reports() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [range, setRange] = useState('this_month');
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [activeTab, setActiveTab] = useState('Overview');
    const [refreshKey, setRefreshKey] = useState(0);

    const isCustom = range === 'custom';

    const fetchReports = async () => {
        if (isCustom && (!from || !to)) {
            setData(null);
            setLoading(false);
            return;
        }

        setLoading(true);

        try {
            const response = await axios.get('/api/user/reports', {
                params: {
                    range,
                    ...(isCustom ? { from, to } : {}),
                },
                withCredentials: true,
            });

            if (response.data?.success) {
                setData(response.data.data);
            } else {
                toast.error(
                    response.data?.message || 'Failed to load reports.'
                );
                setData(null);
            }
        } catch (error) {
            console.error('REPORTS FETCH ERROR:', error);
            toast.error(
                error.response?.data?.message || 'Failed to load reports.'
            );
            setData(null);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchReports();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [range, from, to, refreshKey]);

    const leads = data?.leads || {};
    const deals = data?.deals || {};
    const calls = data?.calls || {};
    const tasks = data?.tasks || {};
    const pipeline = leads.pipeline || {};
    const team = data?.perUser || [];

    const taskCompletionRate = useMemo(() => {
        return number(tasks.total)
            ? (number(tasks.completed) / number(tasks.total)) * 100
            : 0;
    }, [tasks.total, tasks.completed]);

    const winRate = useMemo(() => {
        return number(leads.total)
            ? (number(leads.won) / number(leads.total)) * 100
            : 0;
    }, [leads.total, leads.won]);

    const rangeText = useMemo(() => {
        if (!data?.range?.from || !data?.range?.to) return '';

        let endDate = new Date(data.range.to);

        // Preset ranges use an exclusive end date.
        if (data.range.type !== 'custom') {
            endDate.setDate(endDate.getDate() - 1);
        }

        return `${dateLabel(data.range.from)} - ${dateLabel(endDate)}`;
    }, [data?.range]);

    const handlePrint = () => {
        window.print();
    };

    return (
        <div className="min-h-screen bg-app text-app p-4 sm:p-6 space-y-6">
            {/* Header */}
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2">
                        <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
                            <BarChart3 size={21} className="text-blue-500" />
                        </div>

                        <h1 className="text-2xl font-bold text-app">
                            Reports & Analytics
                        </h1>
                    </div>

                    <p className="text-sm text-muted mt-2">
                        Track leads, deals, calls, tasks and team performance.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Link
                        href="/reports/comparison"
                        className="btn-primary flex items-center gap-2 rounded-xl px-4 py-2 text-sm"
                    >
                        <BarChart3 size={17} />
                        Monthly Comparison
                    </Link>
                    <button
                        type="button"
                        onClick={() => setRefreshKey((value) => value + 1)}
                        disabled={loading}
                        className="h-10 px-4 rounded-xl border border-app bg-card hover-app text-app text-sm font-medium flex items-center gap-2 disabled:opacity-50 transition-colors"
                    >
                        <RefreshCw
                            size={16}
                            className={loading ? 'animate-spin' : ''}
                        />
                        Refresh
                    </button>

                    <button
                        type="button"
                        onClick={handlePrint}
                        className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium flex items-center gap-2 transition-colors"
                    >
                        <Download size={16} />
                        Export / Print
                    </button>
                </div>
            </div>

            {/* Filters */}
            <div className="bg-card border border-app rounded-2xl p-4 shadow-sm">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                    <div className="w-full lg:w-auto">
                        <label className="text-xs font-semibold text-muted mb-2 block">
                            REPORT PERIOD
                        </label>

                        <div className="flex flex-wrap gap-2">
                            {RANGES.map((item) => (
                                <button
                                    key={item.value}
                                    type="button"
                                    onClick={() => setRange(item.value)}
                                    className={`px-4 py-2 rounded-xl text-sm font-medium border transition-colors ${range === item.value
                                        ? 'bg-blue-600 border-blue-600 text-white'
                                        : 'bg-surface border-app text-app hover-app'
                                        }`}
                                >
                                    {item.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {isCustom && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full lg:w-auto">
                            <div>
                                <label className="text-xs text-muted mb-1.5 block">
                                    From Date
                                </label>
                                <input
                                    type="date"
                                    value={from}
                                    max={to || undefined}
                                    onChange={(event) =>
                                        setFrom(event.target.value)
                                    }
                                    className="w-full h-10 rounded-xl border border-app bg-surface text-app px-3 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>

                            <div>
                                <label className="text-xs text-muted mb-1.5 block">
                                    To Date
                                </label>
                                <input
                                    type="date"
                                    value={to}
                                    min={from || undefined}
                                    onChange={(event) =>
                                        setTo(event.target.value)
                                    }
                                    className="w-full h-10 rounded-xl border border-app bg-surface text-app px-3 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                        </div>
                    )}
                </div>

                {rangeText && (
                    <div className="flex items-center gap-2 mt-4 pt-3 border-t border-app text-xs text-muted">
                        <CalendarDays size={14} />
                        <span>Showing data for {rangeText}</span>
                    </div>
                )}
            </div>

            {/* Tabs */}
            <div className="border-b border-app overflow-x-auto">
                <div className="flex items-center gap-2 min-w-max">
                    {TABS.map((tab) => {
                        const Icon = tab.icon;
                        const active = activeTab === tab.label;

                        return (
                            <button
                                key={tab.label}
                                type="button"
                                onClick={() => setActiveTab(tab.label)}
                                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${active
                                    ? 'border-blue-500 text-blue-500'
                                    : 'border-transparent text-muted hover:text-app'
                                    }`}
                            >
                                <Icon size={17} />
                                {tab.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Report Content */}
            {loading ? (
                <LoadingSkeleton />
            ) : !data ? (
                <div className="bg-card border border-app rounded-2xl p-10 text-center">
                    <BarChart3
                        size={38}
                        className="mx-auto text-muted mb-3"
                    />
                    <h3 className="font-semibold text-app">
                        No report data available
                    </h3>
                    <p className="text-sm text-muted mt-1">
                        Select a valid date range or refresh the report.
                    </p>
                </div>
            ) : (
                <>
                    {/* OVERVIEW */}
                    {activeTab === 'Overview' && (
                        <div className="space-y-6">
                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                                <Metric
                                    title="Total Leads"
                                    value={number(leads.total).toLocaleString('en-IN')}
                                    subtitle={`${number(leads.won)} won leads`}
                                    icon={Target}
                                    color="blue"
                                />

                                <Metric
                                    title="Total Deal Value"
                                    value={money(deals.totalValue)}
                                    subtitle="Value of all deals"
                                    icon={IndianRupee}
                                    color="green"
                                />

                                <Metric
                                    title="Total Calls"
                                    value={number(calls.total).toLocaleString('en-IN')}
                                    subtitle={`${number(calls.completed)} completed`}
                                    icon={Phone}
                                    color="purple"
                                />

                                <Metric
                                    title="Task Completion"
                                    value={percentage(taskCompletionRate)}
                                    subtitle={`${number(tasks.completed)} of ${number(tasks.total)} completed`}
                                    icon={CheckCircle2}
                                    color="orange"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                                <Metric
                                    title="Won Deals"
                                    value={money(deals.wonValue)}
                                    icon={CheckCircle2}
                                    color="green"
                                />

                                <Metric
                                    title="Open Pipeline"
                                    value={money(deals.openPipelineValue)}
                                    icon={TrendingUp}
                                    color="cyan"
                                />

                                <Metric
                                    title="Lead Conversion"
                                    value={percentage(leads.conversionRate)}
                                    subtitle={`${number(leads.won)} won`}
                                    icon={Target}
                                    color="purple"
                                />

                                <Metric
                                    title="Overdue Tasks"
                                    value={number(tasks.overdue)}
                                    icon={Clock3}
                                    color="red"
                                />
                            </div>

                            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                                <Panel
                                    title="Lead Pipeline"
                                    subtitle="Lead distribution across stages"
                                    icon={TrendingUp}
                                >
                                    <StageBars pipeline={pipeline} />
                                </Panel>

                                <Panel
                                    title="Call Activity"
                                    subtitle="Distribution of call statuses"
                                    icon={Phone}
                                >
                                    <CallsStatusChart calls={calls} />
                                </Panel>
                            </div>
                        </div>
                    )}

                    {/* DEALS & PIPELINE */}
                    {activeTab === 'Deals & Pipeline' && (
                        <div className="space-y-6">
                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                                <Metric
                                    title="Total Deal Value"
                                    value={money(deals.totalValue)}
                                    icon={IndianRupee}
                                    color="blue"
                                />

                                <Metric
                                    title="Won Deal Value"
                                    value={money(deals.wonValue)}
                                    icon={CheckCircle2}
                                    color="green"
                                />

                                <Metric
                                    title="Open Pipeline"
                                    value={money(deals.openPipelineValue)}
                                    icon={TrendingUp}
                                    color="purple"
                                />

                                <Metric
                                    title="Lost Deal Value"
                                    value={money(deals.lostValue)}
                                    icon={XCircle}
                                    color="red"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <Metric
                                    title="Total Leads"
                                    value={number(leads.total)}
                                    icon={Target}
                                    color="blue"
                                />

                                <Metric
                                    title="Won Leads"
                                    value={number(leads.won)}
                                    icon={CheckCircle2}
                                    color="green"
                                />

                                <Metric
                                    title="Win Rate"
                                    value={percentage(winRate)}
                                    icon={TrendingUp}
                                    color="orange"
                                />
                            </div>

                            <Panel
                                title="Pipeline by Stage"
                                subtitle="Number of leads and associated deal value"
                                icon={BarChart3}
                            >
                                <StageBars pipeline={pipeline} />
                            </Panel>
                        </div>
                    )}

                    {/* CALLS */}
                    {activeTab === 'Calls' && (
                        <div className="space-y-6">
                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                                <Metric
                                    title="Total Calls"
                                    value={number(calls.total)}
                                    icon={Phone}
                                    color="blue"
                                />

                                <Metric
                                    title="Completed Calls"
                                    value={number(calls.completed)}
                                    icon={CheckCircle2}
                                    color="green"
                                />

                                <Metric
                                    title="Missed Calls"
                                    value={number(calls.missed)}
                                    icon={XCircle}
                                    color="red"
                                />

                                <Metric
                                    title="Connection Rate"
                                    value={percentage(calls.connectionRate)}
                                    icon={TrendingUp}
                                    color="purple"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <Metric
                                    title="Total Call Duration"
                                    value={duration(calls.totalDuration)}
                                    icon={Clock3}
                                    color="cyan"
                                />

                                <Metric
                                    title="Average Call Duration"
                                    value={duration(calls.averageDuration)}
                                    icon={Phone}
                                    color="orange"
                                />
                            </div>

                            <Panel
                                title="Call Status Breakdown"
                                subtitle="Calls grouped by their current status"
                                icon={BarChart3}
                            >
                                <CallsStatusChart calls={calls} />
                            </Panel>
                        </div>
                    )}

                    {/* TASKS */}
                    {activeTab === 'Tasks' && (
                        <div className="space-y-6">
                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                                <Metric
                                    title="Total Tasks"
                                    value={number(tasks.total)}
                                    icon={ListTodo}
                                    color="blue"
                                />

                                <Metric
                                    title="Completed"
                                    value={number(tasks.completed)}
                                    icon={CheckCircle2}
                                    color="green"
                                />

                                <Metric
                                    title="Pending"
                                    value={number(tasks.pending)}
                                    icon={Clock3}
                                    color="orange"
                                />

                                <Metric
                                    title="Overdue"
                                    value={number(tasks.overdue)}
                                    icon={XCircle}
                                    color="red"
                                />
                            </div>

                            <Panel
                                title="Task Performance"
                                subtitle="Completion status and task timeliness"
                                icon={ListTodo}
                            >
                                <TaskSummary tasks={tasks} />
                            </Panel>
                        </div>
                    )}

                    {/* TEAM */}
                    {activeTab === 'Team' && (
                        <div className="space-y-6">
                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                                <Metric
                                    title="Team Members"
                                    value={team.length}
                                    icon={Users}
                                    color="blue"
                                />

                                <Metric
                                    title="Team Leads"
                                    value={team.reduce(
                                        (sum, user) => sum + number(user.leads),
                                        0
                                    )}
                                    icon={Target}
                                    color="purple"
                                />

                                <Metric
                                    title="Team Won Leads"
                                    value={team.reduce(
                                        (sum, user) => sum + number(user.won),
                                        0
                                    )}
                                    icon={CheckCircle2}
                                    color="green"
                                />

                                <Metric
                                    title="Team Calls"
                                    value={team.reduce(
                                        (sum, user) => sum + number(user.calls),
                                        0
                                    )}
                                    icon={Phone}
                                    color="orange"
                                />
                            </div>

                            <Panel
                                title="Team Performance"
                                subtitle="Individual team member performance for this period"
                                icon={Users}
                            >
                                <TeamTable users={team} />
                            </Panel>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
