
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';

import {
    Mail,
    Menu,
    Loader2,
    RefreshCw,
    ShieldCheck,
    AlertCircle,
    ArrowLeft,
} from 'lucide-react';

import EmailSidebar from './components/EmailSidebar';
import EmailToolbar from './components/EmailToolbar';
import EmailList from './components/EmailList';
import EmailDetail from './components/EmailDetail';
import ComposeEmail from './components/ComposeEmail';

export default function Email() {
    const [activeFolder, setActiveFolder] = useState('inbox');

    const [emails, setEmails] = useState([]);
    const [selectedEmail, setSelectedEmail] = useState(null);

    const [search, setSearch] = useState('');

    const [connected, setConnected] = useState(false);
    const [accountEmail, setAccountEmail] = useState('');

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);

    const [nextPageToken, setNextPageToken] = useState(null);
    const [pageTokens, setPageTokens] = useState([null]);
    const [currentPage, setCurrentPage] = useState(1);

    const [total, setTotal] = useState(0);

    const [showCompose, setShowCompose] = useState(false);
    const [replyEmail, setReplyEmail] = useState(null);
    const [forwardEmail, setForwardEmail] = useState(null);

    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

    const [error, setError] = useState('');

    const searchTimeout = useRef(null);

    const fetchEmails = useCallback(async ({
        folder = activeFolder,
        searchValue = search,
        pageToken = null,
        append = false,
        isRefresh = false,
    } = {}) => {
        try {
            if (append) {
                setLoadingMore(true);
            } else if (isRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError('');

            const response = await axios.get('/api/user/email', {
                params: {
                    folder,
                    search: searchValue,
                    ...(pageToken ? { pageToken } : {}),
                },
            });

            const data = response.data;

            if (!data.success) {
                throw new Error(
                    data.message || 'Unable to fetch emails'
                );
            }

            if (data.connected === false) {
                setConnected(false);
                setEmails([]);
                setAccountEmail('');
                return;
            }

            setConnected(true);
            setAccountEmail(data.account?.email || '');

            setEmails((previous) =>
                append
                    ? [...previous, ...(data.messages || [])]
                    : data.messages || []
            );

            setNextPageToken(data.nextPageToken || null);

            setTotal(data.resultSizeEstimate || 0);
        } catch (err) {
            console.error('FETCH EMAILS ERROR:', err);

            const message =
                err.response?.data?.message ||
                err.message ||
                'Failed to load emails';

            setError(message);

            if (
                err.response?.status === 401 ||
                message.toLowerCase().includes('not connected')
            ) {
                setConnected(false);
            } else {
                toast.error(message);
            }
        } finally {
            setLoading(false);
            setRefreshing(false);
            setLoadingMore(false);
        }
    }, [activeFolder, search]);

    // Initial fetch and folder/search changes.
    useEffect(() => {
        fetchEmails({
            folder: activeFolder,
            searchValue: search,
        });
    }, [activeFolder, fetchEmails, search]);

    // Gmail OAuth callback status.
    useEffect(() => {
        const url = new URL(window.location.href);
        const gmailStatus = url.searchParams.get('gmail');

        if (gmailStatus === 'connected') {
            toast.success('Gmail connected successfully');
            url.searchParams.delete('gmail');
            url.searchParams.delete('message');

            window.history.replaceState({}, '', url.pathname);
            fetchEmails({ folder: activeFolder, searchValue: search });
        }

        if (gmailStatus === 'error') {
            toast.error(
                url.searchParams.get('message') ||
                'Gmail connection failed'
            );

            url.searchParams.delete('gmail');
            url.searchParams.delete('message');

            window.history.replaceState({}, '', url.pathname);
        }
    }, []);

    // Clean up search timeout.
    useEffect(() => {
        return () => {
            if (searchTimeout.current) {
                clearTimeout(searchTimeout.current);
            }
        };
    }, []);

    const handleSearch = (value) => {
        setSearch(value);
        setCurrentPage(1);
        setPageTokens([null]);
    };

    const handleFolderChange = (folder) => {
        setActiveFolder(folder);
        setSelectedEmail(null);
        setCurrentPage(1);
        setPageTokens([null]);
        setNextPageToken(null);
    };

    const handleNextPage = async () => {
        if (!nextPageToken || loadingMore) return;

        const nextTokens = [...pageTokens, nextPageToken];

        setPageTokens(nextTokens);
        setCurrentPage((previous) => previous + 1);

        await fetchEmails({
            folder: activeFolder,
            searchValue: search,
            pageToken: nextPageToken,
        });
    };

    const handlePreviousPage = async () => {
        if (currentPage <= 1) return;

        const previousTokens = pageTokens.slice(0, -1);
        const previousToken =
            previousTokens[previousTokens.length - 1] || null;

        setPageTokens(previousTokens);
        setCurrentPage((previous) => previous - 1);

        await fetchEmails({
            folder: activeFolder,
            searchValue: search,
            pageToken: previousToken,
        });
    };

    const handleOpenEmail = (email) => {
        setSelectedEmail(email);
    };

    const handleStar = async (email, shouldStar) => {
        try {
            await axios.post('/api/user/email/action', {
                id: email.id,
                action: shouldStar ? 'star' : 'unstar',
            });

            setEmails((previous) =>
                previous.map((item) =>
                    item.id === email.id
                        ? { ...item, isStarred: shouldStar }
                        : item
                )
            );
        } catch (err) {
            toast.error(
                err.response?.data?.message ||
                'Unable to update star'
            );
        }
    };

    const handleEmailAction = async (action, email) => {
        setSelectedEmail(null);

        setEmails((previous) =>
            previous.filter((item) => item.id !== email.id)
        );

        await fetchEmails({
            folder: activeFolder,
            searchValue: search,
        });
    };

    const handleCompose = () => {
        setReplyEmail(null);
        setForwardEmail(null);
        setShowCompose(true);
    };

    const handleReply = (email) => {
        setReplyEmail(email);
        setForwardEmail(null);
        setShowCompose(true);
    };

    const handleForward = (email) => {
        setForwardEmail(email);
        setReplyEmail(null);
        setShowCompose(true);
    };

    const handleSent = async () => {
        setShowCompose(false);
        setReplyEmail(null);
        setForwardEmail(null);

        if (activeFolder === 'sent') {
            await fetchEmails({
                folder: 'sent',
                searchValue: search,
            });
        }
    };

    const handleConnectGmail = () => {
        window.location.assign('/api/user/email/google/connect');
    };

    const handleRefresh = () => {
        fetchEmails({
            folder: activeFolder,
            searchValue: search,
            isRefresh: true,
        });
    };

    return (
        <div className="bg-app flex h-full min-h-0 overflow-hidden">

            {/* Sidebar */}
            <EmailSidebar
                activeFolder={activeFolder}
                onFolderChange={handleFolderChange}
                onCompose={handleCompose}
                accountEmail={accountEmail}
                connected={connected}
                unreadCount={emails.filter((email) => email.isUnread).length}
                sidebarOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
                collapsed={sidebarCollapsed}
                onToggleCollapse={() => setSidebarCollapsed((previous) => !previous)}
            />

            {/* Main content */}
            <main className="flex min-w-0 flex-1 flex-col overflow-hidden">

                {/* Main header */}
                <div className="border-app bg-app flex h-16 shrink-0 items-center justify-between border-b px-4 md:px-5">

                    <div className="flex min-w-0 items-center gap-3">

                        <button
                            onClick={() => setSidebarOpen(true)}
                            className="hover-app rounded-lg p-2 lg:hidden"
                        >
                            <Menu size={20} />
                        </button>

                        {selectedEmail && (
                            <button
                                onClick={() => setSelectedEmail(null)}
                                className="hover-app rounded-lg p-2"
                                title="Back to emails"
                            >
                                <ArrowLeft size={18} />
                            </button>
                        )}

                        <h1 className="text-app truncate text-lg font-bold">
                            {selectedEmail
                                ? 'Email Details'
                                : activeFolder.charAt(0).toUpperCase() +
                                activeFolder.slice(1)}
                        </h1>
                    </div>

                    <button
                        onClick={handleRefresh}
                        disabled={refreshing || loading}
                        className="hover-app text-muted rounded-lg p-2 disabled:opacity-50"
                        title="Refresh"
                    >
                        <RefreshCw
                            size={18}
                            className={refreshing ? 'animate-spin' : ''}
                        />
                    </button>
                </div>

                {!connected && !loading ? (
                    <div className="flex flex-1 items-center justify-center p-5">

                        <div className="bg-card border-app w-full max-w-lg rounded-2xl border p-8 text-center">

                            <div className="bg-primary/10 text-primary mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl">
                                <Mail size={32} />
                            </div>

                            <h2 className="text-app text-xl font-bold">
                                Connect your Gmail
                            </h2>

                            <p className="text-muted mt-3 text-sm leading-6">
                                Connect your personal Gmail account to
                                send and receive emails directly from
                                your CRM.
                            </p>

                            <button
                                onClick={handleConnectGmail}
                                className="btn-primary mt-6 inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold"
                            >
                                <ShieldCheck size={18} />
                                Connect Gmail
                            </button>

                            {error && (
                                <p className="text-red-500 mt-4 flex items-center justify-center gap-2 text-xs">
                                    <AlertCircle size={15} />
                                    {error}
                                </p>
                            )}
                        </div>
                    </div>
                ) : (
                    <>
                        {!selectedEmail && (
                            <EmailToolbar
                                search={search}
                                onSearchChange={handleSearch}
                                onRefresh={handleRefresh}
                                refreshing={refreshing}
                                total={total}
                                currentPage={currentPage}
                                hasNextPage={!!nextPageToken}
                                onPreviousPage={handlePreviousPage}
                                onNextPage={handleNextPage}
                                loading={loading}
                            />
                        )}

                        <div className="min-h-0 flex-1 overflow-y-auto">

                            {selectedEmail ? (
                                <EmailDetail
                                    emailId={selectedEmail.id}
                                    onBack={() => setSelectedEmail(null)}
                                    onReply={handleReply}
                                    onForward={handleForward}
                                    onAction={handleEmailAction}
                                />
                            ) : (
                                <EmailList
                                    emails={emails}
                                    loading={loading}
                                    refreshing={refreshing}
                                    hasMore={!!nextPageToken}
                                    loadingMore={loadingMore}
                                    onOpen={handleOpenEmail}
                                    onStar={handleStar}
                                    onLoadMore={handleNextPage}
                                    onRefresh={handleRefresh}
                                />
                            )}
                        </div>
                    </>
                )}
            </main>

            {/* Compose modal */}
            <ComposeEmail
                isOpen={showCompose}
                onClose={() => {
                    setShowCompose(false);
                    setReplyEmail(null);
                    setForwardEmail(null);
                }}
                replyEmail={replyEmail}
                forwardEmail={forwardEmail}
                onSent={handleSent}
            />
        </div>
    );
}
