
'use client';

import React, { useState } from 'react';
import {
    X,
    CheckCircle2,
    RefreshCw,
    Unplug,
    ShieldCheck,
    ArrowDownToLine,
    ArrowLeftRight,
    Clock,
    Settings2,
    Link2,
} from 'lucide-react';

export default function MarketPlaces({
    canAdd = false,
    canEdit = false,
    canDelete = false,
}) {
    const [activeModal, setActiveModal] = useState(null);
    const [connections, setConnections] = useState({});
    const [forms, setForms] = useState({
        indiamart: { sellerId: '', apiKey: '', apiType: 'pull' },
        tradeindia: { userId: '', profileId: '', apiKey: '' },
        justdial: { mobile: '', apiKey: '' },
    });

    const marketplaces = [
        {
            id: 'indiamart',
            name: 'IndiaMART',
            description: 'Connect your IndiaMART seller account and automatically receive buyer inquiries.',
            logo: '/logos/indiamart.png',
            fields: [
                { key: 'sellerId', label: 'Seller ID', placeholder: 'Enter Seller ID' },
                { key: 'apiKey', label: 'API Key', placeholder: 'Enter API Key', password: true },
            ],
        },
        {
            id: 'tradeindia',
            name: 'TradeIndia',
            description: 'Sync your TradeIndia buyer inquiries directly into your CRM workspace.',
            logo: '/logos/tradeindia.png',
            fields: [
                { key: 'userId', label: 'User ID', placeholder: 'Enter TradeIndia User ID' },
                { key: 'profileId', label: 'Profile ID', placeholder: 'Enter Profile ID' },
                { key: 'apiKey', label: 'API Key', placeholder: 'Enter API Key', password: true },
            ],
        },
        {
            id: 'justdial',
            name: 'Justdial',
            description: 'Receive customer calls and business inquiries from your Justdial listing.',
            logo: '/logos/justdial.png',
            fields: [
                { key: 'mobile', label: 'Registered Mobile Number', placeholder: 'Enter registered mobile number' },
                { key: 'apiKey', label: 'API Key / Access Token', placeholder: 'Enter API Key', password: true },
            ],
        },
        // {
        //     id: 'inquirybazaar',
        //     name: 'InquiryBazaar',
        //     description: 'Connect InquiryBazaar and automatically receive new inquiries.',
        //     logo: '/logos/logocheck.png',
        // },
    ];

    const updateForm = (id, key, value) => {
        setForms((prev) => ({
            ...prev,
            [id]: { ...prev[id], [key]: value },
        }));
    };

    const handleConnect = (marketplace) => {
        if (connections[marketplace.id]?.connected ? !canEdit : !canAdd) return;

        const form = forms[marketplace.id];
        const isValid = marketplace.fields.every((field) => form[field.key]?.trim());

        if (!isValid) return;

        // UI demonstration only. No real API connection.
        setConnections((prev) => ({
            ...prev,
            [marketplace.id]: {
                connected: true,
                lastSync: 'Not synced yet',
            },
        }));

        setActiveModal(null);
    };

    const handleDisconnect = (id) => {
        if (!canDelete) return;

        setConnections((prev) => ({
            ...prev,
            [id]: { connected: false, lastSync: null },
        }));

        setActiveModal(null);
    };

    const handleSync = (id) => {
        if (!canEdit) return;

        // UI demonstration only.
        setConnections((prev) => ({
            ...prev,
            [id]: {
                ...prev[id],
                lastSync: 'Just now (Demo)',
            },
        }));
    };

    return (
        <div className="space-y-5">
            <div>
                <h2 className="text-app text-base font-semibold">Market Places</h2>
                <p className="text-muted mt-1 text-xs">
                    Connect your marketplace accounts and manage customer inquiries from one place.
                </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {marketplaces.map((marketplace) => {
                    const isConnected = connections[marketplace.id]?.connected;

                    return (
                        <div
                            key={marketplace.id}
                            className="bg-app border-app rounded-2xl border p-5 transition-all hover:border-blue-500/40 hover:shadow-lg"
                        >
                            <div className="flex items-start justify-between gap-3">
                                <div className="flex min-w-0 items-center gap-3">
                                    <div className="border-app bg-surface flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border">
                                        <img
                                            src={marketplace.logo}
                                            alt={`${marketplace.name} logo`}
                                            className="h-8 w-8 object-contain"
                                        />
                                    </div>

                                    <div className="min-w-0">
                                        <h3 className="text-app text-sm font-semibold">
                                            {marketplace.name}
                                        </h3>

                                        <div className="mt-1 flex items-center gap-1.5">
                                            <span className={`h-1.5 w-1.5 rounded-full ${isConnected ? 'bg-green-500' : 'bg-gray-400'
                                                }`} />
                                            <span className={`text-[11px] ${isConnected ? 'text-green-500' : 'text-muted'
                                                }`}>
                                                {isConnected ? 'Connected' : 'Not Connected'}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {isConnected && (
                                    <CheckCircle2 size={18} className="shrink-0 text-green-500" />
                                )}
                            </div>

                            <p className="text-muted mt-4 min-h-[60px] text-xs leading-5">
                                {marketplace.description}
                            </p>

                            {isConnected && (
                                <div className="bg-surface mt-3 space-y-2 rounded-lg p-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-muted text-[11px]">Connection Status</span>
                                        <span className="text-green-500 text-[11px] font-medium">Active</span>
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <span className="text-muted text-[11px]">Last Sync</span>
                                        <span className="text-app text-[11px]">
                                            {connections[marketplace.id]?.lastSync}
                                        </span>
                                    </div>
                                </div>
                            )}

                            <div className="mt-5 flex gap-2">
                                <button
                                    onClick={() => setActiveModal(marketplace.id)}
                                    disabled={
                                        isConnected
                                            ? !canEdit && !canDelete
                                            : !canAdd
                                    }
                                    className="flex h-9 flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 text-xs font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {isConnected ? (
                                        <>
                                            <Settings2 size={14} />
                                            Manage
                                        </>
                                    ) : (
                                        <>
                                            <Link2 size={14} />
                                            Connect
                                        </>
                                    )}
                                </button>

                                {isConnected && (
                                    <button
                                        onClick={() => handleSync(marketplace.id)}
                                        disabled={!canEdit}
                                        title="Sync now"
                                        className="border-app text-muted hover-app flex h-9 w-10 items-center justify-center rounded-lg border disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        <RefreshCw size={15} />
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            {activeModal && (() => {
                const marketplace = marketplaces.find((item) => item.id === activeModal);
                const isConnected = connections[activeModal]?.connected;
                const isEditable = isConnected ? canEdit : canAdd;

                return (
                    <div
                        className="bg-black/50 fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4"
                        onClick={() => setActiveModal(null)}
                    >
                        <div
                            className="bg-card border-app my-auto w-full max-w-lg rounded-2xl border shadow-2xl"
                            onClick={(e) => e.stopPropagation()}
                        >

                            <div className="border-app flex items-center justify-between border-b p-5">
                                <div className="flex items-center gap-3">
                                    <img
                                        src={marketplace.logo}
                                        alt={`${marketplace.name} logo`}
                                        className="h-10 w-10 object-contain"
                                    />
                                    <div>
                                        <h3 className="text-app text-sm font-semibold">
                                            {marketplace.name} Integration
                                        </h3>
                                        <p className="text-muted text-xs">
                                            Configure your marketplace connection
                                        </p>
                                    </div>
                                </div>

                                <button
                                    onClick={() => setActiveModal(null)}
                                    className="text-muted hover-app rounded-lg p-2"
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            <div className="space-y-5 p-5">
                                {isConnected && (
                                    <div className="flex items-center gap-2 rounded-lg bg-green-500/10 p-3 text-green-600">
                                        <CheckCircle2 size={17} />
                                        <span className="text-xs font-medium">
                                            {marketplace.name} is connected
                                        </span>
                                    </div>
                                )}

                                {marketplace.id === 'indiamart' && (
                                    <div>
                                        <label className="text-app mb-2 block text-xs font-medium">
                                            Integration Type
                                        </label>

                                        <div className="grid grid-cols-2 gap-3">
                                            {[
                                                { value: 'pull', label: 'Pull API', sub: 'Fetch inquiries', icon: ArrowDownToLine },
                                                { value: 'push', label: 'Push API', sub: 'Receive inquiries', icon: ArrowLeftRight },
                                            ].map((option) => {
                                                const Icon = option.icon;
                                                const selected = forms.indiamart.apiType === option.value;

                                                return (
                                                    <button
                                                        key={option.value}
                                                        disabled={!isEditable}
                                                        onClick={() => updateForm('indiamart', 'apiType', option.value)}
                                                        className={`flex items-center gap-2 rounded-xl border p-3 text-left disabled:cursor-not-allowed ${selected
                                                            ? 'border-blue-500 bg-blue-500/10'
                                                            : 'border-app'
                                                            }`}
                                                    >
                                                        <Icon size={18} className="text-blue-500" />
                                                        <div>
                                                            <p className="text-app text-xs font-semibold">{option.label}</p>
                                                            <p className="text-muted text-[10px]">{option.sub}</p>
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}

                                {marketplace.fields.map((field) => (
                                    <div key={field.key}>
                                        <label className="text-app mb-2 block text-xs font-medium">
                                            {field.label}
                                        </label>
                                        <input
                                            type={field.password ? 'password' : 'text'}
                                            value={forms[activeModal][field.key]}
                                            disabled={!isEditable}
                                            onChange={(e) => updateForm(activeModal, field.key, e.target.value)}
                                            placeholder={field.placeholder}
                                            className="bg-app border-app text-app h-10 w-full rounded-lg border px-3 text-xs outline-none focus:border-blue-500 disabled:opacity-60"
                                        />
                                    </div>
                                ))}

                                <div className="bg-surface rounded-xl p-3">
                                    <div className="flex items-start gap-2">
                                        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-blue-500" />
                                        <p className="text-muted text-[11px] leading-5">
                                            Your marketplace credentials will be securely stored in your CRM.
                                            Never share your API key with anyone.
                                        </p>
                                    </div>
                                </div>

                                <div className="flex flex-col gap-2 pt-1">
                                    {isEditable && (
                                        <button
                                            onClick={() => handleConnect(marketplace)}
                                            disabled={!marketplace.fields.every(
                                                (field) => forms[activeModal][field.key]?.trim()
                                            )}
                                            className="h-10 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            {isConnected ? 'Save Configuration' : 'Connect Account'}
                                        </button>
                                    )}

                                    {isConnected && canDelete && (
                                        <button
                                            onClick={() => handleDisconnect(activeModal)}
                                            className="flex h-10 items-center justify-center gap-2 rounded-lg border border-red-500/30 text-xs font-medium text-red-500 hover:bg-red-500/10"
                                        >
                                            <Unplug size={15} />
                                            Disconnect Account
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}
        </div>
    );
}
