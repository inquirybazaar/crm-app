
"use client";

import { useEffect, useMemo, useState } from "react";
import {
    Search,
    MessageCircle,
    Clock,
    CheckCircle,
    Send,
    X,
    User,
    Building2, Headset
} from "lucide-react";
import toast from "react-hot-toast";

export default function SupportPage() {
    const [supports, setSupports] = useState([]);
    const [selected, setSelected] = useState(null);
    const [search, setSearch] = useState("");
    const [reply, setReply] = useState("");
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);

    const fetchSupports = async () => {
        try {
            const res = await fetch("/api/admin/support");
            const data = await res.json();

            if (!res.ok) throw new Error(data.message);

            setSupports(data.supports || []);
        } catch (error) {
            toast.error(error.message || "Failed to load support");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSupports();
    }, []);

    const stats = useMemo(() => ({
        total: supports.length,
        open: supports.filter((s) => s.status === "open").length,
        closed: supports.filter((s) => s.status === "closed").length,
    }), [supports]);

    const filtered = supports.filter((item) => {
        const term = search.toLowerCase();

        return (
            item.subject?.toLowerCase().includes(term) ||
            item.userName?.toLowerCase().includes(term) ||
            item.userEmail?.toLowerCase().includes(term) ||
            item.companyName?.toLowerCase().includes(term)
        );
    });

    const updateSupport = async (id, payload) => {
        try {
            setSending(true);

            const res = await fetch(`/api/admin/support/${id}`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(payload),
            });

            const data = await res.json();

            if (!res.ok) throw new Error(data.message);

            toast.success("Updated successfully");

            setSelected(data.support);
            await fetchSupports();

            return true;
        } catch (error) {
            toast.error(error.message || "Something went wrong");
            return false;
        } finally {
            setSending(false);
        }
    };

    const handleReply = async () => {
        if (!reply.trim() || !selected || sending) return;

        const success = await updateSupport(selected._id, {
            message: reply.trim(),
        });

        if (success) {
            setReply('');
        }
    };

    const handleStatus = async () => {
        if (!selected) return;

        await updateSupport(selected._id, {
            status: selected.status === "open" ? "closed" : "open",
        });
    };

    const formatDate = (date) =>
        new Date(date).toLocaleString("en-IN", {
            dateStyle: "medium",
            timeStyle: "short",
        });

    return (
        <div className="min-h-screen text-black">
            <div className="mx-auto max-w-7xl">

                {/* Header */}
                <div className="mb-7">
                    <h1 className="text-2xl font-bold text-gray-900">
                        Support
                    </h1>
                    <p className="mt-1 text-sm text-gray-500">
                        Manage customer questions and support conversations.
                    </p>
                </div>

                {/* Stats */}
                <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    {[
                        {
                            label: "Total Questions",
                            value: stats.total,
                            icon: MessageCircle,
                            color: "text-indigo-600 bg-indigo-50",
                        },
                        {
                            label: "Open",
                            value: stats.open,
                            icon: Clock,
                            color: "text-orange-600 bg-orange-50",
                        },
                        {
                            label: "Closed",
                            value: stats.closed,
                            icon: CheckCircle,
                            color: "text-green-600 bg-green-50",
                        },
                    ].map((stat) => {
                        const Icon = stat.icon;

                        return (
                            <div
                                key={stat.label}
                                className="rounded-xl border border-gray-200 bg-white p-5"
                            >
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-sm text-gray-500">
                                            {stat.label}
                                        </p>
                                        <h2 className="mt-2 text-2xl font-bold text-gray-900">
                                            {stat.value}
                                        </h2>
                                    </div>
                                    <div className={`rounded-xl p-3 ${stat.color}`}>
                                        <Icon size={22} />
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Search */}
                <div className="mb-5 flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3">
                    <Search size={19} className="text-gray-400" />
                    <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search by subject, user or company..."
                        className="w-full bg-transparent text-sm outline-none"
                    />
                </div>

                {/* Ticket Table */}
                <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                    <div className="border-b border-gray-200 px-5 py-4">
                        <h2 className="font-semibold text-gray-800">
                            Customer Questions
                        </h2>
                    </div>

                    {loading ? (
                        <div className="p-10 text-center text-gray-500">
                            Loading support questions...
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="p-12 text-center">
                            <MessageCircle
                                size={35}
                                className="mx-auto mb-3 text-gray-300"
                            />
                            <p className="font-medium text-gray-700">
                                No support questions found
                            </p>
                            <p className="mt-1 text-sm text-gray-400">
                                Customer questions will appear here.
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                                    <tr>
                                        <th className="px-5 py-4">Subject</th>
                                        <th className="px-5 py-4">Customer</th>
                                        <th className="px-5 py-4">Company</th>
                                        <th className="px-5 py-4">Messages</th>
                                        <th className="px-5 py-4">Status</th>
                                        <th className="px-5 py-4">Date</th>
                                        <th className="px-5 py-4">Action</th>
                                    </tr>
                                </thead>

                                <tbody className="divide-y divide-gray-100">
                                    {filtered.map((item) => (
                                        <tr key={item._id} className="hover:bg-gray-50">
                                            <td className="px-5 py-4 font-medium text-gray-800">
                                                {item.subject}
                                            </td>

                                            <td className="px-5 py-4">
                                                <p className="font-medium text-gray-800">
                                                    {item.userId?.name || "Unknown User"}
                                                </p>
                                                <p className="text-xs text-gray-400">
                                                    {item.userId?.email || "-"}
                                                </p>
                                            </td>

                                            <td className="px-5 py-4 text-gray-600">
                                                {item.companyId?.name || "-"}
                                            </td>

                                            <td className="px-5 py-4 text-gray-600">
                                                {item.messages?.length || 0}
                                            </td>

                                            <td className="px-5 py-4">
                                                <span
                                                    className={`rounded-full px-3 py-1 text-xs font-medium ${item.status === "open"
                                                        ? "bg-orange-100 text-orange-700"
                                                        : "bg-green-100 text-green-700"
                                                        }`}
                                                >
                                                    {item.status}
                                                </span>
                                            </td>

                                            <td className="whitespace-nowrap px-5 py-4 text-gray-500">
                                                {formatDate(item.createdAt)}
                                            </td>

                                            <td className="px-5 py-4">
                                                <button
                                                    onClick={() => setSelected(item)}
                                                    className="rounded-lg bg-indigo-50 px-3 py-2 font-medium text-indigo-600 hover:bg-indigo-100"
                                                >
                                                    View & Reply
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {/* Conversation Modal */}
            {selected && (
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-2 backdrop-blur-sm sm:p-5"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) {
                            setSelected(null);
                            setReply("");
                        }
                    }}
                >
                    <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl sm:rounded-3xl">

                        {/* Header */}
                        <div className="flex items-center justify-between border-b border-gray-100 bg-white px-5 py-4 sm:px-6">
                            <div className="flex min-w-0 items-center gap-3">
                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                                    <MessageCircle size={21} />
                                </div>

                                <div className="min-w-0">
                                    <h2 className="truncate text-base font-bold text-gray-900">
                                        {selected.subject}
                                    </h2>

                                    <p className="mt-1 text-xs text-gray-500">
                                        Support conversation
                                    </p>
                                </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-3">
                                <span className={`rounded-full px-3 py-1.5 text-[11px] font-semibold capitalize ${selected.status === "open"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-gray-100 text-gray-600"
                                    }`}>
                                    <span className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full ${selected.status === "open"
                                        ? "bg-emerald-500"
                                        : "bg-gray-400"
                                        }`} />
                                    {selected.status}
                                </span>

                                <button
                                    onClick={() => {
                                        setSelected(null);
                                        setReply("");
                                    }}
                                    className="rounded-xl p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
                                >
                                    <X size={19} />
                                </button>
                            </div>
                        </div>

                        {/* Customer Information */}
                        <div className="grid grid-cols-1 gap-3 border-b border-gray-100 bg-gray-50/80 px-5 py-4 sm:grid-cols-2 sm:px-6">
                            <div className="flex min-w-0 items-center gap-3">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
                                    <User size={17} />
                                </div>

                                <div className="min-w-0">
                                    <p className="truncate text-xs font-semibold text-gray-800">
                                        {selected.userId?.name || "Unknown User"}
                                    </p>
                                    <p className="truncate text-[11px] text-gray-500">
                                        {selected.userId?.email || "No email"}
                                    </p>
                                </div>
                            </div>

                            <div className="flex min-w-0 items-center gap-3">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-100 text-orange-600">
                                    <Building2 size={17} />
                                </div>

                                <div className="min-w-0">
                                    <p className="text-[10px] font-medium uppercase tracking-wider text-gray-400">
                                        Company
                                    </p>
                                    <p className="truncate text-xs font-semibold text-gray-800">
                                        {selected.companyId?.name || "No Company"}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Conversation */}
                        <div className="flex min-h-[250px] flex-1 flex-col gap-5 overflow-y-auto bg-[#f8fafc] p-4 sm:p-6">
                            <div className="mb-1 text-center">
                                <span className="rounded-full border border-gray-200 bg-white px-3 py-1.5 text-[10px] font-medium text-gray-400 shadow-sm">
                                    Ticket created {formatDate(selected.createdAt)}
                                </span>
                            </div>

                            {selected.messages?.length > 0 ? (
                                selected.messages.map((msg, index) => {
                                    const isAdmin = msg.senderRole === "admin";

                                    return (
                                        <div
                                            key={msg._id || index}
                                            className={`flex w-full items-end gap-2.5 ${isAdmin ? "justify-end" : "justify-start"
                                                }`}
                                        >
                                            {!isAdmin && (
                                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
                                                    <User size={15} />
                                                </div>
                                            )}

                                            <div className={`flex max-w-[85%] flex-col ${isAdmin ? "items-end" : "items-start"
                                                }`}>
                                                <div className="mb-1.5 flex items-center gap-2 px-1">
                                                    <span className="text-[11px] font-semibold text-gray-600">
                                                        {isAdmin
                                                            ? msg.senderId?.name || "Admin"
                                                            : msg.senderId?.name || "Customer"}
                                                    </span>

                                                    {isAdmin && (
                                                        <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[9px] font-semibold text-indigo-600">
                                                            SUPPORT
                                                        </span>
                                                    )}
                                                </div>

                                                <div className={`rounded-2xl px-4 py-3 shadow-sm ${isAdmin
                                                    ? "rounded-br-md bg-indigo-600 text-white"
                                                    : "rounded-bl-md border border-gray-200 bg-white text-gray-800"
                                                    }`}>
                                                    <p className="whitespace-pre-wrap break-words text-[13px] leading-6">
                                                        {msg.message}
                                                    </p>
                                                </div>

                                                <span className="mt-1.5 px-1 text-[10px] text-gray-400">
                                                    {formatDate(msg.createdAt)}
                                                </span>
                                            </div>

                                            {isAdmin && (
                                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white">
                                                    <Headset size={15} />
                                                </div>
                                            )}
                                        </div>
                                    );
                                })
                            ) : (
                                <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                                    <MessageCircle size={30} className="mb-3 text-gray-300" />
                                    <p className="text-sm font-semibold text-gray-600">
                                        No messages yet
                                    </p>
                                    <p className="mt-1 text-xs text-gray-400">
                                        Start the conversation by sending a reply.
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Reply Area */}
                        <div className="border-t border-gray-100 bg-white p-4 sm:p-5">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h3 className="text-sm font-bold text-gray-800">
                                        Reply to customer
                                    </h3>
                                    <p className="mt-0.5 text-[11px] text-gray-400">
                                        Your message will be visible to the customer.
                                    </p>
                                </div>

                                <button
                                    onClick={handleStatus}
                                    disabled={sending}
                                    className={`rounded-lg border px-3 py-2 text-[11px] font-semibold transition disabled:opacity-50 ${selected.status === "open"
                                        ? "border-red-100 bg-red-50 text-red-600 hover:bg-red-100"
                                        : "border-emerald-100 bg-emerald-50 text-emerald-600 hover:bg-emerald-100"
                                        }`}
                                >
                                    {selected.status === "open"
                                        ? "Close Ticket"
                                        : "Reopen Ticket"}
                                </button>
                            </div>

                            {selected.status === "closed" ? (
                                <div className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-gray-50 p-4 text-xs text-gray-500">
                                    <CheckCircle size={16} />
                                    This ticket is closed. Reopen it to continue the conversation.
                                </div>
                            ) : (
                                <div className="flex items-end gap-2 rounded-2xl border border-gray-200 bg-gray-50 p-2 transition focus-within:border-indigo-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-indigo-50">
                                    <textarea
                                        value={reply}
                                        onChange={(e) => setReply(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (
                                                e.key === "Enter" &&
                                                !e.shiftKey &&
                                                !e.nativeEvent.isComposing
                                            ) {
                                                e.preventDefault();
                                                handleReply();
                                            }
                                        }}
                                        placeholder="Write your reply here..."
                                        rows={2}
                                        maxLength={5000}
                                        className="max-h-32 min-h-[48px] flex-1 resize-none bg-transparent px-3 py-2.5 text-xs text-gray-800 outline-none placeholder:text-gray-400"
                                    />

                                    <button
                                        onClick={handleReply}
                                        disabled={sending || !reply.trim()}
                                        className="flex h-10 shrink-0 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                        <Send size={15} />
                                        <span className="hidden sm:inline">
                                            {sending ? "Sending..." : "Send Reply"}
                                        </span>
                                        <span className="sm:hidden">
                                            {sending ? "..." : "Send"}
                                        </span>
                                    </button>
                                </div>
                            )}

                            {selected.status === "open" && (
                                <p className="mt-2 text-[10px] text-gray-400">
                                    Press Enter to send · Shift + Enter for a new line
                                </p>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div >
    );
}
