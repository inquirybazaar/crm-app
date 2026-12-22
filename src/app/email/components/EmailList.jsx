
'use client';

import {
    Star,
    Mail,
    MailOpen,
    Loader2,
    RefreshCw,
    Inbox,
} from 'lucide-react';

function formatEmailDate(date) {
    if (!date) return '';

    const emailDate = new Date(date);

    if (Number.isNaN(emailDate.getTime())) return '';

    const today = new Date();

    if (emailDate.toDateString() === today.toDateString()) {
        return emailDate.toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
        });
    }

    return emailDate.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
    });
}

function getSenderName(from = '') {
    const match = from.match(/^"?([^"<]+)"?\s*<[^>]+>$/);

    if (match) return match[1].trim();

    return from || 'Unknown sender';
}

export default function EmailList({
    emails = [],
    loading = false,
    refreshing = false,
    hasMore = false,
    loadingMore = false,
    onOpen,
    onStar,
    onLoadMore,
    onRefresh,
}) {
    if (loading) {
        return (
            <div className="flex min-h-[350px] items-center justify-center">
                <Loader2 className="text-muted h-7 w-7 animate-spin" />
            </div>
        );
    }

    if (!emails.length) {
        return (
            <div className="flex min-h-[350px] flex-col items-center justify-center gap-3 p-6 text-center">

                <div className="bg-card rounded-full p-5">
                    <Inbox className="text-muted h-8 w-8" />
                </div>

                <h3 className="text-app text-base font-semibold">
                    No emails found
                </h3>

                <p className="text-muted max-w-sm text-sm">
                    Your emails will appear here when messages are available.
                </p>

                <button
                    onClick={onRefresh}
                    disabled={refreshing}
                    className="hover-app text-app mt-2 flex items-center gap-2 rounded-lg px-4 py-2 text-sm"
                >
                    <RefreshCw
                        size={16}
                        className={refreshing ? 'animate-spin' : ''}
                    />
                    Refresh
                </button>
            </div>
        );
    }

    return (
        <div className="flex flex-col">

            <div className="divide-y divide-app">

                {emails.map((email) => {
                    const sender = getSenderName(email.from);

                    return (
                        <div
                            key={email.id}
                            className={`group border-app hover-app flex cursor-pointer items-start gap-3 border-b px-4 py-4 transition-colors ${email.isUnread
                                    ? 'bg-card'
                                    : ''
                                }`}
                            onClick={() => onOpen?.(email)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(event) => {
                                if (
                                    event.key === 'Enter' ||
                                    event.key === ' '
                                ) {
                                    event.preventDefault();
                                    onOpen?.(email);
                                }
                            }}
                        >

                            {/* Star */}
                            <button
                                type="button"
                                onClick={(event) => {
                                    event.stopPropagation();

                                    onStar?.(
                                        email,
                                        !email.isStarred
                                    );
                                }}
                                className="text-muted hover:text-yellow-400 mt-1 shrink-0 rounded p-1"
                                title={
                                    email.isStarred
                                        ? 'Remove star'
                                        : 'Add star'
                                }
                            >
                                <Star
                                    size={17}
                                    className={
                                        email.isStarred
                                            ? 'fill-yellow-400 text-yellow-400'
                                            : ''
                                    }
                                />
                            </button>

                            {/* Sender and subject */}
                            <div className="min-w-0 flex-1">

                                <div className="flex items-center justify-between gap-3">

                                    <div className="flex min-w-0 items-center gap-2">

                                        <span
                                            className={`truncate text-sm ${email.isUnread
                                                    ? 'text-app font-bold'
                                                    : 'text-app font-medium'
                                                }`}
                                        >
                                            {sender}
                                        </span>

                                        {email.isUnread && (
                                            <span className="h-2 w-2 shrink-0 rounded-full bg-blue-500" />
                                        )}
                                    </div>

                                    <span className="text-muted shrink-0 text-xs">
                                        {formatEmailDate(email.date)}
                                    </span>
                                </div>

                                <p
                                    className={`mt-1 truncate text-sm ${email.isUnread
                                            ? 'text-app font-semibold'
                                            : 'text-muted font-medium'
                                        }`}
                                >
                                    {email.subject || '(No Subject)'}
                                </p>

                                <p className="text-muted mt-1 line-clamp-2 text-xs leading-5">
                                    {email.snippet || 'No preview available'}
                                </p>
                            </div>

                            {/* Read indicator */}
                            <div className="text-muted mt-1 hidden shrink-0 sm:block">
                                {email.isUnread ? (
                                    <Mail size={16} />
                                ) : (
                                    <MailOpen size={16} />
                                )}
                            </div>
                        </div>
                    );
                })}

            </div>

            {/* Pagination */}
            {hasMore && (
                <div className="flex justify-center p-5">

                    <button
                        onClick={onLoadMore}
                        disabled={loadingMore}
                        className="border-app hover-app text-app flex items-center gap-2 rounded-lg border px-5 py-2.5 text-sm font-medium disabled:opacity-50"
                    >
                        {loadingMore ? (
                            <>
                                <Loader2
                                    size={16}
                                    className="animate-spin"
                                />
                                Loading...
                            </>
                        ) : (
                            'Load More Emails'
                        )}
                    </button>
                </div>
            )}
        </div>
    );
}
