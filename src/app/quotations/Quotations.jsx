
'use client';

import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { Search, RefreshCw, FileText, Plus, Eye, LockKeyhole, SquarePen } from 'lucide-react';

import DynamicTable from '@/components/user/ui/DynamicTable';
import SelectInput from '@/components/user/ui/SelectInput';
import Link from 'next/link';
import { useSelector } from 'react-redux';
import { hasPermission } from '@/utils/permissions';

export default function Quotations() {
    const user = useSelector((state) => state.userAuth.user);
    const role = user?.roleId;

    // Main settings page access
    const canAccess = hasPermission(role, 'quotations', 'access');
    const canAdd = hasPermission(role, 'quotations', 'add');
    const canEdit = hasPermission(role, 'quotations', 'edit');
    const canDelete = hasPermission(role, 'quotations', 'delete');
    const [quotations, setQuotations] = useState([]);
    const [loading, setLoading] = useState(true);

    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('');

    const [page, setPage] = useState(1);
    const [rowsPerPage, setRowsPerPage] = useState(25);
    const [total, setTotal] = useState(0);

    // ============================================================
    // FETCH QUOTATIONS
    // ============================================================

    const fetchQuotations = useCallback(async () => {
        try {
            setLoading(true);

            const { data } = await axios.get('/api/user/quotations', {
                params: {
                    search,
                    status,
                    page,
                    limit: rowsPerPage,
                },
            });

            setQuotations(data.quotations || []);
            setTotal(data.pagination?.total || 0);
        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                'Failed to load quotations'
            );
        } finally {
            setLoading(false);
        }
    }, [search, status, page, rowsPerPage]);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchQuotations();
        }, 300);

        return () => clearTimeout(timer);
    }, [fetchQuotations]);

    // ============================================================
    // FORMAT CURRENCY
    // ============================================================

    const formatCurrency = (amount, currency = 'INR') => {
        try {
            return new Intl.NumberFormat('en-IN', {
                style: 'currency',
                currency: currency || 'INR',
                maximumFractionDigits: 2,
            }).format(Number(amount || 0));
        } catch {
            return `${currency || 'INR'} ${Number(amount || 0).toLocaleString('en-IN')}`;
        }
    };

    // ============================================================
    // FORMAT DATE
    // ============================================================

    const formatDate = (date) => {
        if (!date) return '-';

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return '-';
        }

        return parsedDate.toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        });
    };

    // ============================================================
    // STATUS BADGE
    // ============================================================

    const getStatusStyle = (status) => {
        const styles = {
            draft: 'bg-gray-500/10 text-muted',
            sent: 'bg-blue-500/10 text-blue-500',
            accepted: 'bg-green-500/10 text-green-500',
            rejected: 'bg-red-500/10 text-red-500',
            expired: 'bg-orange-500/10 text-orange-500',
            converted: 'bg-purple-500/10 text-purple-500',
        };

        return styles[status] || 'bg-gray-500/10 text-muted';
    };

    // ============================================================
    // TABLE COLUMNS
    // ============================================================

    const columns = [
        {
            key: 'quotationNumber',
            label: 'QUOTATION',
            render: (row) => (
                <div>
                    <p className="font-medium text-app">
                        {row.quotationNumber || '-'}
                    </p>

                    <p className="mt-1 text-[10px] text-muted">
                        Created: {formatDate(row.createdAt)}
                    </p>
                </div>
            ),
        },
        {
            key: 'leadId',
            label: 'CUSTOMER',
            render: (row) => {
                const lead = row.leadId;

                return (
                    <div>
                        <p className="font-medium text-app">
                            {lead?.name || '-'}
                        </p>

                        <p className="mt-1 max-w-48 truncate text-[11px] text-muted">
                            {lead?.companyName || lead?.email || '-'}
                        </p>
                    </div>
                );
            },
        },
        {
            key: 'quotationDate',
            label: 'QUOTATION DATE',
            render: (row) => formatDate(row.quotationDate),
        },
        {
            key: 'validUntil',
            label: 'VALID UNTIL',
            render: (row) => formatDate(row.validUntil),
        },
        {
            key: 'totalAmount',
            label: 'TOTAL AMOUNT',
            render: (row) => (
                <span className="font-semibold text-app">
                    {formatCurrency(row.totalAmount, row.currency)}
                </span>
            ),
        },
        {
            key: 'status',
            label: 'STATUS',
            render: (row) => (
                <span
                    className={`rounded-full px-3 py-1 text-[10px] font-medium capitalize ${getStatusStyle(row.status)}`}
                >
                    {row.status || 'draft'}
                </span>
            ),
        },
        {
            key: 'action',
            label: 'ACTION',
            render: (row) => (
                <div className="flex items-center gap-2">
                    {canEdit && (
                        <Link
                            href={`/quotations/${row._id}`}
                            className="btn-primary inline-flex items-center gap-2 rounded-lg border border-app px-3 py-2 text-xs text-app transition hover-app"
                            title="View Quotation"
                        >
                            <SquarePen size={14} />
                        </Link>
                    )}

                    <Link
                        href={`/api/user/quotations/${row._id}/pdf`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500 px-3 py-2 text-xs text-white transition hover:bg-red-600"
                        title="Download PDF"
                    >
                        <FileText size={14} />
                        PDF
                    </Link>
                </div>
            ),
        },
    ];

    if (!canAccess) {
        return (
            <div className="bg-surface text-app flex min-h-[calc(100vh-64px)] items-center justify-center p-6">
                <div className="text-center">
                    <div className="bg-app border-app mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border">
                        <LockKeyhole size={26} className="text-muted" />
                    </div>
                    <h2 className="text-base font-semibold">Access Denied</h2>
                    <p className="text-muted mt-2 text-xs">
                        You don't have permission to access Quotations.
                    </p>
                    <Link href="/settings" className="btn-primary mt-5 inline-flex rounded-lg px-4 py-2">
                        Back to Settings
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-[calc(100vh-64px)] space-y-6 bg-surface p-4 text-app md:p-6">

            {/* HEADER */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-blue-500/10 p-3 text-blue-500">
                        <FileText size={22} />
                    </div>

                    <div>
                        <h1 className="text-xl font-semibold">
                            Quotations
                        </h1>

                        <p className="mt-1 text-xs text-muted">
                            Manage your company quotations and proposals.
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <span className="text-xs text-muted">
                        Total Quotations: {total}
                    </span>

                    {canAdd && (
                        <Link
                            href="/quotations/create"
                            className="btn-primary flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-medium"
                        >
                            <Plus size={16} />
                            Create Quotation
                        </Link>
                    )}
                </div>
            </div>

            {/* SEARCH AND FILTER */}
            <div className="flex flex-col gap-3 sm:flex-row">

                <div className="bg-card border-app flex flex-1 items-center gap-3 rounded-xl border px-4 py-3">
                    <Search size={17} className="shrink-0 text-muted" />

                    <input
                        type="text"
                        placeholder="Search quotation number..."
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setPage(1);
                        }}
                        className="w-full bg-transparent text-xs text-app outline-none"
                    />

                    <button
                        type="button"
                        onClick={fetchQuotations}
                        className="text-muted transition hover:text-app"
                        title="Refresh"
                    >
                        <RefreshCw size={16} />
                    </button>
                </div>

                <div className="w-full sm:w-48">
                    <SelectInput
                        name="status"
                        value={status}
                        onChange={(e) => {
                            setStatus(e.target.value);
                            setPage(1);
                        }}
                        options={[
                            { label: 'All Statuses', value: '' },
                            { label: 'Draft', value: 'draft' },
                            { label: 'Sent', value: 'sent' },
                            { label: 'Accepted', value: 'accepted' },
                            { label: 'Rejected', value: 'rejected' },
                            { label: 'Expired', value: 'expired' },
                            { label: 'Converted', value: 'converted' },
                        ]}
                    />
                </div>

            </div>

            {/* QUOTATIONS TABLE */}
            <div className="bg-card border-app overflow-hidden rounded-xl border">
                <DynamicTable
                    loading={loading}
                    columns={columns}
                    data={quotations}
                    page={page}
                    setPage={setPage}
                    total={total}
                    rowsPerPage={rowsPerPage}
                    setRowsPerPage={setRowsPerPage}
                />
            </div>

        </div>
    );
}
