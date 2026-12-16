// src/app/integration/Integration.jsx

import Google from '@/components/user/integrations/Google';
import MarketPlaces from '@/components/user/integrations/MarketPlaces';
import Meta from '@/components/user/integrations/Meta';
import WebhookApi from '@/components/user/integrations/WebhookApi';
import Websites from '@/components/user/integrations/WebsiteIntegration';
import { hasPermission } from '@/utils/permissions';
import { ArrowLeft, Globe, LockKeyhole, Search, Share2, ShoppingBag, Webhook } from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';
import { useSelector } from 'react-redux';

export default function Integration() {
    const user = useSelector((state) => state.userAuth.user);

    // Main settings page access
    const canAccess = hasPermission(user?.roleId, 'integration', 'access');
    const canAdd = hasPermission(user?.roleId, 'integration', 'add');
    const canEdit = hasPermission(user?.roleId, 'integration', 'edit');
    const canDelete = hasPermission(user?.roleId, 'integration', 'delete');

    const [active, setActive] = useState('market-places');
    const tabs = [
        { id: 'market-places', label: 'Market Places', icon: ShoppingBag },
        { id: 'websites', label: 'Websites', icon: Globe },
        { id: 'meta', label: 'Meta', icon: Share2 },
        { id: 'google', label: 'Google', icon: Search },
        { id: 'webhook-api', label: 'Webhook API', icon: Webhook },
    ];

    if (!canAccess) {
        return (
            <div className="bg-surface text-app flex min-h-[calc(100vh-64px)] items-center justify-center p-6">
                <div className="text-center">
                    <div className="bg-app border-app mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border">
                        <LockKeyhole size={26} className="text-muted" />
                    </div>
                    <h2 className="text-base font-semibold">Access Denied</h2>
                    <p className="text-muted mt-2 text-xs">
                        You don't have permission to access Integration.
                    </p>

                    <Link href="/settings" className="btn-primary mt-5 inline-flex rounded-lg px-4 py-2">
                        Back to Settings
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-surface text-app min-h-screen">
            {/* Header */}
            <div className="bg-surface border-app sticky top-0 z-40 flex h-16 items-center justify-between border-b px-3 md:px-8">
                <div className="flex items-center gap-1 md:gap-2">
                    <Link href="/settings" className="bg-app border-app hover-app text-app rounded-xl border p-2">
                        <ArrowLeft size={20} />
                    </Link>

                    <h1 className="text-app text-sm font-bold">Integrations</h1>
                </div>

                {/* <div className="flex gap-1 text-sm md:gap-2">
                    <p className="flex items-center gap-1 text-xs">
                        <span className="text-sm text-blue-500">●</span>
                        15 Available
                    </p>
                </div> */}
            </div>

            {/* Tabs */}
            <div className="bg-surface border-app sticky top-16 z-40 flex h-11 items-center gap-2 overflow-x-auto overflow-y-hidden border-b px-1 md:px-8">
                {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = active === tab.id;

                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActive(tab.id)}
                            className={`relative flex h-11 min-w-max items-center justify-center gap-2 border-b-2 px-5 text-sm font-medium whitespace-nowrap transition-all duration-200 ${isActive ? 'border-blue-600 bg-blue-500/10 text-blue-600 dark:text-blue-400' : 'text-app hover-app border-transparent'} `}
                        >
                            <Icon size={16} />
                            <span>{tab.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* Content */}
            <main className="px-3 py-6 md:px-8">
                {active == 'market-places' && <MarketPlaces canAdd={canAdd} canEdit={canEdit} canDelete={canDelete} />}

                {active == 'websites' && <Websites canAdd={canAdd} canEdit={canEdit} canDelete={canDelete} />}

                {active == 'meta' && <Meta canAdd={canAdd} canEdit={canEdit} canDelete={canDelete} />}

                {active == 'google' && <Google canAdd={canAdd} canEdit={canEdit} canDelete={canDelete} />}

                {active == 'webhook-api' && <WebhookApi canAdd={canAdd} canEdit={canEdit} canDelete={canDelete} />}
            </main>
        </div>
    );
}
