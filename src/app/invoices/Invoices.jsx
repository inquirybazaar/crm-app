
'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import toast from 'react-hot-toast';

import {
    Plus,
    Search,
    RefreshCw,
    Receipt,
    Eye,
    FileText,
    SquarePen,
    LockKeyhole,
} from 'lucide-react';

import DynamicTable from '@/components/user/ui/DynamicTable';
import SelectInput from '@/components/user/ui/SelectInput';
import { useSelector } from 'react-redux';
import { hasPermission } from '@/utils/permissions';

export default function Invoices() {
    const user = useSelector((state) => state.userAuth.user);
    const role = user?.roleId;

    // Main settings page access
    const canAccess = hasPermission(role, 'invoices', 'access');
    const canAdd = hasPermission(role, 'invoices', 'add');
    const canEdit = hasPermission(role, 'invoices', 'edit');
    const canDelete = hasPermission(role, 'invoices', 'delete');
    const [invoices, setInvoices] = useState([]);
    const [loading, setLoading] = useState(true);

    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('');
    const [paymentStatus, setPaymentStatus] = useState('');

    const [page, setPage] = useState(1);
    const [rowsPerPage, setRowsPerPage] = useState(25);
    const [total, setTotal] = useState(0);

    // ============================================================
    // FETCH INVOICES
    // ============================================================

    const fetchInvoices = useCallback(async () => {
        try {
            setLoading(true);

            const { data } = await axios.get('/api/user/invoices', {
                params: {
                    search,
                    status,
                    paymentStatus,
                    page,
                    limit: rowsPerPage,
                },
            });

            setInvoices(data.invoices || []);
            setTotal(data.pagination?.total || 0);
        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                'Failed to load invoices'
            );
        } finally {
            setLoading(false);
        }
    }, [search, status, paymentStatus, page, rowsPerPage]);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchInvoices();
        }, 300);

        return () => clearTimeout(timer);
    }, [fetchInvoices]);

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
            return `${currency} ${Number(amount || 0).toLocaleString('en-IN')}`;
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
    // STATUS STYLES
    // ============================================================

    const getStatusStyle = (value) => {
        const styles = {
            draft: 'bg-gray-500/10 text-muted',
            sent: 'bg-blue-500/10 text-blue-500',
            cancelled: 'bg-red-500/10 text-red-500',
        };

        return styles[value] || 'bg-gray-500/10 text-muted';
    };

    const getPaymentStyle = (value) => {
        const styles = {
            unpaid: 'bg-red-500/10 text-red-500',
            partially_paid: 'bg-orange-500/10 text-orange-500',
            paid: 'bg-green-500/10 text-green-500',
            overdue: 'bg-red-500/10 text-red-500',
        };

        return styles[value] || 'bg-gray-500/10 text-muted';
    };

    // ============================================================
    // CALCULATE DUE AMOUNT
    // ============================================================

    const getDueAmount = (invoice) => {
        return Math.max(
            0,
            Number(invoice.totalAmount || 0) -
            Number(invoice.paidAmount || 0)
        );
    };

    // ============================================================
    // TABLE COLUMNS
    // ============================================================

    const columns = [
        {
            key: 'invoiceNumber',
            label: 'INVOICE',
            render: (row) => (
                <div>
                    <p className="font-medium text-app">
                        {row.invoiceNumber || '-'}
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
                const lead = row.leadId || {};

                return (
                    <div>
                        <p className="font-medium text-app">
                            {lead.name || '-'}
                        </p>

                        <p className="mt-1 max-w-48 truncate text-[11px] text-muted">
                            {lead.companyName || lead.email || '-'}
                        </p>
                    </div>
                );
            },
        },
        // {
        //     key: 'invoiceDate',
        //     label: 'INVOICE DATE',
        //     render: (row) => formatDate(row.invoiceDate),
        // },
        {
            key: 'dueDate',
            label: 'DUE DATE',
            render: (row) => formatDate(row.dueDate),
        },
        {
            key: 'totalAmount',
            label: 'TOTAL',
            render: (row) => (
                <span className="font-semibold text-app">
                    {formatCurrency(row.totalAmount, row.currency)}
                </span>
            ),
        },
        {
            key: 'paidAmount',
            label: 'PAID',
            render: (row) => (
                <span className="font-medium text-green-500">
                    {formatCurrency(row.paidAmount, row.currency)}
                </span>
            ),
        },
        {
            key: 'dueAmount',
            label: 'DUE',
            render: (row) => (
                <span className={`font-semibold ${getDueAmount(row) > 0
                    ? 'text-red-500'
                    : 'text-green-500'
                    }`}>
                    {formatCurrency(getDueAmount(row), row.currency)}
                </span>
            ),
        },
        {
            key: 'paymentStatus',
            label: 'PAYMENT',
            render: (row) => (
                <span
                    className={`rounded-full px-3 py-1 text-[10px] font-medium capitalize ${getPaymentStyle(row.paymentStatus)}`}
                >
                    {(row.paymentStatus || 'unpaid').replaceAll('_', ' ')}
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
                <div className='flex gap-2'>
                    {canEdit && (
                        <Link
                            href={`/invoices/${row._id}`}
                            className="inline-flex items-center gap-2 btn-primary rounded-lg border border-app px-3 py-2 text-xs text-app transition hover-app"
                        >
                            <SquarePen size={14} />
                        </Link>
                    )}

                    <Link
                        href={`/api/user/invoices/${row._id}/pdf`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-lg border border-red-500/30 px-3 py-2 text-xs bg-red-500 transition hover:bg-red-600"
                    >
                        <FileText size={14} />
                        PDF
                    </Link>
                </div>
            ),
        },
    ];

    // ============================================================
    // SUMMARY
    // ============================================================

    const totalPaid = invoices.reduce(
        (sum, invoice) => sum + Number(invoice.paidAmount || 0),
        0
    );

    const totalDue = invoices.reduce(
        (sum, invoice) => sum + getDueAmount(invoice),
        0
    );

    if (!canAccess) {
        return (
            <div className="bg-surface text-app flex min-h-[calc(100vh-64px)] items-center justify-center p-6">
                <div className="text-center">
                    <div className="bg-app border-app mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border">
                        <LockKeyhole size={26} className="text-muted" />
                    </div>
                    <h2 className="text-base font-semibold">Access Denied</h2>
                    <p className="text-muted mt-2 text-xs">
                        You don't have permission to access Invoices.
                    </p>
                    <Link href="/settings" className="btn-primary mt-5 inline-flex rounded-lg px-4 py-2">
                        Back to Settings
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen space-y-6 bg-surface p-4 text-app md:p-6">

            {/* HEADER */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">

                    <div className="rounded-xl bg-green-500/10 p-3 text-green-500">
                        <Receipt size={22} />
                    </div>

                    <div>
                        <h1 className="text-xl font-semibold">
                            Invoices
                        </h1>

                        <p className="mt-1 text-xs text-muted">
                            Manage customer invoices, billing and payments.
                        </p>
                    </div>

                </div>

                {canAdd && (
                    <Link
                        href="/invoices/create"
                        className="btn-primary flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-medium"
                    >
                        <Plus size={16} />
                        Create Invoice
                    </Link>
                )}
            </div>

            {/* SUMMARY CARDS */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

                <div className="bg-card border-app rounded-xl border p-4">
                    <p className="text-[11px] text-muted">
                        Total Invoices
                    </p>

                    <h2 className="mt-2 text-xl font-semibold text-app">
                        {total}
                    </h2>
                </div>

                <div className="bg-card border-app rounded-xl border p-4">
                    <p className="text-[11px] text-muted">
                        Paid Amount (Current Page)
                    </p>

                    <h2 className="mt-2 text-xl font-semibold text-green-500">
                        {formatCurrency(totalPaid)}
                    </h2>
                </div>

                <div className="bg-card border-app rounded-xl border p-4">
                    <p className="text-[11px] text-muted">
                        Due Amount (Current Page)
                    </p>

                    <h2 className="mt-2 text-xl font-semibold text-red-500">
                        {formatCurrency(totalDue)}
                    </h2>
                </div>

            </div>

            {/* SEARCH AND FILTERS */}
            <div className="flex flex-col gap-3 lg:flex-row">

                {/* SEARCH */}

                <div className="bg-card border-app flex flex-1 items-center gap-3 rounded-xl border px-4 py-3">

                    <Search size={17} className="shrink-0 text-muted" />

                    <input
                        type="text"
                        placeholder="Search invoice number..."
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setPage(1);
                        }}
                        className="w-full bg-transparent text-xs text-app outline-none"
                    />

                    <button
                        type="button"
                        onClick={fetchInvoices}
                        className="text-muted transition hover:text-app"
                        title="Refresh"
                    >
                        <RefreshCw size={16} />
                    </button>

                </div>

                {/* INVOICE STATUS */}

                <div className="w-full lg:w-48">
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
                            { label: 'Cancelled', value: 'cancelled' },
                        ]}
                    />
                </div>

                {/* PAYMENT STATUS */}

                <div className="w-full lg:w-48">
                    <SelectInput
                        name="paymentStatus"
                        value={paymentStatus}
                        onChange={(e) => {
                            setPaymentStatus(e.target.value);
                            setPage(1);
                        }}
                        options={[
                            { label: 'All Payments', value: '' },
                            { label: 'Unpaid', value: 'unpaid' },
                            { label: 'Partially Paid', value: 'partially_paid' },
                            { label: 'Paid', value: 'paid' },
                            { label: 'Overdue', value: 'overdue' },
                        ]}
                    />
                </div>

            </div>

            {/* INVOICE TABLE */}
            <div className="bg-card border-app overflow-hidden rounded-xl border">
                <DynamicTable
                    loading={loading}
                    columns={columns}
                    data={invoices}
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
