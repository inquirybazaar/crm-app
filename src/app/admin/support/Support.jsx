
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
    Building2,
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
        if (!reply.trim() || !selected) return;

        const success = await updateSupport(selected._id, {
            message: reply,
        });

        if (success) setReply("");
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
                                                    onClick={() => setSelected(data.support)}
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
            {
                selected && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-3">
                        <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">

                            {/* Header */}
                            <div className="flex items-center justify-between border-b p-5">
                                <div>
                                    <h2 className="font-bold text-gray-900">
                                        {selected.subject}
                                    </h2>

                                    <p className="mt-1 text-xs text-gray-500">
                                        {selected.userId?.name || "Unknown User"}
                                        {" · "}
                                        {selected.userId?.email || "No email"}
                                    </p>
                                </div>

                                <button
                                    onClick={() => {
                                        setSelected(null);
                                        setReply("");
                                    }}
                                    className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            {/* Customer Details */}
                            <div className="flex flex-wrap gap-5 border-b bg-gray-50 px-5 py-3 text-sm text-gray-600">
                                <span className="flex items-center gap-2">
                                    <User size={16} />
                                    {selected.userId?.name || "Unknown User"}
                                </span>

                                <span className="flex items-center gap-2">
                                    <Building2 size={16} />
                                    {selected.companyId?.name || "No Company"}
                                </span>

                                <span className="text-gray-400">
                                    {selected.userId?.email || ""}
                                </span>
                            </div>

                            {/* Messages */}
                            <div className="flex-1 space-y-4 overflow-y-auto bg-gray-50 p-5">
                                {selected.messages?.length > 0 ? (
                                    selected.messages.map((msg, index) => (
                                        <div
                                            key={msg._id || index}
                                            className={`flex ${msg.senderRole === "admin"
                                                ? "justify-end"
                                                : "justify-start"
                                                }`}
                                        >
                                            <div
                                                className={`max-w-[85%] rounded-2xl p-4 ${msg.senderRole === "admin"
                                                    ? "rounded-br-sm bg-indigo-600 text-white"
                                                    : "rounded-bl-sm border bg-white text-gray-800"
                                                    }`}
                                            >
                                                <p className="mb-1 text-xs font-semibold opacity-70">
                                                    {msg.senderRole === "admin"
                                                        ? msg.senderId?.name || "Admin"
                                                        : msg.senderId?.name || "Customer"}
                                                </p>

                                                <p className="whitespace-pre-wrap text-sm">
                                                    {msg.message}
                                                </p>

                                                <p className="mt-2 text-right text-[10px] opacity-60">
                                                    {formatDate(msg.createdAt)}
                                                </p>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <p className="py-8 text-center text-sm text-gray-400">
                                        No messages yet.
                                    </p>
                                )}
                            </div>

                            {/* Reply Section */}
                            <div className="border-t bg-white p-4">
                                <div className="mb-3 flex items-center justify-between">
                                    <span className="text-sm font-semibold text-gray-700">
                                        Reply to customer
                                    </span>

                                    <button
                                        onClick={handleStatus}
                                        disabled={sending}
                                        className="text-xs font-medium text-indigo-600 hover:underline disabled:opacity-50"
                                    >
                                        {selected.status === "open"
                                            ? "Close Conversation"
                                            : "Reopen Conversation"}
                                    </button>
                                </div>

                                {selected.status === "closed" ? (
                                    <p className="rounded-lg bg-gray-100 p-3 text-center text-sm text-gray-500">
                                        This conversation is closed. Reopen it to send a reply.
                                    </p>
                                ) : (
                                    <div className="flex items-end gap-3">
                                        <textarea
                                            value={reply}
                                            onChange={(e) => setReply(e.target.value)}
                                            placeholder="Write your reply..."
                                            rows={2}
                                            className="flex-1 resize-none rounded-xl border border-gray-200 p-3 text-sm outline-none focus:border-indigo-500"
                                        />

                                        <button
                                            onClick={handleReply}
                                            disabled={sending || !reply.trim()}
                                            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                                        >
                                            <Send size={16} />
                                            {sending ? "Sending..." : "Send"}
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )
            }
        </div >
    );
}
