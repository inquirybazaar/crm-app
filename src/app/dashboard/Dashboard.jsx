
'use client';

import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { startOfWeek, endOfDay } from 'date-fns';
import { CalendarDays, RefreshCw } from 'lucide-react';

import DashboardStats from './components/DashboardStats';
import DashboardAnalytics from './components/DashboardAnalytics';
import DashboardAIInsights from './components/DashboardAIInsights';
import DashboardAIChat from './components/DashboardAIChat';
import MyDateRangePicker from '@/components/user/ui/MyDateRangePicker';
import { useSelector } from 'react-redux';

// ============================================================
// DEFAULT STATS
// ============================================================

const defaultStats = {
    users: 0,
    leads: 0,
    calls: 0,
    tasks: 0,
};

// ============================================================
// DEFAULT DATE RANGE - THIS WEEK
// ============================================================

const today = new Date();

const defaultDateRange = {
    startDate: startOfWeek(today, { weekStartsOn: 1 }),
    endDate: endOfDay(today),
    key: 'selection',
};

// ============================================================
// MAIN DASHBOARD
// ============================================================

export default function Dashboard() {
    const user = useSelector((state) => state.userAuth.user);
    const [stats, setStats] = useState(defaultStats);
    const [analytics, setAnalytics] = useState(null);

    const [loading, setLoading] = useState(true);
    const [analyticsLoading, setAnalyticsLoading] = useState(true);

    const [dateRange, setDateRange] = useState(defaultDateRange);
    const [datePickerOpen, setDatePickerOpen] = useState(false);

    // ========================================================
    // DATE RANGE PARAMS
    // ========================================================

    const getDateParams = useCallback(() => {
        const startDate = dateRange?.startDate;
        const endDate = dateRange?.endDate;

        // All-time selection: don't send date filters.
        if (
            !startDate ||
            !endDate ||
            new Date(startDate).getFullYear() <= 1970
        ) {
            return {};
        }

        return {
            startDate: new Date(startDate).toISOString(),
            endDate: new Date(endDate).toISOString(),
        };
    }, [dateRange]);

    // ========================================================
    // GET DASHBOARD STATS
    // ========================================================

    const getDashboardStats = useCallback(async () => {
        try {
            setLoading(true);

            const res = await axios.get('/api/user/dashboard', {
                withCredentials: true,
                params: getDateParams(),
            });

            if (res.data?.success) {
                setStats({
                    ...defaultStats,
                    ...(res.data.data || {}),
                });
            }
        } catch (error) {
            console.error('Failed to load dashboard:', error);

            toast.error(
                error?.response?.data?.message ||
                'Failed to load dashboard.'
            );
        } finally {
            setLoading(false);
        }
    }, [getDateParams]);

    // ========================================================
    // GET DASHBOARD ANALYTICS
    // ========================================================

    const getDashboardAnalytics = useCallback(async () => {
        try {
            setAnalyticsLoading(true);

            const res = await axios.get(
                '/api/user/dashboard/analytics',
                {
                    withCredentials: true,
                    params: getDateParams(),
                }
            );

            if (res.data?.success) {
                setAnalytics(res.data.data || null);
            }
        } catch (error) {
            console.error(
                'Failed to load dashboard analytics:',
                error
            );

            toast.error(
                error?.response?.data?.message ||
                'Failed to load dashboard analytics.'
            );
        } finally {
            setAnalyticsLoading(false);
        }
    }, [getDateParams]);

    // ========================================================
    // LOAD DASHBOARD WHEN DATE RANGE CHANGES
    // ========================================================

    useEffect(() => {
        getDashboardStats();
        getDashboardAnalytics();
    }, [getDashboardStats, getDashboardAnalytics]);

    // ========================================================
    // UI
    // ========================================================

    return (
        <div className="min-h-screen bg-surface p-3 text-app sm:p-5 lg:p-6">

            {/* ==================================================
                DASHBOARD HEADER
            ================================================== */}

            <div className="mb-5 flex flex-col gap-4 sm:mb-7 sm:flex-row sm:items-center sm:justify-between">

                <div>
                    <h1 className="text-xl font-bold text-app sm:text-2xl lg:text-3xl">
                        Good {new Date().getHours() < 12
                            ? 'morning'
                            : new Date().getHours() < 17
                                ? 'afternoon'
                                : 'evening'}, {user?.name?.split(' ')[0] || 'there'}
                    </h1>

                    <p className="text-xs text-muted sm:text-sm">
                        {new Date().toLocaleDateString('en-IN', {
                            weekday: 'long',
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric',
                        })}
                    </p>

                    <p className="text-xs text-muted sm:text-sm">
                        You have{' '}
                        <span className="font-semibold text-red-500" >
                            {analytics?.tasks?.overdue || 0} overdue
                        </span>
                        {' '}and{' '}
                        <span className="font-semibold text-amber-500">
                            {analytics?.tasks?.dueToday || 0} due today
                        </span>
                        {' '}tasks.
                    </p>
                </div>

                {/* DATE FILTER */}
                <div className="relative z-30 flex w-full items-center gap-2 sm:w-auto">
                    <MyDateRangePicker
                        value={dateRange}
                        onChange={(value) => {
                            setDateRange(value);
                            setDatePickerOpen(false);
                        }}
                        open={datePickerOpen}
                        setOpen={setDatePickerOpen}
                    />

                    <button
                        type="button"
                        onClick={() => {
                            getDashboardStats();
                            getDashboardAnalytics();
                        }}
                        disabled={loading || analyticsLoading}
                        title="Refresh dashboard"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-app bg-app transition hover-app disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <RefreshCw
                            size={16}
                            className={
                                loading || analyticsLoading
                                    ? 'animate-spin'
                                    : ''
                            }
                        />
                    </button>
                </div>
            </div>

            {/* ==================================================
                TOP STATS
            ================================================== */}

            <DashboardStats
                analytics={analytics}
                loading={analyticsLoading}
            />

            {/* ==================================================
                ANALYTICS
            ================================================== */}

            <DashboardAnalytics
                analytics={analytics}
                loading={analyticsLoading}
            />

            {/* ==================================================
                AI INSIGHTS
            ================================================== */}

            <DashboardAIInsights />

            <DashboardAIChat />
        </div>
    );
}
