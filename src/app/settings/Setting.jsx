// src/app/settings/Setting.jsx

'use client';
import React from 'react';
import {
    Building2,
    Users,
    Link2,
    Headset,
    Settings as SettingsIcon,
    LockKeyhole,
    Phone,
    MessageCircle,
    Mail,
    Bell,
    Package,
    FileText,
    Receipt,
} from 'lucide-react';
import Link from 'next/link';
import { useSelector } from 'react-redux';
import { hasPermission } from '@/utils/permissions';

const sections = [
    {
        title: 'GENERAL',
        items: [
            {
                icon: Building2,
                href: '/organization-settings',
                permission: 'organization_settings',
                color: 'text-blue-500 bg-blue-500/10',
                title: 'Organization',
                description: 'Configure company information, branding, and preferences.',
            },
            {
                icon: Users,
                href: '/team-management',
                permission: 'team_management',
                color: 'text-indigo-500 bg-indigo-500/10',
                title: 'Users & Roles',
                description: 'Manage team members, access levels, and permissions.',
            },
        ],
    },
    {
        title: 'SALES & CATALOG',
        items: [
            {
                icon: Package,
                href: '/products',
                permission: 'products',
                color: 'text-amber-500 bg-amber-500/10',
                title: 'Products',
                description: 'Manage your product catalog, images, pricing, and specifications.',
            },
            {
                icon: FileText,
                href: '/quotations',
                permission: 'quotations',
                color: 'text-blue-500 bg-blue-500/10',
                title: 'Proposals',
                description: 'Create, manage, and send customer proposals and quotations.',
            },
            {
                icon: Receipt,
                href: '/invoices',
                permission: 'invoices',
                color: 'text-green-500 bg-green-500/10',
                title: 'Invoices',
                description: 'Create and manage customer invoices, payments, and billing.',
            },
        ],
    },
    {
        title: 'CRM',
        items: [
            {
                icon: Link2,
                href: '/integration',
                permission: 'integration',
                color: 'text-cyan-500 bg-cyan-500/10',
                title: 'Integration',
                description: 'Connect third-party tools, apps, and business systems.',
            },
        ],
    },
    {
        title: 'COMMUNICATIONS',
        items: [
            {
                icon: Phone,
                href: '/call-logs',
                permission: 'call_logs',
                color: 'text-violet-500 bg-violet-500/10',
                title: 'Phone',
                description: 'Configure calling, tracking, and communication settings.',
            },
            {
                icon: MessageCircle,
                href: '/whatsapp',
                permission: 'settings',
                color: 'text-green-500 bg-green-500/10',
                title: 'WhatsApp',
                description: 'Manage WhatsApp connectivity, messaging, and automation.',
            },
            {
                icon: Mail,
                href: '/email',
                permission: 'settings',
                color: 'text-purple-500 bg-purple-500/10',
                title: 'Email',
                description: 'Configure email templates, alerts, and tracking options.',
            },
            {
                icon: Bell,
                href: '/notifications',
                permission: 'settings',
                color: 'text-orange-500 bg-orange-500/10',
                title: 'Notification',
                description: 'Manage notifications across web, mobile, and email.',
            },
        ],
    },
    {
        title: 'HELP & SUPPORT',
        items: [
            {
                icon: Headset,
                href: '/support',
                permission: 'settings',
                color: 'text-teal-500 bg-teal-500/10',
                title: 'Support',
                description: 'Ask questions, raise issues, and get help from your CRM administrator.',
            },
        ],
    },
];

export default function Setting() {
    const user = useSelector((state) => state.userAuth.user);
    const role = user?.roleId;

    // Main settings page access
    const canAccessSettings = hasPermission(role, 'settings', 'access');

    if (!user) return null;

    if (!canAccessSettings) {
        return (
            <div className="bg-surface text-app flex min-h-[calc(100vh-64px)] items-center justify-center p-6">
                <div className="text-center">
                    <div className="bg-app border-app mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border">
                        <LockKeyhole size={26} className="text-muted" />
                    </div>
                    <h2 className="text-base font-semibold">Access Denied</h2>
                    <p className="text-muted mt-2 text-xs">
                        You don't have permission to access Settings.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-surface text-app min-h-[calc(100vh-64px)] p-6">
            <div className="mb-6">
                <h1 className="text-base font-bold">Settings</h1>
                <p className="text-muted text-xs">
                    Manage your CRM preferences and integrations.
                </p>
            </div>

            {sections.map((section) => {
                const visibleItems = section.items.filter((item) => hasPermission(role, item.permission, 'access'));
                if (!visibleItems.length) return null;

                return (
                    <div key={section.title} className="mb-6">
                        <h2 className="text-blue-500 mb-2 text-xs font-semibold tracking-widest uppercase">
                            {section.title}
                        </h2>

                        <div className="border-app border-t pt-5">
                            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                                {visibleItems.map((item) => {
                                    const Icon = item.icon;

                                    return (
                                        <Link href={item.href} key={item.title}
                                            className="bg-app border-app group rounded-2xl border p-5 transition-all duration-200 hover:-translate-y-1 hover:border-blue-500"
                                        >
                                            <div className={`mb-4 flex h-10 w-10 items-center justify-center rounded-xl ${item.color}`}>
                                                <Icon size={22} />
                                            </div>

                                            <div className="mb-2 flex items-center justify-between">
                                                <h3 className="text-base font-semibold">
                                                    {item.title}
                                                </h3>

                                                {/* <span className="text-muted transition-transform group-hover:translate-x-1">
                                                    →
                                                </span> */}
                                            </div>

                                            <p className="text-muted text-xs leading-5">
                                                {item.description}
                                            </p>
                                        </Link>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}