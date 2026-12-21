
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import Link from 'next/link';

import {
    ArrowDown,
    ArrowLeft,
    ArrowUp,
    BarChart3,
    CalendarDays,
    CheckCircle2,
    Clock,
    Download,
    FileText,
    Phone,
    RefreshCw,
    Target,
    TrendingUp,
    Users,
    Wallet,
} from 'lucide-react';

// ============================================================
// HELPERS
// ============================================================

const getLocalMonth = (date = new Date()) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

const formatMonth = (month) => {
    if (!month) return '-';

    const [year, monthNumber] = month.split('-');

    return new Date(
        Number(year),
        Number(monthNumber) - 1,
        1
    ).toLocaleDateString('en-IN', {
        month: 'long',
        year: 'numeric',
    });
};

const formatNumber = (value) =>
    new Intl.NumberFormat('en-IN').format(Number(value || 0));

const formatCurrency = (value) =>
    new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0,
    }).format(Number(value || 0));

const formatDuration = (value) => {
    const seconds = Math.floor(Number(value || 0));
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    return `${minutes}m ${remainingSeconds}s`;
};

// ============================================================
// GROWTH INDICATOR
// ============================================================

function GrowthIndicator({ comparison }) {
    if (!comparison) return null;

    const isUp = comparison.direction === 'up';
    const isDown = comparison.direction === 'down';

    return (
        <div
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${isUp
                    ? 'bg-emerald-500/10 text-emerald-500'
                    : isDown
                        ? 'bg-red-500/10 text-red-500'
                        : 'bg-slate-500/10 text-muted'
                }`}
        >
            {isUp && <ArrowUp size={13} />}
            {isDown && <ArrowDown size={13} />}
            {comparison.value}%
        </div>
    );
}

// ============================================================
// METRIC CARD
// ============================================================

function MetricCard({
    title,
    current,
    previous,
    comparison,
    icon: Icon,
    formatter = formatNumber,
}) {
    return (
        <div className="bg-card border-app rounded-2xl border p-4 md:p-5">
            <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                    <p className="text-muted text-sm">{title}</p>

                    <h3 className="text-app mt-2 text-2xl font-bold">
                        {formatter(current)}
                    </h3>
                </div>

                <div className="bg-app text-primary rounded-xl p-3">
                    <Icon size={21} />
                </div>
            </div>

            <div className="flex items-center justify-between gap-2">
                <div>
                    <p className="text-muted text-xs">
                        Previous month
                    </p>

                    <p className="text-app mt-1 text-sm font-semibold">
                        {formatter(previous)}
                    </p>
                </div>

                <GrowthIndicator comparison={comparison} />
            </div>
        </div>
    );
}

// ============================================================
// COMPARISON BAR
// ============================================================

function ComparisonBar({
    title,
    current,
    previous,
    formatter = formatNumber,
}) {
    const max = Math.max(
        Number(current || 0),
        Number(previous || 0),
        1
    );

    const currentWidth = (Number(current || 0) / max) * 100;
    const previousWidth = (Number(previous || 0) / max) * 100;

    return (
        <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
                <p className="text-app text-sm font-medium">
                    {title}
                </p>
            </div>

            <div className="space-y-3">
                <div className="flex items-center gap-3">
                    <span className="text-muted w-16 shrink-0 text-xs">
                        Current
                    </span>

                    <div className="bg-app h-2.5 flex-1 overflow-hidden rounded-full">
                        <div
                            className="h-full rounded-full bg-blue-500 transition-all"
                            style={{ width: `${currentWidth}%` }}
                        />
                    </div>

                    <span className="text-app w-24 shrink-0 text-right text-xs font-medium">
                        {formatter(current)}
                    </span>
                </div>

                <div className="flex items-center gap-3">
                    <span className="text-muted w-16 shrink-0 text-xs">
                        Previous
                    </span>

                    <div className="bg-app h-2.5 flex-1 overflow-hidden rounded-full">
                        <div
                            className="h-full rounded-full bg-orange-500 transition-all"
                            style={{ width: `${previousWidth}%` }}
                        />
                    </div>

                    <span className="text-app w-24 shrink-0 text-right text-xs font-medium">
                        {formatter(previous)}
                    </span>
                </div>
            </div>
        </div>
    );
}

// ============================================================
// SECTION
// ============================================================

function Section({ title, icon: Icon, children }) {
    return (
        <section className="bg-card border-app rounded-2xl border p-4 md:p-6">
            <div className="mb-5 flex items-center gap-2">
                <Icon size={19} className="text-primary" />

                <h2 className="text-app text-base font-bold">
                    {title}
                </h2>
            </div>

            {children}
        </section>
    );
}

// ============================================================
// MAIN COMPONENT
// ============================================================

export default function Comparison() {
    const currentLocalMonth = getLocalMonth();

    const getInitialPreviousMonth = () => {
        const now = new Date();

        const date = new Date(
            now.getFullYear(),
            now.getMonth() - 1,
            1
        );

        return getLocalMonth(date);
    };

    const [month, setMonth] = useState(currentLocalMonth);

    const [previousMonth, setPreviousMonth] = useState(
        getInitialPreviousMonth
    );

    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    // --------------------------------------------------------
    // FETCH COMPARISON
    // --------------------------------------------------------

    const fetchComparison = useCallback(async () => {
        if (!month || !previousMonth) return;

        try {
            setLoading(true);

            const res = await axios.get(
                '/api/user/reports/comparison',
                {
                    params: {
                        month,
                        previousMonth,
                    },
                }
            );

            if (!res.data?.success) {
                throw new Error(
                    res.data?.message ||
                    'Failed to load comparison.'
                );
            }

            setData(res.data.data);
        } catch (error) {
            console.error('COMPARISON FETCH ERROR:', error);

            toast.error(
                error.response?.data?.message ||
                error.message ||
                'Failed to load comparison.'
            );
        } finally {
            setLoading(false);
        }
    }, [month, previousMonth]);

    useEffect(() => {
        fetchComparison();
    }, [fetchComparison]);

    // --------------------------------------------------------
    // EXPORT
    // --------------------------------------------------------

    const handleExport = () => {
        window.print();
    };

    // --------------------------------------------------------
    // DATA
    // --------------------------------------------------------

    const current = data?.currentMonth?.data;
    const previous = data?.previousMonthData?.data;
    const comparisons = data?.comparisons;

    // --------------------------------------------------------
    // METRIC GROUPS
    // --------------------------------------------------------

    const metricGroups = [
        {
            title: 'Lead Performance',
            icon: Target,
            cards: [
                {
                    title: 'Total Leads',
                    key: 'leads',
                    metric: 'total',
                    comparison: 'leads',
                    icon: Users,
                },
                {
                    title: 'Won Leads',
                    key: 'leads',
                    metric: 'won',
                    comparison: 'wonLeads',
                    icon: CheckCircle2,
                },
                {
                    title: 'Conversion Rate',
                    key: 'leads',
                    metric: 'conversionRate',
                    comparison: 'conversionRate',
                    icon: TrendingUp,
                    formatter: (value) => `${value}%`,
                },
            ],
        },
        {
            title: 'Deal Performance',
            icon: Wallet,
            cards: [
                {
                    title: 'Total Deal Value',
                    key: 'deals',
                    metric: 'totalValue',
                    comparison: 'totalDealValue',
                    icon: Wallet,
                    formatter: formatCurrency,
                },
                {
                    title: 'Won Deal Value',
                    key: 'deals',
                    metric: 'wonValue',
                    comparison: 'wonDealValue',
                    icon: CheckCircle2,
                    formatter: formatCurrency,
                },
                {
                    title: 'Open Pipeline',
                    key: 'deals',
                    metric: 'openPipelineValue',
                    comparison: 'openPipelineValue',
                    icon: BarChart3,
                    formatter: formatCurrency,
                },
            ],
        },
        {
            title: 'Call Performance',
            icon: Phone,
            cards: [
                {
                    title: 'Total Calls',
                    key: 'calls',
                    metric: 'total',
                    comparison: 'calls',
                    icon: Phone,
                },
                {
                    title: 'Completed Calls',
                    key: 'calls',
                    metric: 'completed',
                    comparison: 'completedCalls',
                    icon: CheckCircle2,
                },
                {
                    title: 'Connection Rate',
                    key: 'calls',
                    metric: 'connectionRate',
                    comparison: 'connectionRate',
                    icon: TrendingUp,
                    formatter: (value) => `${value}%`,
                },
                {
                    title: 'Average Call Duration',
                    key: 'calls',
                    metric: 'averageDuration',
                    comparison: 'averageCallDuration',
                    icon: Clock,
                    formatter: formatDuration,
                },
            ],
        },
        {
            title: 'Task Performance',
            icon: FileText,
            cards: [
                {
                    title: 'Total Tasks',
                    key: 'tasks',
                    metric: 'total',
                    comparison: 'tasks',
                    icon: FileText,
                },
                {
                    title: 'Completed Tasks',
                    key: 'tasks',
                    metric: 'completed',
                    comparison: 'completedTasks',
                    icon: CheckCircle2,
                },
                {
                    title: 'Overdue Tasks',
                    key: 'tasks',
                    metric: 'overdue',
                    comparison: 'overdueTasks',
                    icon: Clock,
                },
            ],
        },
    ];

    // --------------------------------------------------------
    // TABLE METRICS
    // --------------------------------------------------------

    const tableMetrics = [
        {
            label: 'Total Leads',
            key: 'leads',
            metric: 'total',
            comparison: 'leads',
        },
        {
            label: 'Won Leads',
            key: 'leads',
            metric: 'won',
            comparison: 'wonLeads',
        },
        {
            label: 'Lost Leads',
            key: 'leads',
            metric: 'lost',
        },
        {
            label: 'Conversion Rate',
            key: 'leads',
            metric: 'conversionRate',
            comparison: 'conversionRate',
            format: (value) => `${value}%`,
        },
        {
            label: 'Total Deal Value',
            key: 'deals',
            metric: 'totalValue',
            comparison: 'totalDealValue',
            format: formatCurrency,
        },
        {
            label: 'Won Deal Value',
            key: 'deals',
            metric: 'wonValue',
            comparison: 'wonDealValue',
            format: formatCurrency,
        },
        {
            label: 'Lost Deal Value',
            key: 'deals',
            metric: 'lostValue',
            comparison: 'lostDealValue',
            format: formatCurrency,
        },
        {
            label: 'Open Pipeline Value',
            key: 'deals',
            metric: 'openPipelineValue',
            comparison: 'openPipelineValue',
            format: formatCurrency,
        },
        {
            label: 'Total Calls',
            key: 'calls',
            metric: 'total',
            comparison: 'calls',
        },
        {
            label: 'Completed Calls',
            key: 'calls',
            metric: 'completed',
            comparison: 'completedCalls',
        },
        {
            label: 'Missed Calls',
            key: 'calls',
            metric: 'missed',
        },
        {
            label: 'Connection Rate',
            key: 'calls',
            metric: 'connectionRate',
            comparison: 'connectionRate',
            format: (value) => `${value}%`,
        },
        {
            label: 'Average Call Duration',
            key: 'calls',
            metric: 'averageDuration',
            comparison: 'averageCallDuration',
            format: formatDuration,
        },
        {
            label: 'Total Tasks',
            key: 'tasks',
            metric: 'total',
            comparison: 'tasks',
        },
        {
            label: 'Completed Tasks',
            key: 'tasks',
            metric: 'completed',
            comparison: 'completedTasks',
        },
        {
            label: 'Pending Tasks',
            key: 'tasks',
            metric: 'pending',
        },
        {
            label: 'Overdue Tasks',
            key: 'tasks',
            metric: 'overdue',
            comparison: 'overdueTasks',
        },
    ];

    // --------------------------------------------------------
    // RENDER
    // --------------------------------------------------------

    return (
        <div className="min-h-screen bg-app p-3 md:p-6">
            <div className="mx-auto max-w-7xl space-y-6">

                {/* HEADER */}

                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                    <div className="flex items-center gap-3">
                        <Link
                            href="/reports"
                            className="bg-card border-app hover-app text-app rounded-xl border p-2.5"
                        >
                            <ArrowLeft size={19} />
                        </Link>

                        <div>
                            <h1 className="text-app text-xl font-bold md:text-2xl">
                                Monthly Comparison
                            </h1>

                            <p className="text-muted mt-1 text-xs md:text-sm">
                                Compare your CRM performance between two months.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            onClick={fetchComparison}
                            disabled={loading}
                            className="bg-card border-app hover-app text-app flex h-11 items-center gap-2 rounded-xl border px-3 text-sm"
                        >
                            <RefreshCw
                                size={16}
                                className={loading ? 'animate-spin' : ''}
                            />
                            Refresh
                        </button>

                        <button
                            onClick={handleExport}
                            disabled={!data || loading}
                            className="btn-primary flex h-11 items-center gap-2 rounded-xl px-4 text-sm disabled:opacity-50"
                        >
                            <Download size={16} />
                            Export / PDF
                        </button>
                    </div>
                </div>

                {/* MONTH SELECTORS */}

                <div className="bg-card border-app rounded-2xl border p-4 md:p-6">
                    <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-[1fr_auto_1fr]">

                        {/* PREVIOUS MONTH */}

                        <div className="bg-app rounded-xl p-4">
                            <p className="text-muted mb-3 text-xs font-medium">
                                Previous Month
                            </p>

                            <div className="flex items-center gap-2">
                                <CalendarDays
                                    size={18}
                                    className="text-muted"
                                />

                                <input
                                    type="month"
                                    value={previousMonth}
                                    max={currentLocalMonth}
                                    onChange={(e) =>
                                        setPreviousMonth(e.target.value)
                                    }
                                    className="text-app min-h-10 w-full bg-transparent text-sm font-semibold outline-none"
                                />
                            </div>

                            <h2 className="text-app mt-3 text-lg font-bold">
                                {formatMonth(previousMonth)}
                            </h2>
                        </div>

                        {/* VS */}

                        <div className="text-muted flex items-center justify-center">
                            <span className="bg-app rounded-full px-4 py-3 text-sm font-bold">
                                VS
                            </span>
                        </div>

                        {/* CURRENT MONTH */}

                        <div className="rounded-xl border border-blue-500/30 bg-blue-500/5 p-4">
                            <p className="text-blue-500 mb-3 text-xs font-medium">
                                Current Month
                            </p>

                            <div className="flex items-center gap-2">
                                <CalendarDays
                                    size={18}
                                    className="text-blue-500"
                                />

                                <input
                                    type="month"
                                    value={month}
                                    max={currentLocalMonth}
                                    onChange={(e) =>
                                        setMonth(e.target.value)
                                    }
                                    className="text-app min-h-10 w-full bg-transparent text-sm font-semibold outline-none"
                                />
                            </div>

                            <h2 className="text-app mt-3 text-lg font-bold">
                                {formatMonth(month)}
                            </h2>
                        </div>
                    </div>

                    <p className="text-muted mt-4 text-xs">
                        Select any two months to compare their CRM performance.
                    </p>
                </div>

                {/* LOADING */}

                {loading && !data && (
                    <div className="bg-card border-app rounded-2xl border p-12 text-center">
                        <RefreshCw
                            size={28}
                            className="text-primary mx-auto animate-spin"
                        />

                        <p className="text-muted mt-3 text-sm">
                            Loading monthly comparison...
                        </p>
                    </div>
                )}

                {/* REPORT DATA */}

                {!loading && current && previous && (
                    <>
                        {/* METRIC CARDS */}

                        {metricGroups.map((group) => (
                            <div
                                key={group.title}
                                className="space-y-4"
                            >
                                <div className="flex items-center gap-2">
                                    <group.icon
                                        size={19}
                                        className="text-primary"
                                    />

                                    <h2 className="text-app text-base font-bold">
                                        {group.title}
                                    </h2>
                                </div>

                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                    {group.cards.map((card) => (
                                        <MetricCard
                                            key={card.title}
                                            title={card.title}
                                            current={
                                                current[card.key]?.[card.metric] ?? 0
                                            }
                                            previous={
                                                previous[card.key]?.[card.metric] ?? 0
                                            }
                                            comparison={
                                                comparisons?.[card.comparison] || null
                                            }
                                            icon={card.icon}
                                            formatter={
                                                card.formatter || formatNumber
                                            }
                                        />
                                    ))}
                                </div>
                            </div>
                        ))}

                        {/* PERFORMANCE OVERVIEW */}

                        <Section
                            title="Performance Overview"
                            icon={BarChart3}
                        >
                            <div className="mb-6 flex flex-wrap gap-4 text-xs">
                                <div className="flex items-center gap-2">
                                    <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
                                    Current Month
                                </div>

                                <div className="flex items-center gap-2">
                                    <span className="h-2.5 w-2.5 rounded-full bg-orange-500" />
                                    Previous Month
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
                                <ComparisonBar
                                    title="Total Leads"
                                    current={current.leads.total}
                                    previous={previous.leads.total}
                                />

                                <ComparisonBar
                                    title="Won Leads"
                                    current={current.leads.won}
                                    previous={previous.leads.won}
                                />

                                <ComparisonBar
                                    title="Total Deal Value"
                                    current={current.deals.totalValue}
                                    previous={previous.deals.totalValue}
                                    formatter={formatCurrency}
                                />

                                <ComparisonBar
                                    title="Won Deal Value"
                                    current={current.deals.wonValue}
                                    previous={previous.deals.wonValue}
                                    formatter={formatCurrency}
                                />

                                <ComparisonBar
                                    title="Total Calls"
                                    current={current.calls.total}
                                    previous={previous.calls.total}
                                />

                                <ComparisonBar
                                    title="Completed Tasks"
                                    current={current.tasks.completed}
                                    previous={previous.tasks.completed}
                                />
                            </div>
                        </Section>

                        {/* DETAILED COMPARISON TABLE */}

                        <Section
                            title="Detailed Comparison"
                            icon={TrendingUp}
                        >
                            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                                <p className="text-muted text-xs">
                                    {formatMonth(previousMonth)} vs {formatMonth(month)}
                                </p>

                                <span className="text-muted text-xs">
                                    {tableMetrics.length} metrics
                                </span>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[700px] text-left text-sm">
                                    <thead>
                                        <tr className="border-app border-b">
                                            <th className="text-muted px-3 py-3 font-medium">
                                                Metric
                                            </th>

                                            <th className="text-muted px-3 py-3 font-medium">
                                                {formatMonth(previousMonth)}
                                            </th>

                                            <th className="text-muted px-3 py-3 font-medium">
                                                {formatMonth(month)}
                                            </th>

                                            <th className="text-muted px-3 py-3 font-medium">
                                                Change
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {tableMetrics.map((item) => {
                                            const currentValue =
                                                current[item.key]?.[item.metric] ?? 0;

                                            const previousValue =
                                                previous[item.key]?.[item.metric] ?? 0;

                                            const formatter =
                                                item.format || formatNumber;

                                            return (
                                                <tr
                                                    key={item.label}
                                                    className="border-app border-b last:border-0"
                                                >
                                                    <td className="text-app px-3 py-4 font-medium">
                                                        {item.label}
                                                    </td>

                                                    <td className="text-muted px-3 py-4">
                                                        {formatter(previousValue)}
                                                    </td>

                                                    <td className="text-app px-3 py-4 font-semibold">
                                                        {formatter(currentValue)}
                                                    </td>

                                                    <td className="px-3 py-4">
                                                        <GrowthIndicator
                                                            comparison={
                                                                item.comparison
                                                                    ? comparisons?.[item.comparison]
                                                                    : null
                                                            }
                                                        />
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </Section>
                    </>
                )}

                {/* EMPTY STATE */}

                {!loading && !current && (
                    <div className="bg-card border-app rounded-2xl border p-10 text-center">
                        <BarChart3
                            size={32}
                            className="text-muted mx-auto"
                        />

                        <h3 className="text-app mt-3 font-semibold">
                            No comparison data available
                        </h3>

                        <p className="text-muted mt-1 text-sm">
                            Select two months and try again.
                        </p>
                    </div>
                )}
            </div>

            {/* PRINT STYLES */}

            <style jsx global>{`
                @media print {
                    body {
                        background: white !important;
                        color: black !important;
                    }

                    button,
                    input,
                    a {
                        display: none !important;
                    }

                    .bg-app,
                    .bg-card {
                        background: white !important;
                    }

                    .text-app,
                    .text-muted {
                        color: black !important;
                    }

                    section,
                    .rounded-2xl {
                        break-inside: avoid;
                    }
                }
            `}</style>
        </div>
    );
}
