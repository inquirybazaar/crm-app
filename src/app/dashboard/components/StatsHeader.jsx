// src/app/dashboard/components/StatsHeader.jsx

'use client';

import { usePageStats, StatsSkeleton } from './PageStats';
import PageStats from './PageStats';
import Dashboarddata from './Dashboarddata';

// ============================================================
// SELF-CONTAINED STATS HEADER
// ============================================================
//
// Usage:
//   <StatsHeader type="leads" />
//   <StatsHeader type="calls" />
//   <StatsHeader type="tasks" />
//
// Renders:
//   - skeleton     while we don't yet know admin vs non-admin
//   - <Dashboarddata />  for admins (real data, no self-fetch flicker)
//   - <PageStats />      for non-admins
//
// Only ONE component mounts after `resolved`, so no swap/flicker.

export default function StatsHeader({ type }) {
    const { data, adminStats, isAdmin, loading, resolved } = usePageStats(type);

    // 1) Unknown role — show neutral skeleton once
    if (!resolved) {
        return <StatsSkeleton />;
    }

    // 2) Admin — render Dashboarddata with pre-loaded stats.
    //    We pass the stats down so Dashboarddata doesn't fetch again
    //    and doesn't show its own "..." skeleton.
    if (isAdmin) {
        return <AdminStats adminStats={adminStats} />;
    }

    // 3) Non-admin — render PageStats with resolved data
    return <PageStats type={type} data={data} loading={loading} />;
}

// ------------------------------------------------------------
// AdminStats — wraps Dashboarddata, passing pre-loaded stats
// ------------------------------------------------------------
//
// Dashboarddata doesn't currently accept props, so we wrap it
// in a small adapter that re-renders its tiles using the
// already-fetched `adminStats`. This avoids a second network
// round-trip and any visible skeleton.

function AdminStats({ adminStats }) {
    // While the admin dashboard fetch is in flight (rare — it happens
    // in parallel with the page-stats fetch), fall back to the
    // existing Dashboarddata component which will fetch on its own.
    if (!adminStats) {
        return <Dashboarddata />;
    }

    // Once we have the admin stats, render Dashboarddata's layout
    // with the numbers we already have. No fetch, no "..." state.
    return <DashboarddataWithData stats={adminStats} />;
}

// ------------------------------------------------------------
// DashboarddataWithData — same markup as Dashboarddata, but
// takes stats as a prop and never shows "...".
// ------------------------------------------------------------

import { Users, UserPlus, Phone, ClipboardList } from 'lucide-react';

const statsConfig = [
    { key: 'users', label: 'Users', icon: Users, iconClass: 'text-blue-500', iconBg: 'bg-blue-500/10' },
    { key: 'leads', label: 'Leads', icon: UserPlus, iconClass: 'text-green-500', iconBg: 'bg-green-500/10' },
    { key: 'calls', label: 'Calls', icon: Phone, iconClass: 'text-purple-500', iconBg: 'bg-purple-500/10' },
    { key: 'tasks', label: 'Tasks', icon: ClipboardList, iconClass: 'text-orange-500', iconBg: 'bg-orange-500/10' },
];

function DashboarddataWithData({ stats }) {
    return (
        <div className="grid w-full grid-cols-4 gap-2 sm:flex sm:items-center sm:justify-between sm:gap-4 lg:gap-6">
            {statsConfig.map((item) => {
                const Icon = item.icon;

                return (
                    <div
                        key={item.key}
                        className="sm:border-app sm:bg-app flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg border border-transparent bg-transparent px-1.5 py-2 shadow-none transition-all sm:flex-row sm:items-center sm:justify-start sm:gap-2.5 sm:rounded-xl sm:px-3 sm:py-2 sm:shadow-sm sm:hover:-translate-y-0.5 sm:hover:shadow-md"
                    >
                        <div
                            className={`flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl sm:h-[40px] sm:w-[40px] sm:rounded-lg ${item.iconBg}`}
                        >
                            <Icon size={26} className={`${item.iconClass} sm:hidden`} />
                            <Icon size={22} className={`${item.iconClass} hidden sm:block`} />
                        </div>

                        <div className="flex w-full min-w-0 flex-col items-center sm:w-auto sm:flex-row sm:items-baseline sm:gap-1.5">
                            <span className="max-w-full truncate text-[10px] leading-none opacity-60 sm:text-sm">{item.label}</span>

                            <span className="max-w-full truncate text-sm leading-tight font-bold sm:text-lg">
                                {stats?.[item.key] ?? 0}
                            </span>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}