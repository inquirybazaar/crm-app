
'use client';

import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import {
    Mail, Search, Plus, Star, Send, FileText, Archive, Trash2,
    Inbox, RefreshCw, MoreHorizontal, ChevronLeft, Settings,
    Menu, X, Loader2, ShieldCheck, CheckCircle2, Sparkles,
    PenLine, MailOpen, AlertCircle
} from 'lucide-react';

const folders = [
    { label: 'Inbox', icon: Inbox },
    { label: 'Starred', icon: Star },
    { label: 'Sent', icon: Send },
    { label: 'Drafts', icon: FileText },
    { label: 'Archived', icon: Archive },
    { label: 'Trash', icon: Trash2 },
];

const folderValues = {
    Inbox: 'inbox',
    Starred: 'starred',
    Sent: 'sent',
    Drafts: 'drafts',
    Archived: 'archived',
    Trash: 'trash',
};

const inputClass =
    'bg-surface border-app text-app placeholder:text-muted w-full rounded-lg border px-3 py-2.5 text-sm outline-none transition focus:border-blue-500';

export default function Email() {
    const [activeFolder, setActiveFolder] = useState('Inbox');
    const [search, setSearch] = useState('');
    const [messages, setMessages] = useState([]);
    const [email, setEmail] = useState('');
    const [connected, setConnected] = useState(false);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [connecting, setConnecting] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [error, setError] = useState('');
    const [showCompose, setShowCompose] = useState(false);
    const [composeLoading, setComposeLoading] = useState(false);
    const [nextPageToken, setNextPageToken] = useState(null);
    const [searchTimeout, setSearchTimeout] = useState(null);

    const [composeData, setComposeData] = useState({
        to: '',
        cc: '',
        bcc: '',
        subject: '',
        message: '',
    });

    const [showCc, setShowCc] = useState(false);
    const [showBcc, setShowBcc] = useState(false);

    const fetchEmails = useCallback(async ({
        showLoader = true,
        pageToken = '',
    } = {}) => {
        try {
            if (showLoader) setLoading(true);
            else setRefreshing(true);

            setError('');

            const { data } = await axios.get('/api/user/email', {
                params: {
                    folder: folderValues[activeFolder],
                    search: search.trim(),
                    pageToken: pageToken || undefined,
                },
            });

            if (!data.success) {
                throw new Error(data.message || 'Unable to load emails');
            }

            setConnected(data.connected);
            setEmail(data.email || '');
            setMessages((prev) =>
                pageToken ? [...prev, ...(data.messages || [])] : data.messages || []
            );
            setNextPageToken(data.nextPageToken || null);
        } catch (err) {
            const status = err.response?.status;

            if (status === 404) {
                setConnected(false);
                setMessages([]);
                setEmail('');
            } else {
                const message =
                    err.response?.data?.message ||
                    err.message ||
                    'Unable to load emails';

                setError(message);

                if (showLoader) {
                    toast.error(message);
                }
            }
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [activeFolder, search]);

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const gmailStatus = params.get('gmail');
        const message = params.get('message');

        if (gmailStatus === 'connected') {
            toast.success('Gmail connected successfully!');
        } else if (gmailStatus === 'error') {
            toast.error(message || 'Unable to connect Gmail');
        }

        if (gmailStatus) {
            window.history.replaceState({}, '', '/email');
        }
    }, []);

    useEffect(() => {
        fetchEmails();

        return () => {
            if (searchTimeout) clearTimeout(searchTimeout);
        };
    }, [activeFolder, fetchEmails]);

    const handleSearch = (value) => {
        setSearch(value);

        if (searchTimeout) clearTimeout(searchTimeout);

        const timeout = setTimeout(() => {
            fetchEmails({ showLoader: true });
        }, 500);

        setSearchTimeout(timeout);
    };

    const connectGmail = async () => {
        try {
            setConnecting(true);

            const { data } = await axios.get(
                '/api/user/email/google/connect'
            );

            if (!data.success || !data.authUrl) {
                throw new Error(data.message || 'Unable to connect Gmail');
            }

            window.location.href = data.authUrl;
        } catch (err) {
            toast.error(
                err.response?.data?.message ||
                err.message ||
                'Unable to connect Gmail'
            );

            setConnecting(false);
        }
    };

    const handleComposeChange = (e) => {
        const { name, value } = e.target;

        setComposeData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleCompose = async (e) => {
        e.preventDefault();

        if (!connected) {
            toast.error('Please connect Gmail first.');
            return;
        }

        toast.error('The Gmail send API has not been implemented yet.');
    };

    const formatDate = (date) => {
        if (!date) return '';

        const parsed = new Date(date);

        if (Number.isNaN(parsed.getTime())) return '';

        const today = new Date();

        if (parsed.toDateString() === today.toDateString()) {
            return parsed.toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
            });
        }

        return parsed.toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
        });
    };

    const getSenderName = (from) => {
        if (!from) return 'Unknown sender';

        const match = from.match(/^"?([^"<]+)"?\s*<?/);

        return match?.[1]?.trim() || from;
    };

    const getSenderEmail = (from) => {
        if (!from) return '';

        const match = from.match(/<([^>]+)>/);

        return match?.[1] || from;
    };

    const loadMore = () => {
        if (nextPageToken) {
            fetchEmails({
                showLoader: false,
                pageToken: nextPageToken,
            });
        }
    };

    return (
        <div className="bg-surface text-app min-h-[calc(100vh-64px)] w-full min-w-0 overflow-x-clip p-3 sm:p-5 lg:p-6">

            {/* HEADER */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-500">
                        <Mail size={23} />
                    </div>

                    <div className="min-w-0">
                        <h1 className="text-xl font-bold sm:text-2xl">Email</h1>
                        <p className="text-muted mt-1 text-xs sm:text-sm">
                            Manage your business emails in one place.
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setShowCompose(true)}
                        className="flex items-center gap-2 rounded-lg bg-blue-500 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-600"
                    >
                        <Plus size={17} />
                        Compose
                    </button>

                    <button
                        type="button"
                        onClick={connectGmail}
                        disabled={connecting}
                        className="flex items-center gap-2 rounded-lg border border-app bg-app px-3 py-2.5 text-sm font-medium transition hover:bg-blue-500/5 disabled:opacity-60"
                    >
                        {connecting ? (
                            <Loader2 size={17} className="animate-spin" />
                        ) : (
                            <Mail size={17} className="text-blue-500" />
                        )}

                        <span className="hidden sm:inline">
                            {connecting ? 'Connecting...' : connected ? 'Reconnect Gmail' : 'Connect Gmail'}
                        </span>
                    </button>
                </div>
            </div>

            {/* MAILBOX */}
            <div className="bg-app border-app flex min-h-[calc(100vh-190px)] min-w-0 flex-col overflow-hidden rounded-2xl border shadow-sm lg:flex-row">

                {sidebarOpen && (
                    <div
                        className="fixed inset-0 z-40 bg-black/40 lg:hidden"
                        onClick={() => setSidebarOpen(false)}
                    />
                )}

                {/* SIDEBAR */}
                <aside
                    className={`border-app fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r bg-app p-4 transition-transform duration-300 lg:relative lg:inset-auto lg:z-auto lg:w-60 lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'
                        }`}
                >
                    <div className="mb-6 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/10 text-blue-500">
                                <Mail size={19} />
                            </div>
                            <span className="font-bold">Mailbox</span>
                        </div>

                        <button
                            type="button"
                            onClick={() => setSidebarOpen(false)}
                            className="text-muted rounded-lg p-2 hover:bg-blue-500/10 lg:hidden"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={() => {
                            setShowCompose(true);
                            setSidebarOpen(false);
                        }}
                        className="mb-6 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-600"
                    >
                        <PenLine size={17} />
                        Compose email
                    </button>

                    <p className="text-muted mb-3 px-3 text-[10px] font-semibold tracking-widest uppercase">
                        Mail folders
                    </p>

                    <nav className="space-y-1">
                        {folders.map(({ label, icon: Icon }) => (
                            <button
                                key={label}
                                type="button"
                                onClick={() => {
                                    setActiveFolder(label);
                                    setSidebarOpen(false);
                                }}
                                className={`flex w-full items-center rounded-lg px-3 py-2.5 text-sm transition ${activeFolder === label
                                        ? 'bg-blue-500/10 font-semibold text-blue-500'
                                        : 'text-muted hover:bg-blue-500/5 hover:text-app'
                                    }`}
                            >
                                <span className="flex items-center gap-3">
                                    <Icon size={17} />
                                    {label}
                                </span>
                            </button>
                        ))}
                    </nav>

                    <div className="mt-auto space-y-3">
                        <div className="border-app rounded-xl border p-3">
                            <div className="mb-2 flex items-center gap-2">
                                <ShieldCheck size={17} className="text-emerald-500" />
                                <span className="text-xs font-semibold">
                                    {connected ? 'Gmail connected' : 'Secure connection'}
                                </span>
                            </div>

                            <p className="text-muted break-all text-[11px] leading-5">
                                {connected
                                    ? email
                                    : 'Connect your Google account to securely manage emails from your CRM.'}
                            </p>
                        </div>

                        <button
                            type="button"
                            className="text-muted hover:text-app flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition hover:bg-blue-500/5"
                        >
                            <Settings size={17} />
                            Email settings
                        </button>
                    </div>
                </aside>

                {/* MAIN CONTENT */}
                <div className="flex min-h-0 min-w-0 flex-1 flex-col">

                    {/* TOOLBAR */}
                    <div className="border-app flex flex-wrap items-center gap-3 border-b p-3 sm:p-4">
                        <button
                            type="button"
                            onClick={() => setSidebarOpen(true)}
                            className="text-muted rounded-lg p-2 transition hover:bg-blue-500/10 lg:hidden"
                        >
                            <Menu size={19} />
                        </button>

                        <div className="relative min-w-0 flex-1">
                            <Search
                                size={17}
                                className="text-muted absolute top-1/2 left-3 -translate-y-1/2"
                            />

                            <input
                                type="search"
                                value={search}
                                onChange={(e) => handleSearch(e.target.value)}
                                placeholder="Search emails..."
                                className="bg-surface border-app text-app placeholder:text-muted w-full rounded-lg border py-2.5 pr-3 pl-10 text-sm outline-none transition focus:border-blue-500"
                            />
                        </div>

                        <button
                            type="button"
                            onClick={() => fetchEmails({ showLoader: false })}
                            disabled={refreshing || loading}
                            className="text-muted rounded-lg p-2.5 transition hover:bg-blue-500/10 hover:text-blue-500 disabled:opacity-50"
                            title="Refresh emails"
                        >
                            <RefreshCw
                                size={17}
                                className={refreshing ? 'animate-spin' : ''}
                            />
                        </button>

                        <button
                            type="button"
                            className="text-muted rounded-lg p-2.5 transition hover:bg-blue-500/10 hover:text-blue-500"
                            title="More options"
                        >
                            <MoreHorizontal size={19} />
                        </button>
                    </div>

                    {/* MAILBOX TITLE */}
                    <div className="border-app flex items-center justify-between gap-3 border-b px-4 py-4 sm:px-6">
                        <div className="min-w-0">
                            <h2 className="text-base font-semibold">{activeFolder}</h2>

                            <p className="text-muted mt-1 truncate text-xs">
                                {connected ? email : 'Your email messages'}
                            </p>
                        </div>

                        <span className="text-muted shrink-0 rounded-lg bg-surface px-3 py-1.5 text-xs">
                            {messages.length} messages
                        </span>
                    </div>

                    {/* EMAIL LIST */}
                    <div className="flex-1">
                        {loading ? (
                            <div className="flex min-h-[400px] flex-col items-center justify-center gap-3">
                                <Loader2 size={30} className="animate-spin text-blue-500" />
                                <p className="text-muted text-sm">Loading your emails...</p>
                            </div>
                        ) : !connected ? (
                            <div className="flex min-h-[450px] flex-col items-center justify-center px-5 py-14 text-center">
                                <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-3xl bg-blue-500/10">
                                    <Mail size={42} className="text-blue-500" />
                                </div>

                                <span className="mb-3 inline-flex items-center gap-2 rounded-full bg-blue-500/10 px-3 py-1.5 text-[11px] font-semibold text-blue-500">
                                    <Sparkles size={13} />
                                    CRM EMAIL INTEGRATION
                                </span>

                                <h2 className="text-xl font-bold sm:text-2xl">
                                    Connect your Gmail account
                                </h2>

                                <p className="text-muted mt-3 max-w-md text-sm leading-6">
                                    Access your inbox, send emails and manage customer conversations directly from your CRM.
                                </p>

                                <button
                                    type="button"
                                    onClick={connectGmail}
                                    disabled={connecting}
                                    className="mt-7 flex items-center gap-3 rounded-xl bg-blue-500 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:opacity-60"
                                >
                                    {connecting
                                        ? <Loader2 size={19} className="animate-spin" />
                                        : <Mail size={19} />}
                                    {connecting ? 'Connecting...' : 'Connect Google Account'}
                                </button>
                            </div>
                        ) : error ? (
                            <div className="flex min-h-[350px] flex-col items-center justify-center px-5 text-center">
                                <AlertCircle size={35} className="mb-3 text-red-500" />
                                <p className="text-sm font-semibold">Unable to load emails</p>
                                <p className="text-muted mt-2 max-w-md text-xs">{error}</p>

                                <button
                                    type="button"
                                    onClick={() => fetchEmails()}
                                    className="mt-4 rounded-lg bg-blue-500 px-4 py-2 text-sm text-white"
                                >
                                    Try again
                                </button>
                            </div>
                        ) : messages.length === 0 ? (
                            <div className="flex min-h-[350px] flex-col items-center justify-center px-5 text-center">
                                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-500/10">
                                    <MailOpen size={30} className="text-blue-500" />
                                </div>

                                <h3 className="font-semibold">No emails found</h3>
                                <p className="text-muted mt-2 text-sm">
                                    {search
                                        ? 'Try a different search.'
                                        : `Your ${activeFolder.toLowerCase()} folder is empty.`}
                                </p>
                            </div>
                        ) : (
                            <div className="divide-y divide-app">
                                {messages.map((message) => (
                                    <div
                                        key={message.id}
                                        className={`group flex cursor-pointer items-start gap-3 px-4 py-4 transition hover:bg-blue-500/5 sm:px-6 ${message.isUnread ? 'bg-blue-500/[0.035]' : ''
                                            }`}
                                    >
                                        <button
                                            type="button"
                                            onClick={(e) => e.stopPropagation()}
                                            className={`mt-1 shrink-0 ${message.isStarred
                                                    ? 'text-yellow-500'
                                                    : 'text-muted hover:text-yellow-500'
                                                }`}
                                            title={message.isStarred ? 'Starred' : 'Not starred'}
                                        >
                                            <Star
                                                size={17}
                                                fill={message.isStarred ? 'currentColor' : 'none'}
                                            />
                                        </button>

                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex min-w-0 items-center gap-2">
                                                    <span className={`truncate text-sm ${message.isUnread ? 'font-bold' : 'font-medium'
                                                        }`}>
                                                        {getSenderName(message.from)}
                                                    </span>

                                                    {message.isUnread && (
                                                        <span className="h-2 w-2 shrink-0 rounded-full bg-blue-500" />
                                                    )}
                                                </div>

                                                <span className="text-muted shrink-0 text-[11px]">
                                                    {formatDate(message.date)}
                                                </span>
                                            </div>

                                            <p className={`mt-1 truncate text-sm ${message.isUnread ? 'font-semibold' : ''
                                                }`}>
                                                {message.subject}
                                            </p>

                                            <p className="text-muted mt-1 line-clamp-1 text-xs">
                                                {message.snippet}
                                            </p>

                                            <p className="text-muted mt-1 truncate text-[10px]">
                                                {getSenderEmail(message.from)}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {connected && nextPageToken && !loading && (
                            <div className="border-app border-t p-4 text-center">
                                <button
                                    type="button"
                                    onClick={loadMore}
                                    disabled={refreshing}
                                    className="rounded-lg border border-app px-5 py-2 text-sm font-medium transition hover:bg-blue-500/5 disabled:opacity-50"
                                >
                                    {refreshing ? 'Loading...' : 'Load more emails'}
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="border-app text-muted border-t px-4 py-3 text-center text-[11px]">
                        {connected
                            ? `Connected securely with ${email}`
                            : 'Connect Gmail to manage your business emails.'}
                    </div>
                </div>
            </div>

            {/* COMPOSE MODAL */}
            {showCompose && (
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3 sm:p-5"
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget) {
                            setShowCompose(false);
                        }
                    }}
                >
                    <div className="bg-app border-app max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border shadow-2xl">
                        <div className="border-app sticky top-0 flex items-center justify-between border-b bg-app px-5 py-4">
                            <div className="flex items-center gap-2">
                                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-500/10 text-blue-500">
                                    <PenLine size={18} />
                                </div>

                                <div>
                                    <h2 className="text-sm font-semibold">New message</h2>
                                    <p className="text-muted text-[10px]">
                                        {connected ? `Sending from ${email}` : 'Gmail is not connected'}
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => setShowCompose(false)}
                                className="text-muted rounded-lg p-2 transition hover:bg-red-500/10 hover:text-red-500"
                            >
                                <X size={19} />
                            </button>
                        </div>

                        <form onSubmit={handleCompose} className="space-y-4 p-5">
                            <div>
                                <div className="flex items-center justify-between">
                                    <label className="text-muted mb-2 block text-xs font-medium">To</label>

                                    <div className="mb-2 flex gap-3">
                                        <button type="button" onClick={() => setShowCc(!showCc)} className="text-muted text-[11px] hover:text-blue-500">Cc</button>
                                        <button type="button" onClick={() => setShowBcc(!showBcc)} className="text-muted text-[11px] hover:text-blue-500">Bcc</button>
                                    </div>
                                </div>

                                <input
                                    type="email"
                                    name="to"
                                    required
                                    value={composeData.to}
                                    onChange={handleComposeChange}
                                    placeholder="recipient@example.com"
                                    className={inputClass}
                                />
                            </div>

                            {showCc && (
                                <div>
                                    <label className="text-muted mb-2 block text-xs font-medium">Cc</label>
                                    <input name="cc" value={composeData.cc} onChange={handleComposeChange} placeholder="CC recipients" className={inputClass} />
                                </div>
                            )}

                            {showBcc && (
                                <div>
                                    <label className="text-muted mb-2 block text-xs font-medium">Bcc</label>
                                    <input name="bcc" value={composeData.bcc} onChange={handleComposeChange} placeholder="BCC recipients" className={inputClass} />
                                </div>
                            )}

                            <div>
                                <label className="text-muted mb-2 block text-xs font-medium">Subject</label>
                                <input
                                    name="subject"
                                    required
                                    value={composeData.subject}
                                    onChange={handleComposeChange}
                                    placeholder="Enter email subject"
                                    className={inputClass}
                                />
                            </div>

                            <div>
                                <label className="text-muted mb-2 block text-xs font-medium">Message</label>
                                <textarea
                                    name="message"
                                    required
                                    rows={9}
                                    value={composeData.message}
                                    onChange={handleComposeChange}
                                    placeholder="Write your message here..."
                                    className={`${inputClass} resize-y`}
                                />
                            </div>

                            <div className="border-app flex flex-wrap items-center justify-end gap-3 border-t pt-4">
                                <button
                                    type="button"
                                    onClick={() => setShowCompose(false)}
                                    className="rounded-lg border border-app px-4 py-2.5 text-sm"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    disabled={!connected || composeLoading}
                                    className="flex items-center gap-2 rounded-lg bg-blue-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    <Send size={16} />
                                    Send email
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
