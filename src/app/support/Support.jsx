
'use client';

import React, { useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import {
    Headset,
    Plus,
    Send,
    MessageSquare,
    Clock,
    CheckCircle2,
    XCircle,
    ArrowLeft,
    Loader2,
} from 'lucide-react';
import { hasPermission } from '@/utils/permissions';

const formatDate = (date) => {
    if (!date) return '';

    return new Date(date).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

export default function Support() {
    const user = useSelector((state) => state.userAuth.user);

    const [tickets, setTickets] = useState([]);
    const [selectedTicket, setSelectedTicket] = useState(null);

    const [loading, setLoading] = useState(true);
    const [detailLoading, setDetailLoading] = useState(false);
    const [sending, setSending] = useState(false);

    const [showCreate, setShowCreate] = useState(false);
    const [subject, setSubject] = useState('');
    const [newMessage, setNewMessage] = useState('');
    const [reply, setReply] = useState('');

    const canAccess = hasPermission(user?.roleId, 'settings', 'access');

    const fetchTickets = async () => {
        try {
            const { data } = await axios.get('/api/user/support');
            setTickets(data.tickets || []);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to load tickets.');
        } finally {
            setLoading(false);
        }
    };

    const fetchTicketDetail = async (id) => {
        try {
            setDetailLoading(true);

            const { data } = await axios.get(`/api/user/support/${id}`);

            setSelectedTicket(data.ticket);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to load ticket.');
        } finally {
            setDetailLoading(false);
        }
    };

    useEffect(() => {
        if (user && canAccess) {
            fetchTickets();
        } else if (user) {
            setLoading(false);
        }
    }, [user, canAccess]);

    const handleCreateTicket = async (e) => {
        e.preventDefault();

        if (!subject.trim() || !newMessage.trim()) {
            return toast.error('Please enter subject and message.');
        }

        try {
            setSending(true);

            const { data } = await axios.post('/api/user/support', {
                subject,
                message: newMessage,
            });

            toast.success('Support ticket created.');

            setSubject('');
            setNewMessage('');
            setShowCreate(false);

            await fetchTickets();
            await fetchTicketDetail(data.ticket._id);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to create ticket.');
        } finally {
            setSending(false);
        }
    };

    const handleReply = async (e) => {
        e.preventDefault();

        if (!reply.trim() || !selectedTicket) return;

        try {
            setSending(true);

            const { data } = await axios.post(
                `/api/user/support/${selectedTicket._id}`,
                { message: reply }
            );

            setSelectedTicket(data.ticket);
            setReply('');

            await fetchTickets();

            toast.success('Reply sent successfully.');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to send reply.');
        } finally {
            setSending(false);
        }
    };

    if (!user) return null;

    if (!canAccess) {
        return (
            <div className="bg-surface text-app flex min-h-[calc(100vh-64px)] items-center justify-center p-6">
                <div className="text-center">
                    <Headset size={36} className="text-muted mx-auto mb-3" />
                    <h2 className="text-base font-semibold">Access Denied</h2>
                    <p className="text-muted mt-2 text-xs">
                        You don't have permission to access Support.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-surface text-app min-h-[calc(100vh-64px)] p-4 md:p-6">
            {/* Header */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2">
                        <Headset size={21} className="text-blue-500" />
                        <h1 className="text-base font-bold">Support Center</h1>
                    </div>
                    <p className="text-muted mt-1 text-xs">
                        Create support tickets and communicate with our support team.
                    </p>
                </div>

                <button
                    onClick={() => {
                        setSelectedTicket(null);
                        setShowCreate(true);
                    }}
                    className="btn-primary flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold"
                >
                    <Plus size={16} />
                    Create Ticket
                </button>
            </div>

            {/* Main Layout */}
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-[340px_minmax(0,1fr)]">

                {/* Ticket List */}
                <div className={`${selectedTicket || showCreate ? 'hidden xl:block' : 'block'} bg-app border-app overflow-hidden rounded-2xl border`}>
                    <div className="border-app flex items-center justify-between border-b p-4">
                        <div>
                            <h2 className="text-sm font-semibold">My Tickets</h2>
                            <p className="text-muted mt-1 text-[11px]">
                                {tickets.length} total tickets
                            </p>
                        </div>
                        <MessageSquare size={18} className="text-muted" />
                    </div>

                    <div className="max-h-[650px] overflow-y-auto">
                        {loading ? (
                            <div className="text-muted flex justify-center p-10">
                                <Loader2 className="animate-spin" size={22} />
                            </div>
                        ) : tickets.length === 0 ? (
                            <div className="text-center p-10">
                                <MessageSquare size={30} className="text-muted mx-auto mb-3" />
                                <p className="text-sm font-medium">No tickets yet</p>
                                <p className="text-muted mt-1 text-xs">
                                    Create a ticket if you need assistance.
                                </p>
                            </div>
                        ) : (
                            tickets.map((ticket) => (
                                <button
                                    key={ticket._id}
                                    onClick={() => {
                                        setShowCreate(false);
                                        fetchTicketDetail(ticket._id);
                                    }}
                                    className={`border-app hover-app w-full border-b p-3 text-left transition ${selectedTicket?._id === ticket._id
                                        ? 'bg-blue-500/10'
                                        : ''
                                        }`}
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <h3 className="text-xs font-semibold">
                                            {ticket.subject}
                                        </h3>

                                        <span
                                            className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-medium ${ticket.status === 'open'
                                                ? 'bg-green-500/10 text-green-500'
                                                : 'bg-slate-500/10 text-slate-500'
                                                }`}
                                        >
                                            {ticket.status}
                                        </span>
                                    </div>

                                    <p className="text-muted text-[11px]">
                                        Updated {formatDate(ticket.updatedAt)}
                                    </p>
                                </button>
                            ))
                        )}
                    </div>
                </div>

                {/* Create Ticket */}
                {showCreate ? (
                    <div className="bg-app border-app rounded-2xl border">
                        <div className="border-app flex items-center gap-3 border-b p-4">
                            <button
                                onClick={() => setShowCreate(false)}
                                className="hover-app rounded-lg p-2 xl:hidden"
                            >
                                <ArrowLeft size={18} />
                            </button>
                            <div>
                                <h2 className="text-sm font-semibold">Create Support Ticket</h2>
                                <p className="text-muted mt-1 text-xs">
                                    Explain your issue and our team will respond.
                                </p>
                            </div>
                        </div>

                        <form onSubmit={handleCreateTicket} className="space-y-5 p-5">
                            <div>
                                <label className="mb-2 block text-xs font-medium">
                                    Subject
                                </label>
                                <input
                                    value={subject}
                                    onChange={(e) => setSubject(e.target.value)}
                                    placeholder="Enter ticket subject"
                                    maxLength={150}
                                    className="bg-surface border-app text-app w-full rounded-xl border px-4 py-3 text-xs outline-none focus:border-blue-500"
                                    required
                                />
                            </div>

                            <div>
                                <label className="mb-2 block text-xs font-medium">
                                    Message
                                </label>
                                <textarea
                                    value={newMessage}
                                    onChange={(e) => setNewMessage(e.target.value)}
                                    placeholder="Describe your issue..."
                                    rows={7}
                                    maxLength={5000}
                                    className="bg-surface border-app text-app w-full resize-none rounded-xl border px-4 py-3 text-xs outline-none focus:border-blue-500"
                                    required
                                />
                            </div>

                            <div className="flex justify-end gap-3">
                                <button
                                    type="button"
                                    onClick={() => setShowCreate(false)}
                                    className="border-app hover-app rounded-xl border px-4 py-2.5 text-xs"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    disabled={sending}
                                    className="btn-primary flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold disabled:opacity-50"
                                >
                                    {sending ? (
                                        <Loader2 size={15} className="animate-spin" />
                                    ) : (
                                        <Send size={15} />
                                    )}
                                    Submit Ticket
                                </button>
                            </div>
                        </form>
                    </div>
                ) : (
                    /* Ticket Conversation */
                    <div className={`${selectedTicket ? 'block' : 'hidden xl:flex'} bg-app border-app min-h-[500px] flex-col overflow-hidden rounded-2xl border`}>
                        {!selectedTicket ? (
                            <div className="text-center m-auto p-8">
                                <div className="bg-blue-500/10 mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl">
                                    <Headset size={26} className="text-blue-500" />
                                </div>
                                <h2 className="text-sm font-semibold">
                                    Welcome to Support
                                </h2>
                                <p className="text-muted mt-2 text-xs">
                                    Select a ticket to view the conversation or create a new one.
                                </p>
                            </div>
                        ) : detailLoading ? (
                            <div className="text-muted flex flex-1 items-center justify-center">
                                <Loader2 size={24} className="animate-spin" />
                            </div>
                        ) : (
                            <>
                                <div className="border-app flex items-center justify-between gap-3 border-b p-4">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <button
                                            onClick={() => setSelectedTicket(null)}
                                            className="hover-app rounded-lg p-2 xl:hidden"
                                        >
                                            <ArrowLeft size={18} />
                                        </button>

                                        <div className="min-w-0">
                                            <h2 className="truncate text-sm font-semibold">
                                                {selectedTicket.subject}
                                            </h2>
                                            <p className="text-muted mt-1 text-[11px]">
                                                Created {formatDate(selectedTicket.createdAt)}
                                            </p>
                                        </div>
                                    </div>

                                    <span
                                        className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[10px] font-semibold ${selectedTicket.status === 'open'
                                            ? 'bg-green-500/10 text-green-500'
                                            : 'bg-slate-500/10 text-slate-500'
                                            }`}
                                    >
                                        {selectedTicket.status === 'open' ? (
                                            <Clock size={12} />
                                        ) : (
                                            <CheckCircle2 size={12} />
                                        )}
                                        {selectedTicket.status}
                                    </span>
                                </div>

                                <div className="flex-1 space-y-4 overflow-y-auto p-4 md:p-6">
                                    {(selectedTicket.messages || []).map((msg, index) => {
                                        const isUser = msg.senderRole === 'user';

                                        return (
                                            <div
                                                key={msg._id || index}
                                                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                                            >
                                                <div className={`max-w-[85%] md:max-w-[75%] flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                                                    <div className={`mb-1 flex items-center gap-2 text-[10px] text-muted ${isUser ? 'justify-end' : ''
                                                        }`}>
                                                        <span>
                                                            {isUser
                                                                ? 'You'
                                                                : msg.senderId?.name || 'Support Team'}
                                                        </span>
                                                        <span>•</span>
                                                        <span>{formatDate(msg.createdAt)}</span>
                                                    </div>

                                                    <div className={`rounded-2xl w-fit px-4 py-3 text-xs leading-6 ${isUser
                                                        ? 'bg-blue-600 text-white rounded-tr-sm'
                                                        : 'bg-surface border-app border rounded-tl-sm'
                                                        }`}>
                                                        {msg.message}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                {selectedTicket.status === 'open' ? (
                                    <form
                                        onSubmit={handleReply}
                                        className="border-app flex items-end gap-3 border-t p-4"
                                    >
                                        <textarea
                                            value={reply}
                                            onChange={(e) => setReply(e.target.value)}
                                            placeholder="Write your reply..."
                                            rows={2}
                                            maxLength={5000}
                                            className="bg-surface border-app text-app min-h-[44px] flex-1 resize-none rounded-xl border px-4 py-3 text-xs outline-none focus:border-blue-500"
                                        />

                                        <button
                                            type="submit"
                                            disabled={sending || !reply.trim()}
                                            className="btn-primary flex h-11 w-11 shrink-0 items-center justify-center rounded-xl disabled:opacity-50"
                                        >
                                            {sending ? (
                                                <Loader2 size={17} className="animate-spin" />
                                            ) : (
                                                <Send size={17} />
                                            )}
                                        </button>
                                    </form>
                                ) : (
                                    <div className="border-app text-muted flex items-center justify-center gap-2 border-t p-4 text-xs">
                                        <XCircle size={15} />
                                        This ticket has been closed.
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
