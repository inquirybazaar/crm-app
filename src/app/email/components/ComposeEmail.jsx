
'use client';

import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';

import {
    X,
    Send,
    Paperclip,
    Trash2,
    Loader2,
    ChevronDown,
    ChevronUp,
    Minimize2,
    Maximize2,
} from 'lucide-react';

export default function ComposeEmail({
    isOpen,
    onClose,
    replyEmail = null,
    forwardEmail = null,
    onSent,
}) {
    const [to, setTo] = useState('');
    const [cc, setCc] = useState('');
    const [bcc, setBcc] = useState('');
    const [subject, setSubject] = useState('');
    const [message, setMessage] = useState('');

    const [attachments, setAttachments] = useState([]);
    const [sending, setSending] = useState(false);

    const [showCc, setShowCc] = useState(false);
    const [showBcc, setShowBcc] = useState(false);
    const [minimized, setMinimized] = useState(false);

    const fileInputRef = useRef(null);

    useEffect(() => {
        if (!isOpen) return;

        setTo('');
        setCc('');
        setBcc('');
        setSubject('');
        setMessage('');
        setAttachments([]);
        setSending(false);
        setShowCc(false);
        setShowBcc(false);
        setMinimized(false);

        if (replyEmail) {
            const sender = replyEmail.replyTo || replyEmail.from || '';

            // Extract the address if the sender is in Name <email> format.
            const match = sender.match(/<([^>]+)>/);

            setTo(match ? match[1] : sender);

            const originalSubject = replyEmail.subject || '';

            setSubject(
                /^re:/i.test(originalSubject)
                    ? originalSubject
                    : `Re: ${originalSubject}`
            );

            setMessage(
                `\n\n\n---------- Original Message ----------\n` +
                `From: ${replyEmail.from || ''}\n` +
                `Date: ${replyEmail.date || ''}\n` +
                `Subject: ${replyEmail.subject || ''}\n\n` +
                `${replyEmail.textBody || replyEmail.snippet || ''}`
            );
        } else if (forwardEmail) {
            const originalSubject = forwardEmail.subject || '';

            setSubject(
                /^fwd:/i.test(originalSubject)
                    ? originalSubject
                    : `Fwd: ${originalSubject}`
            );

            setMessage(
                `\n\n\n---------- Forwarded Message ----------\n` +
                `From: ${forwardEmail.from || ''}\n` +
                `To: ${forwardEmail.to || ''}\n` +
                `Date: ${forwardEmail.date || ''}\n` +
                `Subject: ${forwardEmail.subject || ''}\n\n` +
                `${forwardEmail.textBody || forwardEmail.snippet || ''}`
            );
        }
    }, [isOpen, replyEmail, forwardEmail]);

    if (!isOpen) return null;

    const handleFileChange = (event) => {
        const selectedFiles = Array.from(event.target.files || []);

        const existingSize = attachments.reduce(
            (total, file) => total + file.size,
            0
        );

        const newFiles = [];
        let totalSize = existingSize;

        for (const file of selectedFiles) {
            if (file.size > 20 * 1024 * 1024) {
                toast.error(`${file.name} exceeds 20 MB`);
                continue;
            }

            if (totalSize + file.size > 25 * 1024 * 1024) {
                toast.error('Total attachments cannot exceed 25 MB');
                break;
            }

            totalSize += file.size;
            newFiles.push(file);
        }

        setAttachments((previous) => [
            ...previous,
            ...newFiles,
        ]);

        // Allow selecting the same file again.
        event.target.value = '';
    };

    const removeAttachment = (index) => {
        setAttachments((previous) =>
            previous.filter((_, i) => i !== index)
        );
    };

    const handleSend = async () => {
        if (!to.trim()) {
            toast.error('Enter at least one recipient');
            return;
        }

        if (!subject.trim()) {
            toast.error('Enter email subject');
            return;
        }

        if (!message.trim() && !attachments.length) {
            toast.error('Enter a message or attach a file');
            return;
        }

        try {
            setSending(true);

            const formData = new FormData();

            formData.append('to', to);
            formData.append('cc', cc);
            formData.append('bcc', bcc);
            formData.append('subject', subject);
            formData.append('message', message);

            attachments.forEach((file) => {
                formData.append('attachments', file);
            });

            const response = await axios.post(
                '/api/user/email/send',
                formData
            );

            if (!response.data.success) {
                throw new Error(
                    response.data.message || 'Failed to send email'
                );
            }

            toast.success('Email sent successfully');

            onSent?.(response.data.data);
            onClose?.();
        } catch (error) {
            console.error('SEND EMAIL ERROR:', error);

            toast.error(
                error.response?.data?.message ||
                error.message ||
                'Failed to send email'
            );
        } finally {
            setSending(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 sm:items-center sm:p-4">

            <div
                className={`bg-app border-app flex w-full flex-col overflow-hidden rounded-t-2xl border shadow-2xl sm:max-w-2xl sm:rounded-xl ${minimized ? 'h-auto' : 'max-h-[90vh]'
                    }`}
            >

                {/* Header */}
                <div className="border-app flex items-center justify-between border-b bg-card px-4 py-3">

                    <h2 className="text-app text-sm font-semibold">
                        {replyEmail
                            ? 'Reply'
                            : forwardEmail
                                ? 'Forward'
                                : 'New Message'}
                    </h2>

                    <div className="flex items-center gap-1">

                        <button
                            onClick={() => setMinimized((v) => !v)}
                            className="hover-app rounded-lg p-2"
                            title={minimized ? 'Expand' : 'Minimize'}
                        >
                            {minimized
                                ? <Maximize2 size={16} />
                                : <Minimize2 size={16} />}
                        </button>

                        <button
                            onClick={onClose}
                            disabled={sending}
                            className="hover-app rounded-lg p-2"
                            title="Close"
                        >
                            <X size={18} />
                        </button>
                    </div>
                </div>

                {!minimized && (
                    <>
                        {/* Form */}
                        <div className="flex-1 space-y-3 overflow-y-auto p-4">

                            {/* To */}
                            <div className="flex items-center gap-3 border-b border-app pb-2">
                                <label className="text-muted w-12 shrink-0 text-sm">
                                    To
                                </label>

                                <input
                                    type="text"
                                    value={to}
                                    onChange={(e) => setTo(e.target.value)}
                                    placeholder="recipient@example.com"
                                    className="text-app w-full bg-transparent text-sm outline-none"
                                />

                                <div className="flex shrink-0 gap-2 text-xs">
                                    <button
                                        type="button"
                                        onClick={() => setShowCc((v) => !v)}
                                        className="text-muted hover:text-app"
                                    >
                                        Cc
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setShowBcc((v) => !v)}
                                        className="text-muted hover:text-app"
                                    >
                                        Bcc
                                    </button>
                                </div>
                            </div>

                            {/* CC */}
                            {showCc && (
                                <div className="flex items-center gap-3 border-b border-app pb-2">
                                    <label className="text-muted w-12 text-sm">
                                        Cc
                                    </label>

                                    <input
                                        type="text"
                                        value={cc}
                                        onChange={(e) => setCc(e.target.value)}
                                        placeholder="cc@example.com"
                                        className="text-app w-full bg-transparent text-sm outline-none"
                                    />
                                </div>
                            )}

                            {/* BCC */}
                            {showBcc && (
                                <div className="flex items-center gap-3 border-b border-app pb-2">
                                    <label className="text-muted w-12 text-sm">
                                        Bcc
                                    </label>

                                    <input
                                        type="text"
                                        value={bcc}
                                        onChange={(e) => setBcc(e.target.value)}
                                        placeholder="bcc@example.com"
                                        className="text-app w-full bg-transparent text-sm outline-none"
                                    />
                                </div>
                            )}

                            {/* Subject */}
                            <div className="flex items-center gap-3 border-b border-app pb-2">
                                <label className="text-muted w-12 text-sm">
                                    Subject
                                </label>

                                <input
                                    type="text"
                                    value={subject}
                                    onChange={(e) => setSubject(e.target.value)}
                                    placeholder="Email subject"
                                    className="text-app w-full bg-transparent text-sm outline-none"
                                />
                            </div>

                            {/* Message */}
                            <textarea
                                value={message}
                                onChange={(e) => setMessage(e.target.value)}
                                placeholder="Write your email..."
                                className="text-app min-h-[260px] w-full resize-y bg-transparent text-sm leading-7 outline-none"
                            />

                            {/* Attachments */}
                            {attachments.length > 0 && (
                                <div className="space-y-2">

                                    <p className="text-muted text-xs font-medium">
                                        Attachments ({attachments.length})
                                    </p>

                                    {attachments.map((file, index) => (
                                        <div
                                            key={`${file.name}-${index}`}
                                            className="bg-card border-app flex items-center gap-3 rounded-lg border p-2"
                                        >
                                            <Paperclip
                                                size={16}
                                                className="text-muted shrink-0"
                                            />

                                            <span className="text-app min-w-0 flex-1 truncate text-xs">
                                                {file.name}
                                            </span>

                                            <span className="text-muted text-xs">
                                                {(file.size / 1024).toFixed(1)} KB
                                            </span>

                                            <button
                                                type="button"
                                                onClick={() => removeAttachment(index)}
                                                className="rounded p-1 text-red-500 hover:bg-red-500/10"
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="border-app flex items-center justify-between gap-3 border-t bg-card p-3">

                            <div>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    multiple
                                    hidden
                                    onChange={handleFileChange}
                                />

                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    disabled={sending}
                                    className="hover-app text-muted rounded-lg p-2"
                                    title="Attach files"
                                >
                                    <Paperclip size={19} />
                                </button>
                            </div>

                            <button
                                onClick={handleSend}
                                disabled={sending}
                                className="btn-primary flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {sending ? (
                                    <>
                                        <Loader2 size={16} className="animate-spin" />
                                        Sending...
                                    </>
                                ) : (
                                    <>
                                        <Send size={16} />
                                        Send
                                    </>
                                )}
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
