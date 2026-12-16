
'use client';

import { useEffect, useState } from 'react';

import {
    Phone,
    PhoneOff,
    PhoneCall,
    PhoneOutgoing,
    Clock,
    User as UserIcon,
    Calendar,
    ChevronDown,
    ChevronUp,
    Loader2,
    Plus,
} from 'lucide-react';

import axios from 'axios';
import toast from 'react-hot-toast';

import Modal from '@/components/user/ui/Modal';
import Input from '../../ui/Input';
import TextArea from '../../ui/TextArea';
import SelectInput from '../../ui/SelectInput';

const STATUS_STYLES = {
    initiated: 'bg-blue-500/10 text-blue-600',
    completed: 'bg-green-500/10 text-green-600',
    missed: 'bg-red-500/10 text-red-600',
    busy: 'bg-yellow-500/10 text-yellow-600',
    no_answer: 'bg-orange-500/10 text-orange-600',
    failed: 'bg-gray-500/10 text-gray-600',
};

const formatLabel = (val) => {
    if (!val) return '—';

    return val.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
};

const formatDuration = (seconds) => {
    const s = Number(seconds) || 0;

    if (!s) return '—';

    const m = Math.floor(s / 60);
    const sec = s % 60;

    return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
};

const timeAgo = (date) => {
    if (!date) return '';

    const diff = Date.now() - new Date(date).getTime();
    const mins = Math.floor(diff / 60000);

    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;

    const hrs = Math.floor(mins / 60);

    if (hrs < 24) return `${hrs}h ago`;

    const days = Math.floor(hrs / 24);

    if (days < 7) return `${days}d ago`;

    return new Date(date).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
    });
};

const getLocalDateTime = (date = new Date()) => {
    const d = new Date(date);

    return new Date(
        d.getTime() - d.getTimezoneOffset() * 60000
    ).toISOString().slice(0, 16);
};

