
// src/components/user/integrations/Meta.jsx

'use client';

import React, { useEffect, useState } from 'react';
import axios from 'axios';

export default function Meta({
    canAdd = false,
    canEdit = false,
    canDelete = false,
}) {
    const [loading, setLoading] = useState(true);
    const [connected, setConnected] = useState(false);

    const [integration, setIntegration] = useState(null);

    const [pages, setPages] = useState([]);
    const [adAccounts, setAdAccounts] = useState([]);

    const [loadingAssets, setLoadingAssets] = useState(false);
    const [selectingAssets, setSelectingAssets] = useState(false);

    // CONNECT FACEBOOK
    const handleConnect = () => {
        if (!canAdd) return;

        window.location.href = '/api/user/meta/connect';
    };

    // RECONNECT FACEBOOK
    const handleReconnect = () => {
        if (!canEdit) return;

        window.location.href = '/api/user/meta/connect';
    };

    // CHECK META STATUS
    const checkStatus = async () => {
        try {
            setLoading(true);

            const { data } = await axios.get('/api/user/meta/status', {
                withCredentials: true,
            });

            if (data.success) {
                setConnected(data.connected);
                setIntegration(data.integration);
            }
        } catch (error) {
            console.error('Meta status error:', error);
        } finally {
            setLoading(false);
        }
    };

    // FETCH META PAGES + AD ACCOUNTS
    const fetchAssets = async () => {
        try {
            setLoadingAssets(true);

            const { data } = await axios.get('/api/user/meta/assets', {
                withCredentials: true,
            });

            if (!data.success) {
                throw new Error(data.message || 'Failed to fetch Meta assets');
            }

            setPages(data.assets?.pages || []);
            setAdAccounts(data.assets?.adAccounts || []);
        } catch (error) {
            console.error('Fetch Meta assets error:', error);
        } finally {
            setLoadingAssets(false);
        }
    };

    // SELECT PAGE + AD ACCOUNT
    const handleSelectAssets = async (pageId, adAccountId = null) => {
        if (!canEdit) return;

        try {
            setSelectingAssets(true);

            const { data } = await axios.post(
                '/api/user/meta/assets/select',
                {
                    pageId,
                    adAccountId,
                },
                {
                    withCredentials: true,
                }
            );

            if (!data.success) {
                throw new Error(
                    data.message || 'Failed to connect Meta assets'
                );
            }

            await checkStatus();
        } catch (error) {
            console.error('Select Meta assets error:', error);
        } finally {
            setSelectingAssets(false);
        }
    };

    // INITIAL STATUS
    useEffect(() => {
        checkStatus();
    }, []);

    // FETCH ASSETS AFTER META CONNECTION
    useEffect(() => {
        if (connected && !integration?.metadata?.pageId) {
            fetchAssets();
        }
    }, [connected, integration]);

    // LOADING
    if (loading) {
        return (
            <div className="space-y-5">
                <div>
                    <h2 className="text-app text-base font-semibold">
                        Meta
                    </h2>

                    <p className="text-muted mt-1 text-xs">
                        Checking Meta connection...
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-5">

            {/* HEADER */}
            <div>
                <h2 className="text-app text-base font-semibold">
                    Meta
                </h2>

                <p className="text-muted mt-1 text-xs">
                    Connect your Meta accounts to manage Facebook leads and
                    conversations.
                </p>
            </div>

            {/* META CARD */}
            <div className="max-w-xl">
                <div className="group bg-app border-app rounded-2xl border p-5 transition-all duration-200 hover:border-blue-500/40 hover:shadow-lg">

                    {/* HEADER */}
                    <div className="flex items-start justify-between gap-4">
                        <div className="flex min-w-0 items-center gap-3">
                            <div className="border-app bg-surface flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border">
                                <img
                                    src="/logos/facebook.png"
                                    alt="Facebook logo"
                                    className="h-8 w-8 object-contain"
                                />
                            </div>

                            <div className="min-w-0">
                                <h3 className="text-app text-sm font-semibold">
                                    Facebook
                                </h3>

                                <div className="mt-1 flex items-center gap-1.5">
                                    <span
                                        className={`h-1.5 w-1.5 rounded-full ${connected
                                                ? 'bg-emerald-500'
                                                : 'bg-blue-500'
                                            }`}
                                    />

                                    <span className="text-muted text-[11px]">
                                        {connected ? 'Connected' : 'Available'}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* DESCRIPTION */}
                    <p className="text-muted mt-4 text-xs leading-5">
                        Connect Facebook to receive leads from your business
                        pages.
                    </p>

                    {/* NOT CONNECTED */}
                    {!connected && (
                        <div className="mt-5">
                            {canAdd ? (
                                <button
                                    onClick={handleConnect}
                                    className="h-9 w-full cursor-pointer rounded-lg bg-blue-600 text-xs font-medium text-white transition-colors hover:bg-blue-700"
                                >
                                    Connect Facebook
                                </button>
                            ) : (
                                <p className="rounded-lg bg-gray-500/5 p-3 text-xs text-muted">
                                    You have view-only access. Contact your
                                    administrator to connect Facebook.
                                </p>
                            )}
                        </div>
                    )}

                    {/* CONNECTED */}
                    {connected && (
                        <div className="mt-5 space-y-3">

                            {/* SELECTED PAGE */}
                            {integration?.metadata?.pageId ? (
                                <div className="border-app rounded-lg border p-3">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className="text-muted text-xs">
                                                Connected Page
                                            </p>

                                            <p className="text-app mt-1 text-sm font-medium">
                                                {integration?.metadata?.pageName ||
                                                    'Facebook Page'}
                                            </p>

                                            <p className="text-muted mt-1 text-[10px]">
                                                Page ID:{' '}
                                                {integration?.metadata?.pageId}
                                            </p>
                                        </div>

                                        <span className="rounded-full bg-emerald-500/10 px-2 py-1 text-[10px] text-emerald-500">
                                            Active
                                        </span>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-3">

                                    {/* LOADING ASSETS */}
                                    {loadingAssets && (
                                        <div className="text-muted text-xs">
                                            Loading Facebook Pages and Ad
                                            Accounts...
                                        </div>
                                    )}

                                    {/* PAGE SELECTION */}
                                    {!loadingAssets && pages.length > 0 && (
                                        <div className="space-y-2">
                                            <p className="text-app text-xs font-medium">
                                                Select Facebook Page
                                            </p>

                                            {canEdit ? (
                                                pages.map((page) => (
                                                    <button
                                                        key={page.id}
                                                        disabled={selectingAssets}
                                                        onClick={() =>
                                                            handleSelectAssets(
                                                                page.id,
                                                                adAccounts?.[0]?.id ||
                                                                null
                                                            )
                                                        }
                                                        className="border-app flex w-full items-center justify-between rounded-lg border p-3 text-left transition-colors hover:border-blue-500/50 disabled:opacity-50"
                                                    >
                                                        <div>
                                                            <p className="text-app text-sm font-medium">
                                                                {page.name}
                                                            </p>

                                                            <p className="text-muted mt-1 text-[10px]">
                                                                {page.id}
                                                            </p>
                                                        </div>

                                                        <span className="text-xs text-blue-500">
                                                            {selectingAssets
                                                                ? 'Connecting...'
                                                                : 'Select'}
                                                        </span>
                                                    </button>
                                                ))
                                            ) : (
                                                <>
                                                    {pages.map((page) => (
                                                        <div
                                                            key={page.id}
                                                            className="border-app flex w-full items-center justify-between rounded-lg border p-3"
                                                        >
                                                            <div>
                                                                <p className="text-app text-sm font-medium">
                                                                    {page.name}
                                                                </p>

                                                                <p className="text-muted mt-1 text-[10px]">
                                                                    {page.id}
                                                                </p>
                                                            </div>

                                                            <span className="text-muted text-xs">
                                                                View only
                                                            </span>
                                                        </div>
                                                    ))}
                                                </>
                                            )}
                                        </div>
                                    )}

                                    {/* NO PAGES */}
                                    {!loadingAssets && pages.length === 0 && (
                                        <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-3">
                                            <p className="text-xs text-red-500">
                                                No Facebook Pages found.
                                            </p>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* AD ACCOUNT */}
                            {integration?.metadata?.adAccountId && (
                                <div className="border-app rounded-lg border p-3">
                                    <p className="text-muted text-xs">
                                        Connected Ad Account
                                    </p>

                                    <p className="text-app mt-1 text-sm font-medium">
                                        {integration?.metadata?.adAccountName ||
                                            integration?.metadata?.adAccountId}
                                    </p>
                                </div>
                            )}

                            {/* LEAD WEBHOOK STATUS */}
                            {integration?.metadata?.leadgenSubscribed && (
                                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className="text-muted text-xs">
                                                Facebook Lead Webhook
                                            </p>

                                            <p className="mt-1 text-sm font-medium text-emerald-500">
                                                Lead capture enabled
                                            </p>
                                        </div>

                                        <span className="rounded-full bg-emerald-500/10 px-2 py-1 text-[10px] text-emerald-500">
                                            Active
                                        </span>
                                    </div>
                                </div>
                            )}

                            {/* RECONNECT */}
                            {canEdit && (
                                <button
                                    onClick={handleReconnect}
                                    className="h-9 w-full cursor-pointer rounded-lg bg-gray-600 text-xs font-medium text-white transition-colors hover:bg-gray-700"
                                >
                                    Reconnect
                                </button>
                            )}

                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
