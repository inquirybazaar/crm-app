
'use client';

import React from 'react';
import {
    Users,
    IndianRupee,
    Trophy,
    Phone,
    TrendingUp,
} from 'lucide-react';

// ============================================================
// FORMAT CURRENCY
// ============================================================

const formatCurrency = (value = 0) => {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        notation: 'compact',
        maximumFractionDigits: 2,
    }).format(Number(value) || 0);
};

// ============================================================
// FORMAT NUMBER
// ============================================================

const formatNumber = (value = 0) => {
    return new Intl.NumberFormat('en-IN').format(
        Number(value) || 0
    );
};

// ============================================================
// MAIN COMPONENT
// ============================================================

export default function DashboardStats({
    analytics,
    loading = false,
}) {
    const leads = analytics?.leads || {};
    const calls = analytics?.calls || {};
    const wonThisMonth = analytics?.wonThisMonth || {};

    const stats = [
        {
            title: 'Open Leads',
            value: formatNumber(leads?.status?.open || 0),
            description: 'Currently active leads',
            icon: Users,
            iconBg: 'bg-blue-500/10',
            iconColor: 'text-blue-500',
        },
        {
            title: 'Pipeline Value',
            value: formatCurrency(
                leads?.dealValue?.openPipeline || 0
            ),
            description: 'Total open deal value',
            icon: IndianRupee,
            iconBg: 'bg-violet-500/10',
            iconColor: 'text-violet-500',
        },
        {
            title: 'Won This Month',
            value: formatCurrency(wonThisMonth?.value || 0),
            description: `${formatNumber(
                wonThisMonth?.count || 0
            )} deals won this month`,
            icon: Trophy,
            iconBg: 'bg-emerald-500/10',
            iconColor: 'text-emerald-500',
        },
        {
            title: 'Calls This Week',
            value: formatNumber(calls?.week || 0),
            description: `${calls?.connectionRate || 0}% connected`,
            icon: Phone,
            iconBg: 'bg-orange-500/10',
            iconColor: 'text-orange-500',
        },
    ];

    return (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((item) => {
                const Icon = item.icon;

                return (
                    <div
                        key={item.title}
                        className="group rounded-2xl border border-app bg-surface p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <p className="text-sm font-medium text-muted">
                                    {item.title}
                                </p>

                                {loading ? (
                                    <div className="mt-3 h-8 w-32 animate-pulse rounded-lg bg-app" />
                                ) : (
                                    <h3 className="mt-2 break-words text-2xl font-bold tracking-tight text-app sm:text-3xl">
                                        {item.value}
                                    </h3>
                                )}
                            </div>

                            <div
                                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${item.iconBg}`}
                            >
                                <Icon
                                    size={21}
                                    className={item.iconColor}
                                />
                            </div>
                        </div>

                        <div className="mt-4 flex items-center gap-2">
                            <TrendingUp
                                size={14}
                                className="shrink-0 text-muted"
                            />

                            {loading ? (
                                <div className="h-3 w-28 animate-pulse rounded bg-app" />
                            ) : (
                                <p className="text-xs text-muted">
                                    {item.description}
                                </p>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
