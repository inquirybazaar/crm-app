
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';

import {
    Building2,
    Users,
    UserCheck,
    UserX,
    Ban,
    RefreshCw,
    CalendarDays,
    ArrowUpRight,
    Globe,
} from 'lucide-react';

import {
    ResponsiveContainer,
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
} from 'recharts';

const planStyles = {
    free: {
        bar: 'bg-slate-400',
        badge: 'bg-slate-100 text-slate-700',
        dot: '#94A3B8',
    },
    starter: {
        bar: 'bg-blue-500',
        badge: 'bg-blue-100 text-blue-700',
        dot: '#3B82F6',
    },
    growth: {
        bar: 'bg-purple-500',
        badge: 'bg-purple-100 text-purple-700',
        dot: '#8B5CF6',
    },
    pro: {
        bar: 'bg-orange-500',
        badge: 'bg-orange-100 text-orange-700',
        dot: '#F97316',
    },
    elite: {
        bar: 'bg-pink-500',
        badge: 'bg-pink-100 text-pink-700',
        dot: '#EC4899',
    },
};

const initialData = {
    overview: {
        totalCompanies: 0,
        activeCompanies: 0,
        inactiveCompanies: 0,
        blockedCompanies: 0,
        totalEmployees: 0,
        activeUsers: 0,
        inactiveUsers: 0,
    },
    subscriptionPlans: [],
    companyGrowth: [],
    recentCompanies: [],
};

function StatCard({ title, value, subtitle, icon: Icon, color, bg, border }) {
    return (
        <div className={`rounded-2xl border ${border} bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md`}>
            <div className="flex items-center justify-between">
                <div className={`rounded-xl p-3 ${bg} ${color}`}>
                    <Icon size={23} />
                </div>
                <ArrowUpRight size={18} className="text-gray-300" />
            </div>

            <h2 className="mt-5 text-3xl font-bold text-gray-900">
                {Number(value || 0).toLocaleString('en-IN')}
            </h2>

            <p className="mt-1 text-sm font-semibold text-gray-700">
                {title}
            </p>

            <p className="mt-1 text-xs text-gray-400">
                {subtitle}
            </p>
        </div>
    );
}

function SectionHeading({ title, description, children }) {
    return (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
                <h2 className="text-lg font-bold text-gray-900">
                    {title}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                    {description}
                </p>
            </div>
            {children}
        </div>
    );
}

function formatDate(date) {
    if (!date) return '-';

    return new Date(date).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
}

