
'use client';

import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';

import {
    ArrowLeft,
    Reply,
    Forward,
    Star,
    Archive,
    Trash2,
    Paperclip,
    Loader2,
    MoreHorizontal,
    Mail,
} from 'lucide-react';

function formatDate(date) {
    if (!date) return '';

    return new Date(date).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
    });
}

function formatSize(bytes = 0) {
    if (!bytes) return '';

    if (bytes < 1024) return `${bytes} B`;

    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function EmailDetail({
    emailId,
    onBack,
    onReply,
    onForward,
    onAction,
}) {
    const [email, setEmail] = useState(null);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState('');

    const fetchEmail = useCallback(async () => {
        if (!emailId) return;

        try {
            setLoading(true);

            const response = await axios.get(
                `/api/user/email/${encodeURIComponent(emailId)}`
            );

            if (response.data.success) {
                setEmail(response.data.message);
            } else {
                toast.error(
                    response.data.message || 'Unable to open email'
                );
            }
        } catch (error) {
            console.error('FETCH EMAIL DETAIL ERROR:', error);

            toast.error(
                error.response?.data?.message ||
                'Failed to load email'
            );
        } finally {
            setLoading(false);
        }
    }, [emailId]);

    useEffect(() => {
        fetchEmail();
    }, [fetchEmail]);

    const handleAction = async (action) => {
        if (!email?.id || actionLoading) return;

        try {
            setActionLoading(action);

            const response = await axios.post(
                '/api/user/email/action',
                {
                    id: email.id,
                    action,
                }
            );

            if (!response.data.success) {
                throw new Error(
                    response.data.message || 'Action failed'
                );
            }

            if (action === 'star' || action === 'unstar') {
                setEmail((previous) => ({
                    ...previous,
                    isStarred: action === 'star',
                }));

                toast.success(
                    action === 'star'
                        ? 'Email starred'
                        : 'Star removed'
                );
            } else {
                toast.success(
                    response.data.message || 'Email updated'
                );

                onAction?.(action, email);
            }
        } catch (error) {
            console.error('EMAIL DETAIL ACTION ERROR:', error);

            toast.error(
                error.response?.data?.message ||
                error.message ||
                'Unable to update email'
            );
        } finally {
            setActionLoading('');
        }
    };

    if (loading) {
        return (
            <div className="flex min-h-[400px] items-center justify-center">
                <Loader2 className="text-muted h-7 w-7 animate-spin" />
            </div>
        );
    }

    if (!email) {
        return (
            <div className="flex min-h-[400px] flex-col items-center justify-center gap-3">
                <Mail className="text-muted h-10 w-10" />

                <p className="text-muted text-sm">
                    Email could not be loaded.
                </p>

                <button
                    onClick={onBack}
                    className="text-primary text-sm font-medium"
                >
                    Back to inbox
                </button>
            </div>
        );
    }

    return (
        <div className="bg-app flex h-full min-h-0 flex-col">

            {/* Header toolbar */}
            <div className="border-app flex flex-wrap items-center justify-between gap-3 border-b p-4">

                <div className="flex items-center gap-2">
                    <button
                        onClick={onBack}
                        className="hover-app rounded-lg p-2"
                        title="Back"
                    >
                        <ArrowLeft size={19} />
                    </button>

                    <span className="text-app text-sm font-semibold">
                        Email Details
                    </span>
                </div>

                <div className="flex flex-wrap items-center gap-1">

                    <button
                        onClick={() =>
                            handleAction(
                                email.isStarred ? 'unstar' : 'star'
                            )
                        }
                        disabled={!!actionLoading}
                        className="hover-app rounded-lg p-2 disabled:opacity-50"
                        title={email.isStarred ? 'Unstar' : 'Star'}
                    >
                        <Star
                            size={18}
                            className={
                                email.isStarred
                                    ? 'fill-yellow-400 text-yellow-400'
                                    : 'text-muted'
                            }
                        />
                    </button>

                    <button
                        onClick={() => handleAction('archive')}
                        disabled={!!actionLoading}
                        className="hover-app rounded-lg p-2 disabled:opacity-50"
                        title="Archive"
                    >
                        <Archive size={18} />
                    </button>

                    <button
                        onClick={() => handleAction('trash')}
                        disabled={!!actionLoading}
                        className="hover-app rounded-lg p-2 text-red-500 disabled:opacity-50"
                        title="Move to Trash"
                    >
                        <Trash2 size={18} />
                    </button>

                    {actionLoading && (
                        <Loader2
                            size={17}
                            className="text-muted ml-2 animate-spin"
                        />
                    )}
                </div>
            </div>

            {/* Email content */}
            <div className="flex-1 overflow-y-auto p-4 md:p-6">

                <div className="mx-auto max-w-5xl">

                    <h1 className="text-app mb-6 text-xl font-semibold break-words md:text-2xl">
                        {email.subject || '(No Subject)'}
                    </h1>

                    {/* Sender details */}
                    <div className="bg-card border-app rounded-xl border p-4">

                        <div className="flex flex-wrap items-start justify-between gap-4">

                            <div className="min-w-0 flex-1">

                                <p className="text-app break-words text-sm font-semibold">
                                    {email.from || 'Unknown sender'}
                                </p>

                                <p className="text-muted mt-1 break-all text-xs">
                                    To: {email.to || 'Not available'}
                                </p>

                                {email.cc && (
                                    <p className="text-muted mt-1 break-all text-xs">
                                        Cc: {email.cc}
                                    </p>
                                )}

                                {email.bcc && (
                                    <p className="text-muted mt-1 break-all text-xs">
                                        Bcc: {email.bcc}
                                    </p>
                                )}

                                {email.replyTo && (
                                    <p className="text-muted mt-1 break-all text-xs">
                                        Reply-To: {email.replyTo}
                                    </p>
                                )}
                            </div>

                            <p className="text-muted shrink-0 text-xs">
                                {formatDate(email.date)}
                            </p>
                        </div>
                    </div>

                    {/* Message body */}
                    <div className="bg-card border-app mt-5 overflow-hidden rounded-xl border">

                        {email.htmlBody ? (
                            <iframe
                                title="Email content"
                                srcDoc={email.htmlBody}
                                sandbox=""
                                referrerPolicy="no-referrer"
                                className="min-h-[400px] w-full bg-white"
                                style={{ height: '65vh' }}
                            />
                        ) : (
                            <div className="text-app min-h-[300px] p-5">
                                <pre className="font-sans text-sm leading-7 whitespace-pre-wrap break-words">
                                    {email.textBody || email.snippet || 'No message content'}
                                </pre>
                            </div>
                        )}
                    </div>

                    {/* Attachments */}
                    {email.attachments?.length > 0 && (
                        <div className="bg-card border-app mt-5 rounded-xl border p-4">

                            <h3 className="text-app mb-3 flex items-center gap-2 text-sm font-semibold">
                                <Paperclip size={17} />
                                Attachments ({email.attachments.length})
                            </h3>

                            <div className="space-y-2">
                                {email.attachments.map((file, index) => (
                                    <div
                                        key={`${file.attachmentId || file.filename}-${index}`}
                                        className="border-app flex items-center gap-3 rounded-lg border p-3"
                                    >
                                        <Paperclip
                                            size={18}
                                            className="text-muted shrink-0"
                                        />

                                        <div className="min-w-0 flex-1">
                                            <p className="text-app truncate text-sm font-medium">
                                                {file.filename}
                                            </p>

                                            <p className="text-muted text-xs">
                                                {file.mimeType}
                                                {file.size
                                                    ? ` • ${formatSize(file.size)}`
                                                    : ''}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Reply and forward */}
                    <div className="mt-5 flex flex-wrap gap-3">

                        <button
                            onClick={() => onReply?.(email)}
                            className="border-app hover-app text-app flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium"
                        >
                            <Reply size={17} />
                            Reply
                        </button>

                        <button
                            onClick={() => onForward?.(email)}
                            className="border-app hover-app text-app flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium"
                        >
                            <Forward size={17} />
                            Forward
                        </button>
                    </div>

                </div>
            </div>
        </div>
    );
}