export default function Call({ leadId }) {
    const [calls, setCalls] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [expanded, setExpanded] = useState({});
    const [open, setOpen] = useState(false);
    const [form, setForm] = useState({
        phoneNumber: '',
        status: 'completed',
        outcome: '',
        calledAt: getLocalDateTime(),
        durationSeconds: '0',
        followUpAt: '',
        notes: '',
    });

    const handleChange = ({ target: { name, value } }) => {
        setForm((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const fetchCalls = async () => {
        if (!leadId) return;

        try {
            setLoading(true);

            const res = await axios.get('/api/user/call', {
                params: {
                    leadId,
                    limit: 100,
                },
                withCredentials: true,
            });

            setCalls(res.data?.data?.calls || []);
        } catch (error) {
            console.error('Fetch lead calls error:', error);

            toast.error(
                error.response?.data?.message || 'Failed to load calls.'
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!leadId) {
            setLoading(false);
            return;
        }

        fetchCalls();
    }, [leadId]);

    const resetForm = () => {
        setForm({
            phoneNumber: '',
            status: 'completed',
            outcome: '',
            calledAt: getLocalDateTime(),
            durationSeconds: '0',
            followUpAt: '',
            notes: '',
        });
    };

    const openAdd = () => {
        resetForm();
        setOpen(true);
    };

    const handleSave = async () => {
        if (!form.phoneNumber.trim()) {
            return toast.error('Enter phone number.');
        }

        if (!form.calledAt) {
            return toast.error('Select call date and time.');
        }

        const duration = Number(form.durationSeconds);

        if (!Number.isFinite(duration) || duration < 0) {
            return toast.error('Enter a valid call duration.');
        }

        const calledAtDate = new Date(form.calledAt);

        if (Number.isNaN(calledAtDate.getTime())) {
            return toast.error('Enter a valid call date.');
        }

        if (
            form.followUpAt &&
            Number.isNaN(new Date(form.followUpAt).getTime())
        ) {
            return toast.error('Enter a valid follow-up date.');
        }

        const toastId = toast.loading('Adding call log...');

        try {
            setSaving(true);

            const payload = {
                refModel: 'Lead',
                refId: leadId,
                phoneNumber: form.phoneNumber.trim(),
                status: form.status,
                outcome: form.outcome,
                calledAt: calledAtDate.toISOString(),
                durationSeconds: duration,
                followUpAt: form.followUpAt
                    ? new Date(form.followUpAt).toISOString()
                    : null,
                notes: form.notes.trim(),
                source: 'manual',
            };

            await axios.post('/api/user/call', payload, {
                withCredentials: true,
            });

            toast.success('Call log added successfully.', {
                id: toastId,
            });

            setOpen(false);

            resetForm();

            await fetchCalls();
        } catch (error) {
            toast.error(
                error.response?.data?.message || 'Failed to add call log.',
                { id: toastId }
            );
        } finally {
            setSaving(false);
        }
    };

    const toggle = (id) => {
        setExpanded((prev) => ({
            ...prev,
            [id]: !prev[id],
        }));
    };

    return (
        <>
            <div className="bg-card border-app rounded-2xl border p-5">

                {/* HEADER */}
                <div className="mb-4 flex items-center justify-between gap-3">

                    <div>
                        <h3 className="text-muted text-xs font-semibold tracking-widest uppercase">
                            Call Log
                        </h3>

                        <p className="text-muted mt-0.5 text-[11px]">
                            {loading
                                ? 'Loading…'
                                : `${calls.length} call${calls.length === 1 ? '' : 's'} recorded`}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={openAdd}
                        className="btn-primary flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium"
                    >
                        <Plus size={15} />
                        Add Call
                    </button>

                </div>

                <div className="border-app mb-4 border-b" />

                {/* LOADING */}
                {loading && (
                    <div className="flex items-center justify-center py-10">
                        <Loader2 size={20} className="animate-spin opacity-60" />
                    </div>
                )}

                {/* EMPTY STATE */}
                {!loading && calls.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-12 text-center">

                        <div className="bg-app border-app text-app flex h-14 w-14 items-center justify-center rounded-full border">
                            <Phone size={24} className="opacity-80" />
                        </div>

                        <h4 className="text-app mt-4 text-sm font-medium">
                            No Call Log Found
                        </h4>

                        <p className="text-muted mt-1 text-xs">
                            Call history will appear here.
                        </p>

                        <button
                            type="button"
                            onClick={openAdd}
                            className="text-blue-500 hover:underline mt-3 text-xs font-medium"
                        >
                            + Add your first call
                        </button>

                    </div>
                )}

                {/* CALL LIST */}
                {!loading && calls.length > 0 && (
                    <div className="space-y-2">

                        {calls.map((call) => {
                            const isOpen = !!expanded[call._id];

                            const statusClass =
                                STATUS_STYLES[call.status?.toLowerCase()] ||
                                'bg-gray-500/10 text-gray-600';

                            return (
                                <div
                                    key={call._id}
                                    className="border-app bg-app overflow-hidden rounded-xl border"
                                >

                                    {/* MAIN ROW */}
                                    <button
                                        type="button"
                                        onClick={() => toggle(call._id)}
                                        className="hover-app flex w-full items-center gap-3 px-3.5 py-3 text-left transition"
                                    >

                                        <div
                                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${call.status === 'completed'
                                                ? 'bg-green-500/10 text-green-600'
                                                : call.status === 'missed'
                                                    ? 'bg-red-500/10 text-red-600'
                                                    : 'bg-blue-500/10 text-blue-600'
                                                }`}
                                        >
                                            {call.status === 'completed' ? (
                                                <PhoneOutgoing size={15} />
                                            ) : call.status === 'missed' ? (
                                                <PhoneOff size={15} />
                                            ) : (
                                                <PhoneCall size={15} />
                                            )}
                                        </div>

                                        <div className="min-w-0 flex-1">

                                            <p className="text-app truncate text-sm font-medium">
                                                {call.callerId?.name || 'Unknown'}
                                                {call.callerRole
                                                    ? ` · ${call.callerRole}`
                                                    : ''}
                                            </p>

                                            <div className="text-muted mt-0.5 flex items-center gap-2 text-[11px]">

                                                <span className="flex items-center gap-1">
                                                    <Clock size={10} />
                                                    {timeAgo(call.calledAt)}
                                                </span>

                                                {call.durationSeconds > 0 && (
                                                    <>
                                                        <span>·</span>
                                                        <span>
                                                            {formatDuration(call.durationSeconds)}
                                                        </span>
                                                    </>
                                                )}

                                            </div>
                                        </div>

                                        <span
                                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${statusClass}`}
                                        >
                                            {formatLabel(call.status)}
                                        </span>

                                        <div className="text-muted flex w-4 shrink-0 justify-center">
                                            {isOpen
                                                ? <ChevronUp size={14} />
                                                : <ChevronDown size={14} />}
                                        </div>

                                    </button>

                                    {/* EXPANDED DETAILS */}
                                    {isOpen && (
                                        <div className="border-app bg-surface space-y-2.5 border-t px-3.5 py-3">

                                            <Row
                                                icon={Phone}
                                                label="Number"
                                                value={
                                                    call.phoneNumber ? (
                                                        <a
                                                            href={`tel:${call.phoneNumber}`}
                                                            className="text-blue-500 hover:underline"
                                                        >
                                                            {call.phoneNumber}
                                                        </a>
                                                    ) : '—'
                                                }
                                            />

                                            <Row
                                                icon={Calendar}
                                                label="Called At"
                                                value={
                                                    call.calledAt
                                                        ? new Date(call.calledAt).toLocaleString('en-IN')
                                                        : '—'
                                                }
                                            />

                                            <Row
                                                icon={UserIcon}
                                                label="Outcome"
                                                value={formatLabel(call.outcome)}
                                            />

                                            <Row
                                                label="Duration"
                                                value={formatDuration(call.durationSeconds)}
                                            />

                                            <Row
                                                label="Source"
                                                value={formatLabel(call.source)}
                                            />

                                            {call.followUpAt && (
                                                <Row
                                                    icon={Calendar}
                                                    label="Follow Up"
                                                    value={new Date(call.followUpAt).toLocaleString('en-IN')}
                                                />
                                            )}

                                            {call.notes && (
                                                <div className="pt-1">
                                                    <p className="text-muted mb-1 text-[11px]">
                                                        Notes
                                                    </p>

                                                    <p className="text-app text-xs leading-5 whitespace-pre-wrap">
                                                        {call.notes}
                                                    </p>
                                                </div>
                                            )}

                                        </div>
                                    )}

                                </div>
                            );
                        })}

                    </div>
                )}

            </div>

            <Modal
                isOpen={open}
                onClose={() => !saving && setOpen(false)}
                size="lg"
            >

                <Modal.Header>
                    Add Call Log
                </Modal.Header>

                <Modal.Body>

                    <div className="space-y-3">

                        <div className="grid gap-2 md:grid-cols-2">

                            <Input
                                label="Phone Number"
                                required
                                name="phoneNumber"
                                value={form.phoneNumber}
                                onChange={handleChange}
                                placeholder="Enter phone number"
                            />

                            <SelectInput
                                label="Call Status"
                                required
                                name="status"
                                value={form.status}
                                onChange={handleChange}
                                options={[
                                    { label: 'Completed', value: 'completed' },
                                    { label: 'Initiated', value: 'initiated' },
                                    { label: 'Missed', value: 'missed' },
                                    { label: 'Busy', value: 'busy' },
                                    { label: 'No Answer', value: 'no_answer' },
                                    { label: 'Failed', value: 'failed' },
                                ]}
                            />

                        </div>

                        <div className="grid gap-2 md:grid-cols-2">

                            <SelectInput
                                label="Call Outcome"
                                name="outcome"
                                value={form.outcome}
                                onChange={handleChange}
                                options={[
                                    // { label: 'Select Outcome', value: '' },
                                    { label: 'Connected', value: 'connected' },
                                    { label: 'Not Connected', value: 'not_connected' },
                                    { label: 'Interested', value: 'interested' },
                                    { label: 'Not Interested', value: 'not_interested' },
                                    { label: 'Callback Required', value: 'callback' },
                                    { label: 'Wrong Number', value: 'wrong_number' },
                                    { label: 'Converted', value: 'converted' },
                                ]}
                            />

                            <Input
                                label="Call Duration (Seconds)"
                                type="number"
                                min="0"
                                name="durationSeconds"
                                value={form.durationSeconds}
                                onChange={handleChange}
                                placeholder="Enter duration"
                            />

                        </div>

                        <div className="grid gap-2 md:grid-cols-2">

                            <Input
                                label="Called At"
                                required
                                type="datetime-local"
                                name="calledAt"
                                value={form.calledAt}
                                onChange={handleChange}
                            />

                            <Input
                                label="Follow-up Date & Time"
                                type="datetime-local"
                                name="followUpAt"
                                value={form.followUpAt}
                                onChange={handleChange}
                            />

                        </div>

                        <TextArea
                            label="Call Notes"
                            name="notes"
                            value={form.notes}
                            onChange={handleChange}
                            placeholder="Enter call discussion, customer response or other details..."
                        />

                    </div>

                </Modal.Body>

                <Modal.Footer>

                    <button
                        type="button"
                        onClick={() => setOpen(false)}
                        disabled={saving}
                        className="border-app hover-app text-app rounded-lg border px-4 py-2 text-xs disabled:opacity-50"
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={saving}
                        className="btn-primary flex items-center gap-2 rounded-lg px-4 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {saving && (
                            <Loader2 size={14} className="animate-spin" />
                        )}

                        {saving ? 'Saving...' : 'Save Call'}
                    </button>

                </Modal.Footer>

            </Modal>
        </>
    );
}

function Row({ icon: Icon, label, value }) {
    return (
        <div className="flex items-start justify-between gap-3">

            <span className="text-muted flex items-center gap-1.5 text-[11px]">
                {Icon && <Icon size={11} />}
                {label}
            </span>

            <span className="text-app max-w-[65%] text-right text-xs break-words">
                {value || '—'}
            </span>

        </div>
    );
}
