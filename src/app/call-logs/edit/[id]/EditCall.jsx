
'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import axios from 'axios';
import toast from 'react-hot-toast';

import {
    ArrowLeft,
    Phone,
    User,
    Clock,
    Calendar,
    Save,
    FileText,
    ExternalLink,
    PhoneCall,
    RefreshCw,
    AlertCircle,
} from 'lucide-react';

import { hasPermission } from '@/utils/permissions';

const statusOptions = [
    'initiated',
    'completed',
    'missed',
    'busy',
    'no_answer',
    'failed',
];

const outcomeOptions = [
    { value: '', label: 'Select outcome' },
    { value: 'connected', label: 'Connected' },
    { value: 'not_connected', label: 'Not Connected' },
    { value: 'interested', label: 'Interested' },
    { value: 'not_interested', label: 'Not Interested' },
    { value: 'callback', label: 'Callback Required' },
    { value: 'wrong_number', label: 'Wrong Number' },
    { value: 'converted', label: 'Converted' },
];

const getLocalDateTime = (value) => {
    if (!value) return '';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return '';

    return new Date(
        date.getTime() - date.getTimezoneOffset() * 60000
    ).toISOString().slice(0, 16);
};

const formatDate = (value) => {
    if (!value) return '—';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return '—';

    return date.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

const getDisplayName = (value) => {
    if (!value) return '—';

    if (typeof value === 'string') return value;

    return (
        value.name ||
        value.fullName ||
        value.title ||
        value.companyName ||
        value.phoneNumber ||
        '—'
    );
};

const getId = (value) => {
    if (!value) return '';

    if (typeof value === 'string') return value;

    return value._id?.toString?.() || value._id || '';
};

const getStatusStyle = (status) => {
    const styles = {
        completed: 'bg-green-500/10 text-green-600',
        initiated: 'bg-blue-500/10 text-blue-600',
        missed: 'bg-red-500/10 text-red-600',
        busy: 'bg-orange-500/10 text-orange-600',
        no_answer: 'bg-yellow-500/10 text-yellow-600',
        failed: 'bg-red-500/10 text-red-600',
    };

    return styles[status] || 'bg-gray-500/10 text-muted';
};

export default function EditCallLog() {
    const router = useRouter();
    const params = useParams();
    const id = params?.id;

    const user = useSelector((state) => state.userAuth.user);

    const canAccess = useMemo(() => hasPermission(user?.roleId, 'call_logs', 'access'), [user]);
    console.log(canAccess)
    const [call, setCall] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [form, setForm] = useState({
        status: 'initiated',
        outcome: '',
        durationSeconds: 0,
        notes: '',
        followUpAt: '',
    });

    const [error, setError] = useState('');

    const updateField = (name, value) => {
        setForm((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const fetchCall = async () => {
        if (!id || !canAccess) return;

        try {
            setLoading(true);
            setError('');

            const { data } = await axios.get(`/api/user/call/${id}`);

            const callData = data.call || data.data || data;

            if (!callData?._id) {
                throw new Error('Call record not found.');
            }

            setCall(callData);

            setForm({
                status: callData.status || 'initiated',
                outcome: callData.outcome || '',
                durationSeconds: callData.durationSeconds ?? 0,
                notes: callData.notes || '',
                followUpAt: getLocalDateTime(callData.followUpAt),
            });
        } catch (err) {
            const message =
                err.response?.data?.message ||
                err.message ||
                'Unable to load call details.';

            setError(message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (user && canAccess) {
            fetchCall();
        } else if (user && !canAccess) {
            setLoading(false);
        }
    }, [id, user, canAccess]);

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!call?._id) return;

        const duration = Number(form.durationSeconds);

        if (!Number.isFinite(duration) || duration < 0) {
            toast.error('Please enter a valid call duration.');
            return;
        }

        try {
            setSaving(true);

            const payload = {
                status: form.status,
                outcome: form.outcome,
                durationSeconds: duration,
                notes: form.notes,
                followUpAt: form.followUpAt
                    ? new Date(form.followUpAt).toISOString()
                    : null,
            };

            const { data } = await axios.put(
                `/api/user/call/${id}`,
                payload
            );

            const updatedCall = data.call || data.data;

            if (updatedCall) {
                setCall((prev) => ({
                    ...prev,
                    ...updatedCall,
                }));
            }

            toast.success(data.message || 'Call log updated successfully.');

            router.push('/call-logs');
        } catch (err) {
            toast.error(
                err.response?.data?.message ||
                'Unable to update call log.'
            );
        } finally {
            setSaving(false);
        }
    };

    const relatedRecord = call?.refId;
    const relatedId = getId(relatedRecord);

    const relatedName = getDisplayName(relatedRecord);

    const callerName = getDisplayName(call?.callerId);

    const openRelatedRecord = () => {
        if (!relatedId) return;

        if (call?.refModel === 'Lead') {
            router.push(`/leads/edit/${relatedId}`);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-surface text-app p-6">
                <div className="max-w-5xl mx-auto">
                    <div className="bg-app border border-app rounded-xl p-8 flex items-center justify-center gap-3">
                        <RefreshCw className="animate-spin text-muted" size={20} />
                        <span className="text-muted text-sm">
                            Loading call details...
                        </span>
                    </div>
                </div>
            </div>
        );
    }

    if (!canAccess) {
        return (
            <div className="min-h-screen bg-surface text-app p-6">
                <div className="max-w-xl mx-auto mt-12 bg-app border border-app rounded-xl p-8 text-center">
                    <AlertCircle size={38} className="mx-auto text-red-500 mb-4" />

                    <h2 className="text-lg font-semibold">
                        Access Denied
                    </h2>

                    <p className="text-muted text-sm mt-2">
                        You do not have permission to access call logs.
                    </p>

                    <button
                        onClick={() => router.push('/call-logs')}
                        className="btn-primary px-5 py-2 rounded-lg text-sm mt-6"
                    >
                        Back to Call Logs
                    </button>
                </div>
            </div>
        );
    }

    if (error || !call) {
        return (
            <div className="min-h-screen bg-surface text-app p-6">
                <div className="max-w-xl mx-auto mt-12 bg-app border border-app rounded-xl p-8 text-center">
                    <AlertCircle size={38} className="mx-auto text-red-500 mb-4" />

                    <h2 className="text-lg font-semibold">
                        Unable to Load Call
                    </h2>

                    <p className="text-muted text-sm mt-2">
                        {error || 'Call record not found.'}
                    </p>

                    <button
                        onClick={() => router.push('/call-logs')}
                        className="btn-primary px-5 py-2 rounded-lg text-sm mt-6"
                    >
                        Back to Call Logs
                    </button>
                </div>
            </div>
        );
    }

    const inputClass =
        'w-full bg-surface border border-app rounded-lg px-3 py-2.5 text-sm text-app outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500';

    const labelClass =
        'block text-sm font-medium text-app mb-2';

    return (
        <div className="min-h-screen bg-surface text-app p-4 md:p-6">

            <div className="max-w-6xl mx-auto space-y-6">

                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">

                    <div className="flex items-start gap-3">

                        <button
                            onClick={() => router.push('/call-logs')}
                            className="p-2.5 rounded-lg border border-app hover-app transition"
                            title="Back to Call Logs"
                        >
                            <ArrowLeft size={18} />
                        </button>

                        <div>
                            <h1 className="text-xl md:text-2xl font-semibold">
                                Edit Call Log
                            </h1>

                            <p className="text-muted text-sm mt-1">
                                View and update call history details.
                            </p>
                        </div>

                    </div>

                    <span
                        className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize w-fit ${getStatusStyle(call.status)}`}
                    >
                        {(call.status || 'initiated').replaceAll('_', ' ')}
                    </span>

                </div>

                {/* Call Information */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

                    <div className="bg-app border border-app rounded-xl p-4">
                        <div className="flex items-center gap-2 text-muted mb-3">
                            <User size={17} />
                            <span className="text-xs">Caller</span>
                        </div>

                        <p className="text-sm font-semibold truncate">
                            {callerName}
                        </p>

                        <p className="text-xs text-muted mt-1">
                            {call.callerRole || 'Team Member'}
                        </p>
                    </div>

                    <div className="bg-app border border-app rounded-xl p-4">
                        <div className="flex items-center gap-2 text-muted mb-3">
                            <Phone size={17} />
                            <span className="text-xs">Phone Number</span>
                        </div>

                        <p className="text-sm font-semibold">
                            {call.phoneNumber || '—'}
                        </p>

                        <p className="text-xs text-muted mt-1">
                            Call contact number
                        </p>
                    </div>

                    <div className="bg-app border border-app rounded-xl p-4">
                        <div className="flex items-center gap-2 text-muted mb-3">
                            <User size={17} />
                            <span className="text-xs">
                                Related {call.refModel || 'Record'}
                            </span>
                        </div>

                        <p className="text-sm font-semibold truncate">
                            {relatedName}
                        </p>

                        {call.refModel === 'Lead' && relatedId && (
                            <button
                                onClick={openRelatedRecord}
                                className="text-xs text-blue-500 hover:underline mt-1 flex items-center gap-1"
                            >
                                View Lead <ExternalLink size={12} />
                            </button>
                        )}
                    </div>

                    <div className="bg-app border border-app rounded-xl p-4">
                        <div className="flex items-center gap-2 text-muted mb-3">
                            <Calendar size={17} />
                            <span className="text-xs">Called At</span>
                        </div>

                        <p className="text-sm font-semibold">
                            {formatDate(call.calledAt)}
                        </p>

                        <p className="text-xs text-muted mt-1 capitalize">
                            Source: {(call.source || 'manual').replaceAll('_', ' ')}
                        </p>
                    </div>

                </div>

                {/* Edit Form */}
                <form onSubmit={handleSubmit}>

                    <div className="bg-app border border-app rounded-xl overflow-hidden">

                        <div className="px-5 py-4 border-b border-app flex items-center gap-2">
                            <PhoneCall size={18} className="text-muted" />

                            <div>
                                <h2 className="text-base font-semibold">
                                    Call Details
                                </h2>

                                <p className="text-xs text-muted mt-0.5">
                                    Update call status, outcome and follow-up.
                                </p>
                            </div>
                        </div>

                        <div className="p-5 space-y-6">

                            {/* Status and Outcome */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

                                <div>
                                    <label className={labelClass}>
                                        Call Status
                                    </label>

                                    <select
                                        value={form.status}
                                        onChange={(e) =>
                                            updateField('status', e.target.value)
                                        }
                                        className={inputClass}
                                    >
                                        {statusOptions.map((status) => (
                                            <option key={status} value={status}>
                                                {status.replaceAll('_', ' ')}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className={labelClass}>
                                        Call Outcome
                                    </label>

                                    <select
                                        value={form.outcome}
                                        onChange={(e) =>
                                            updateField('outcome', e.target.value)
                                        }
                                        className={inputClass}
                                    >
                                        {outcomeOptions.map((option) => (
                                            <option
                                                key={option.value}
                                                value={option.value}
                                            >
                                                {option.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                            </div>

                            {/* Duration and Followup */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

                                <div>
                                    <label className={labelClass}>
                                        Call Duration (Seconds)
                                    </label>

                                    <div className="relative">
                                        <Clock
                                            size={17}
                                            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                                        />

                                        <input
                                            type="number"
                                            min="0"
                                            step="1"
                                            value={form.durationSeconds}
                                            onChange={(e) =>
                                                updateField(
                                                    'durationSeconds',
                                                    e.target.value
                                                )
                                            }
                                            className={`${inputClass} pl-10`}
                                            placeholder="Enter duration in seconds"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className={labelClass}>
                                        Follow-up Date & Time
                                    </label>

                                    <input
                                        type="datetime-local"
                                        value={form.followUpAt}
                                        onChange={(e) =>
                                            updateField('followUpAt', e.target.value)
                                        }
                                        className={inputClass}
                                    />

                                    <p className="text-xs text-muted mt-1">
                                        Leave empty if no follow-up is required.
                                    </p>
                                </div>

                            </div>

                            {/* Notes */}
                            <div>
                                <label className={labelClass}>
                                    Call Notes
                                </label>

                                <div className="relative">
                                    <FileText
                                        size={17}
                                        className="absolute left-3 top-3 text-muted"
                                    />

                                    <textarea
                                        rows={5}
                                        value={form.notes}
                                        onChange={(e) =>
                                            updateField('notes', e.target.value)
                                        }
                                        className={`${inputClass} pl-10 resize-y`}
                                        placeholder="Enter call notes, discussion details or customer feedback..."
                                    />
                                </div>
                            </div>

                        </div>

                        {/* Footer */}
                        <div className="px-5 py-4 border-t border-app flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">

                            <button
                                type="button"
                                onClick={() => router.push('/call-logs')}
                                className="px-5 py-2.5 rounded-lg border border-app hover-app text-sm font-medium transition"
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                disabled={saving}
                                className="btn-primary px-5 py-2.5 rounded-lg text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60"
                            >
                                {saving ? (
                                    <>
                                        <RefreshCw size={16} className="animate-spin" />
                                        Saving...
                                    </>
                                ) : (
                                    <>
                                        <Save size={16} />
                                        Save Changes
                                    </>
                                )}
                            </button>

                        </div>

                    </div>

                </form>

            </div>

        </div>
    );
}