export default function Dashboard() {
    const [data, setData] = useState(initialData);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');

    const fetchDashboard = useCallback(async (showLoader = true) => {
        try {
            if (showLoader) {
                setLoading(true);
            } else {
                setRefreshing(true);
            }

            setError('');

            const response = await axios.get('/api/admin/dashboard');

            if (!response.data.success) {
                throw new Error(
                    response.data.message || 'Unable to load dashboard'
                );
            }

            setData({
                ...initialData,
                ...response.data.data,
                overview: {
                    ...initialData.overview,
                    ...response.data.data.overview,
                },
            });

        } catch (err) {
            const message =
                err.response?.data?.message ||
                err.message ||
                'Failed to load dashboard';

            setError(message);
            toast.error(message);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchDashboard();
    }, [fetchDashboard]);

    const { overview, subscriptionPlans, companyGrowth, recentCompanies } = data;

    const cards = [
        {
            title: 'Total Companies',
            value: overview.totalCompanies,
            subtitle: 'All registered companies',
            icon: Building2,
            color: 'text-blue-600',
            bg: 'bg-blue-50',
            border: 'border-blue-100',
        },
        {
            title: 'Total Company Employees',
            value: overview.totalEmployees,
            subtitle: 'Across all client companies',
            icon: Users,
            color: 'text-purple-600',
            bg: 'bg-purple-50',
            border: 'border-purple-100',
        },
        {
            title: 'Active Companies',
            value: overview.activeCompanies,
            subtitle: `${overview.inactiveCompanies} inactive · ${overview.blockedCompanies} blocked`,
            icon: Building2,
            color: 'text-emerald-600',
            bg: 'bg-emerald-50',
            border: 'border-emerald-100',
        },
        {
            title: 'Active Users',
            value: overview.activeUsers,
            subtitle: `${overview.inactiveUsers} inactive employees`,
            icon: UserCheck,
            color: 'text-orange-600',
            bg: 'bg-orange-50',
            border: 'border-orange-100',
        },
    ];

    if (loading) {
        return (
            <div className="space-y-6">
                <div className="h-12 w-64 animate-pulse rounded-lg bg-gray-200" />
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                    {[1, 2, 3, 4].map((item) => (
                        <div key={item} className="h-44 animate-pulse rounded-2xl bg-white shadow-sm" />
                    ))}
                </div>
                <div className="h-72 animate-pulse rounded-2xl bg-white shadow-sm" />
                <div className="h-80 animate-pulse rounded-2xl bg-white shadow-sm" />
            </div>
        );
    }

    if (error && data.overview.totalCompanies === 0) {
        return (
            <div className="rounded-2xl border border-red-100 bg-white p-10 text-center">
                <p className="font-semibold text-red-600">{error}</p>
                <button
                    onClick={() => fetchDashboard()}
                    className="mt-4 rounded-lg bg-[#082c62] px-5 py-2.5 text-sm font-semibold text-white"
                >
                    Try Again
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-6 text-gray-700">

            {/* HEADER */}

            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <div className="flex flex-wrap items-center gap-2">
                        <h1 className="text-2xl font-bold text-gray-900">
                            Super Admin Dashboard
                        </h1>
                        <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                            Platform Admin
                        </span>
                    </div>

                    <p className="mt-1 text-sm text-gray-500">
                        Monitor your companies, employees and subscriptions.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => fetchDashboard(false)}
                    disabled={refreshing}
                    className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-600 shadow-sm transition hover:bg-gray-50 disabled:opacity-60"
                >
                    <RefreshCw
                        size={16}
                        className={refreshing ? 'animate-spin' : ''}
                    />
                    {refreshing ? 'Refreshing...' : 'Refresh'}
                </button>
            </div>

            {/* OVERVIEW CARDS */}

            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                {cards.map((item) => (
                    <StatCard key={item.title} item={item} {...item} />
                ))}
            </div>

            {/* COMPANY STATUS */}

            <div className="grid gap-4 sm:grid-cols-3">
                <div className="flex items-center gap-4 rounded-xl border border-green-100 bg-white p-4 shadow-sm">
                    <div className="rounded-xl bg-green-50 p-3 text-green-600">
                        <UserCheck size={22} />
                    </div>
                    <div>
                        <p className="text-xs text-gray-500">Active Companies</p>
                        <h3 className="text-xl font-bold text-gray-900">
                            {overview.activeCompanies.toLocaleString('en-IN')}
                        </h3>
                    </div>
                </div>

                <div className="flex items-center gap-4 rounded-xl border border-orange-100 bg-white p-4 shadow-sm">
                    <div className="rounded-xl bg-orange-50 p-3 text-orange-600">
                        <UserX size={22} />
                    </div>
                    <div>
                        <p className="text-xs text-gray-500">Inactive Companies</p>
                        <h3 className="text-xl font-bold text-gray-900">
                            {overview.inactiveCompanies.toLocaleString('en-IN')}
                        </h3>
                    </div>
                </div>

                <div className="flex items-center gap-4 rounded-xl border border-red-100 bg-white p-4 shadow-sm">
                    <div className="rounded-xl bg-red-50 p-3 text-red-600">
                        <Ban size={22} />
                    </div>
                    <div>
                        <p className="text-xs text-gray-500">Blocked Companies</p>
                        <h3 className="text-xl font-bold text-gray-900">
                            {overview.blockedCompanies.toLocaleString('en-IN')}
                        </h3>
                    </div>
                </div>
            </div>

            {/* SUBSCRIPTION DISTRIBUTION */}

            <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
                <SectionHeading
                    title="Subscription Plan Distribution"
                    description="Company distribution across your subscription plans."
                >
                    <span className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700">
                        {overview.totalCompanies} Total Companies
                    </span>
                </SectionHeading>

                <div className="grid gap-8 lg:grid-cols-2">
                    <div className="flex flex-col justify-center gap-5">
                        {subscriptionPlans.map((plan) => {
                            const style = planStyles[plan.name] || planStyles.free;

                            return (
                                <div key={plan.name}>
                                    <div className="mb-2 flex items-center justify-between gap-3">
                                        <div className="flex items-center gap-2">
                                            <span className={`h-3 w-3 rounded-full ${style.bar}`} />
                                            <span className="text-sm font-semibold capitalize text-gray-700">
                                                {plan.name}
                                            </span>
                                        </div>

                                        <div className="text-right">
                                            <span className="text-sm font-bold text-gray-900">
                                                {plan.percentage}%
                                            </span>
                                            <span className="ml-2 text-xs text-gray-400">
                                                ({plan.companies} companies)
                                            </span>
                                        </div>
                                    </div>

                                    <div className="h-3 overflow-hidden rounded-full bg-gray-100">
                                        <div
                                            className={`h-full rounded-full transition-all duration-700 ${style.bar}`}
                                            style={{
                                                width: `${plan.percentage}%`,
                                            }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <div className="flex items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 p-8">
                        <div className="text-center">
                            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-white text-[#082c62] shadow-sm">
                                <Building2 size={36} />
                            </div>

                            <h3 className="mt-4 text-4xl font-bold text-gray-900">
                                {overview.totalCompanies.toLocaleString('en-IN')}
                            </h3>

                            <p className="mt-1 text-sm font-medium text-gray-500">
                                Total Client Companies
                            </p>

                            <p className="mt-3 text-xs text-gray-400">
                                Subscription distribution across all plans
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* COMPANY GROWTH */}

            <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
                <SectionHeading
                    title="Company Registration Growth"
                    description={`New companies registered during ${new Date().getFullYear()}.`}
                />

                <div className="h-[300px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={companyGrowth}>
                            <defs>
                                <linearGradient id="companyGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                                </linearGradient>
                            </defs>

                            <CartesianGrid
                                strokeDasharray="3 3"
                                vertical={false}
                                stroke="#E5E7EB"
                            />

                            <XAxis
                                dataKey="month"
                                axisLine={false}
                                tickLine={false}
                                tick={{ fill: '#9CA3AF', fontSize: 12 }}
                                dy={10}
                            />

                            <YAxis
                                allowDecimals={false}
                                axisLine={false}
                                tickLine={false}
                                tick={{ fill: '#9CA3AF', fontSize: 12 }}
                            />

                            <Tooltip
                                contentStyle={{
                                    borderRadius: 12,
                                    border: '1px solid #E5E7EB',
                                }}
                            />

                            <Area
                                type="monotone"
                                dataKey="companies"
                                name="New Companies"
                                stroke="#3B82F6"
                                strokeWidth={3}
                                fill="url(#companyGradient)"
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* RECENT COMPANIES */}

            <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5">
                    <div>
                        <h2 className="text-lg font-bold text-gray-900">
                            Recently Added Companies
                        </h2>
                        <p className="mt-1 text-sm text-gray-500">
                            Latest companies registered on your CRM platform.
                        </p>
                    </div>

                    <a
                        href="/admin/users"
                        className="rounded-lg bg-[#082c62] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#051f48]"
                    >
                        View All Companies
                    </a>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                            <tr>
                                <th className="px-5 py-4">Company</th>
                                <th className="px-5 py-4">Plan</th>
                                <th className="px-5 py-4">Employees</th>
                                <th className="px-5 py-4">Status</th>
                                <th className="px-5 py-4">Registration Date</th>
                            </tr>
                        </thead>

                        <tbody>
                            {recentCompanies.length > 0 ? (
                                recentCompanies.map((company) => {
                                    const plan = company.plan?.toLowerCase();
                                    const style = planStyles[plan] || planStyles.free;

                                    return (
                                        <tr
                                            key={company._id}
                                            className="border-t border-gray-100 transition hover:bg-gray-50"
                                        >
                                            <td className="px-5 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 font-bold uppercase text-[#082c62]">
                                                        {company.name?.charAt(0) || 'C'}
                                                    </div>

                                                    <div className="min-w-0">
                                                        <p className="font-semibold text-gray-800">
                                                            {company.name}
                                                        </p>
                                                        <p className="mt-1 text-xs text-gray-400">
                                                            {company.email}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="px-5 py-4">
                                                <span className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${style.badge}`}>
                                                    {company.plan}
                                                </span>
                                            </td>

                                            <td className="px-5 py-4">
                                                <p className="font-semibold text-gray-800">
                                                    {company.totalEmployees}
                                                    <span className="font-normal text-gray-400">
                                                        {' '}/ {company.maxEmployees ?? '-'}
                                                    </span>
                                                </p>
                                                <p className="mt-1 text-xs text-gray-400">
                                                    {company.activeEmployees} active
                                                </p>
                                            </td>

                                            <td className="px-5 py-4">
                                                <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${company.status === 'active'
                                                        ? 'bg-green-100 text-green-700'
                                                        : company.status === 'blocked'
                                                            ? 'bg-red-100 text-red-700'
                                                            : 'bg-orange-100 text-orange-700'
                                                    }`}>
                                                    {company.status}
                                                </span>
                                            </td>

                                            <td className="whitespace-nowrap px-5 py-4 text-gray-500">
                                                {formatDate(company.createdAt)}
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td
                                        colSpan={5}
                                        className="px-5 py-12 text-center text-gray-400"
                                    >
                                        <Globe size={28} className="mx-auto mb-2 opacity-40" />
                                        No companies registered yet.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* FOOTER */}

            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 text-xs text-gray-400">
                <p>CRM Super Admin · Platform Overview</p>
                <p>
                    Last refreshed: {formatDate(data.generatedAt)}
                </p>
            </div>
        </div>
    );
}
