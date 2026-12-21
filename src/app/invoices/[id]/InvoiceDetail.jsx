
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import axios from 'axios';
import toast from 'react-hot-toast';

import {
    ArrowLeft,
    Save,
    Loader2,
    Plus,
    Trash2,
    LockKeyhole,
} from 'lucide-react';
import { useSelector } from 'react-redux';
import { hasPermission } from '@/utils/permissions';

const inputClass =
    'border-app bg-app text-app h-10 w-full rounded-lg border px-3 text-xs outline-none focus:border-blue-500';

const getList = (data, keys) => {
    const sources = [data, data?.data, data?.result];

    for (const source of sources) {
        if (Array.isArray(source)) return source;

        for (const key of keys) {
            if (Array.isArray(source?.[key])) {
                return source[key];
            }
        }
    }

    return [];
};

const toDateInput = (value) => {
    if (!value) return '';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return '';

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
};

const roundMoney = (value) =>
    Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const INITIAL_FORM = {
    leadId: '',
    status: 'draft',
    paymentStatus: 'unpaid',
    paidAmount: 0,
    invoiceDate: '',
    dueDate: '',
    discountType: 'fixed',
    discountValue: 0,
    gstPercentage: 0,
    paymentTerms: '',
    notes: '',
    termsAndConditions: '',
};

export default function EditInvoice() {
    const user = useSelector((state) => state.userAuth.user);
    const role = user?.roleId;

    // Main settings page access
    const canEdit = hasPermission(role, 'invoices', 'edit');
    const params = useParams();
    const router = useRouter();

    const id = params?.id;

    const [invoiceNumber, setInvoiceNumber] = useState('');
    const [invoiceStatus, setInvoiceStatus] = useState('');
    const [paymentStatus, setPaymentStatus] = useState('');

    const [leads, setLeads] = useState([]);
    const [products, setProducts] = useState([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [form, setForm] = useState(INITIAL_FORM);

    const [items, setItems] = useState([
        { productId: '', quantity: 1 },
    ]);

    // ============================================================
    // FETCH INVOICE, LEADS AND PRODUCTS
    // ============================================================

    const fetchData = useCallback(async () => {
        if (!id) return;

        try {
            setLoading(true);

            const [
                invoiceResponse,
                leadResponse,
                productResponse,
            ] = await Promise.all([
                axios.get(`/api/user/invoices/${id}`),

                axios.get('/api/user/lead/all', {
                    params: { page: 1, limit: 100 },
                }),

                axios.get('/api/user/products', {
                    params: { page: 1, limit: 100 },
                }),
            ]);

            const invoice = invoiceResponse.data.invoice;

            if (!invoice) {
                throw new Error('Invoice not found');
            }

            if (invoice.status === 'cancelled') {
                throw new Error('Cancelled invoices cannot be edited');
            }

            setInvoiceNumber(invoice.invoiceNumber || '');
            setInvoiceStatus(invoice.status || 'draft');
            setPaymentStatus(invoice.paymentStatus || 'unpaid');

            const fetchedLeads = getList(
                leadResponse.data,
                ['leads', 'results']
            );

            const fetchedProducts = getList(
                productResponse.data,
                ['products', 'results']
            );

            // Keep the current customer available.
            const currentLead = invoice.leadId;

            const allLeads = [...fetchedLeads];

            if (
                currentLead &&
                typeof currentLead === 'object' &&
                !allLeads.some((lead) => lead._id === currentLead._id)
            ) {
                allLeads.push(currentLead);
            }

            // Include existing invoice products, even if inactive.
            const existingProducts = (invoice.items || [])
                .map((item) => item.productId)
                .filter(
                    (product) =>
                        product &&
                        typeof product === 'object'
                );

            const productMap = new Map();

            [...fetchedProducts, ...existingProducts].forEach((product) => {
                productMap.set(product._id, product);
            });

            setLeads(allLeads);
            setProducts([...productMap.values()]);

            setForm({
                leadId: currentLead?._id || invoice.leadId || '',
                status: invoice.status || 'draft',
                paymentStatus: invoice.paymentStatus || 'unpaid',
                paidAmount: invoice.paidAmount ?? 0,
                invoiceDate: toDateInput(invoice.invoiceDate),
                dueDate: toDateInput(invoice.dueDate),

                discountType: invoice.discountType || 'fixed',
                discountValue: invoice.discountValue ?? 0,
                gstPercentage: invoice.gstPercentage ?? 0,

                paymentTerms: invoice.paymentTerms || '',
                notes: invoice.notes || '',
                termsAndConditions: invoice.termsAndConditions || '',
            });

            setItems(
                (invoice.items || []).map((item) => ({
                    productId:
                        item.productId?._id ||
                        item.productId ||
                        '',
                    quantity: item.quantity || 1,
                }))
            );

        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                error.message ||
                'Failed to load invoice'
            );
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    // ============================================================
    // FORM HANDLING
    // ============================================================

    const handleChange = (e) => {
        const { name, value } = e.target;

        setForm((prev) => {
            if (name === 'paymentStatus') {
                return {
                    ...prev,
                    paymentStatus: value,
                    paidAmount:
                        value === 'paid'
                            ? calculations.totalAmount
                            : ['unpaid', 'overdue'].includes(value)
                                ? 0
                                : prev.paidAmount,
                };
            }

            return {
                ...prev,
                [name]: value,
            };
        });
    };

    // ============================================================
    // PRODUCT HANDLING
    // ============================================================

    const getProduct = (productId) =>
        products.find((product) => product._id === productId);

    const addProduct = () => {
        setItems((prev) => [
            ...prev,
            { productId: '', quantity: 1 },
        ]);
    };

    const removeProduct = (index) => {
        setItems((prev) => prev.filter((_, i) => i !== index));
    };

    const updateItem = (index, field, value) => {
        setItems((prev) =>
            prev.map((item, i) =>
                i === index
                    ? { ...item, [field]: value }
                    : item
            )
        );
    };

    // ============================================================
    // CALCULATIONS
    // ============================================================

    const calculations = useMemo(() => {
        const selectedItems = items.map((item) => {
            const product = products.find(
                (product) => product._id === item.productId
            );

            const quantity = Number(item.quantity) || 0;
            const price = Number(product?.price) || 0;

            return {
                ...item,
                product,
                quantity,
                total: roundMoney(price * quantity),
            };
        });

        const subtotal = roundMoney(
            selectedItems.reduce(
                (sum, item) => sum + item.total,
                0
            )
        );

        const discountValue = Number(form.discountValue) || 0;
        const gstPercentage = Number(form.gstPercentage) || 0;

        const discountAmount = roundMoney(
            form.discountType === 'percentage'
                ? subtotal * discountValue / 100
                : Math.min(discountValue, subtotal)
        );

        const taxableAmount = roundMoney(
            subtotal - discountAmount
        );

        const gstAmount = roundMoney(
            taxableAmount * gstPercentage / 100
        );

        const totalAmount = roundMoney(
            taxableAmount + gstAmount
        );

        const currency =
            selectedItems.find((item) => item.product)?.product.currency ||
            'INR';

        return {
            subtotal,
            discountAmount,
            taxableAmount,
            gstAmount,
            totalAmount,
            currency,
        };
    }, [
        items,
        products,
        form.discountType,
        form.discountValue,
        form.gstPercentage,
    ]);

    // ============================================================
    // CURRENCY FORMAT
    // ============================================================

    const formatCurrency = (amount, currency = 'INR') => {
        try {
            return new Intl.NumberFormat('en-IN', {
                style: 'currency',
                currency,
                maximumFractionDigits: 2,
            }).format(Number(amount || 0));
        } catch {
            return `${currency} ${Number(amount || 0).toLocaleString('en-IN')}`;
        }
    };

    // ============================================================
    // UPDATE INVOICE
    // ============================================================

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!form.leadId) {
            return toast.error('Please select a customer');
        }

        if (items.length === 0 || items.some((item) => !item.productId)) {
            return toast.error('Please select all invoice products');
        }

        if (
            items.some((item) =>
                !Number.isFinite(Number(item.quantity)) ||
                Number(item.quantity) <= 0
            )
        ) {
            return toast.error('Enter valid product quantities');
        }

        const productIds = items.map((item) => item.productId);

        if (new Set(productIds).size !== productIds.length) {
            return toast.error('A product can only be added once');
        }

        const selectedProducts = items
            .map((item) => getProduct(item.productId))
            .filter(Boolean);

        if (selectedProducts.length !== items.length) {
            return toast.error('One or more products are unavailable');
        }

        const currencies = new Set(
            selectedProducts.map(
                (product) => (product.currency || 'INR').toUpperCase()
            )
        );

        if (currencies.size > 1) {
            return toast.error('All products must use the same currency');
        }

        const discountValue = Number(form.discountValue);
        const gstPercentage = Number(form.gstPercentage);

        if (
            !Number.isFinite(discountValue) ||
            discountValue < 0 ||
            (
                form.discountType === 'percentage' &&
                discountValue > 100
            )
        ) {
            return toast.error('Enter a valid discount value');
        }

        if (
            !Number.isFinite(gstPercentage) ||
            gstPercentage < 0 ||
            gstPercentage > 100
        ) {
            return toast.error('Enter a valid GST percentage');
        }

        if (
            form.dueDate &&
            form.dueDate < form.invoiceDate
        ) {
            return toast.error('Due date cannot be before invoice date');
        }

        // The API refuses any edit that would make the new total
        // lower than the amount already paid.
        if (calculations.totalAmount < 0) {
            return toast.error('Invalid invoice total');
        }

        let finalPaidAmount = 0;

        if (form.paymentStatus === 'paid') {
            finalPaidAmount = calculations.totalAmount;
        }

        if (form.paymentStatus === 'partially_paid') {
            finalPaidAmount = Number(form.paidAmount);

            if (
                !Number.isFinite(finalPaidAmount) ||
                finalPaidAmount <= 0 ||
                finalPaidAmount >= calculations.totalAmount
            ) {
                return toast.error(
                    'Paid amount must be greater than zero and less than the invoice total'
                );
            }
        }

        try {
            setSaving(true);

            const payload = {
                leadId: form.leadId,
                status: form.status,
                paymentStatus: form.paymentStatus,
                paidAmount: finalPaidAmount,

                items: items.map((item) => ({
                    productId: item.productId,
                    quantity: Number(item.quantity),
                })),

                discountType: form.discountType,
                discountValue,
                gstPercentage,

                invoiceDate: form.invoiceDate,
                dueDate: form.dueDate || null,

                paymentTerms: form.paymentTerms,
                notes: form.notes,
                termsAndConditions: form.termsAndConditions,
            };

            const { data } = await axios.put(
                `/api/user/invoices/${id}`,
                payload
            );

            toast.success(
                data.message || 'Invoice updated successfully'
            );

            router.push(`/invoices`);

        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                'Failed to update invoice'
            );
        } finally {
            setSaving(false);
        }
    };

    // ============================================================
    // LOADING
    // ============================================================

    if (loading) {
        return (
            <div className="flex min-h-[calc(100vh-64px)] bg-surface items-center justify-center">
                <Loader2
                    size={28}
                    className="animate-spin text-blue-500"
                />
            </div>
        );
    }

    if (!canEdit) {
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
        <div className="min-h-[calc(100vh-64px)] space-y-6 bg-surface p-4 text-app md:p-6">

            {/* HEADER */}

            <div className="flex flex-wrap items-center justify-between gap-3">

                <div className="flex items-center gap-3">
                    <Link
                        href={`/invoices`}
                        className="hover-app rounded-lg border border-app p-2"
                    >
                        <ArrowLeft size={18} />
                    </Link>

                    <div>
                        <h1 className="text-xl font-semibold">
                            Edit Invoice
                        </h1>

                        <p className="mt-1 text-xs text-muted">
                            {invoiceNumber}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-blue-500/10 px-3 py-1 text-[10px] font-medium capitalize text-blue-500">
                        {invoiceStatus}
                    </span>

                    <span className="rounded-full bg-orange-500/10 px-3 py-1 text-[10px] font-medium capitalize text-orange-500">
                        {paymentStatus.replaceAll('_', ' ')}
                    </span>
                </div>

            </div>

            {/* PAID AMOUNT NOTICE */}

            <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-4">
                <p className="text-xs text-muted">
                    Existing payments will be preserved when the invoice
                    is updated. The new invoice total cannot be lower than
                    the amount already paid.
                </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">

                {/* CUSTOMER AND DATES */}

                <div className="bg-card border-app space-y-5 rounded-xl border p-5">

                    <h2 className="text-sm font-semibold">
                        Customer & Invoice Details
                    </h2>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="md:col-span-2">
                            <label className="mb-2 block text-xs font-medium">
                                Customer / Lead *
                            </label>

                            <select
                                name="leadId"
                                value={form.leadId}
                                onChange={handleChange}
                                required
                                className={inputClass}
                            >
                                <option value="">Select customer</option>

                                {leads.map((lead) => (
                                    <option key={lead._id} value={lead._id}>
                                        {lead.name}
                                        {lead.companyName
                                            ? ` - ${lead.companyName}`
                                            : ''}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="mb-2 block text-xs font-medium">
                                Invoice Status *
                            </label>

                            <select
                                name="status"
                                value={form.status}
                                onChange={handleChange}
                                className={inputClass}
                            >
                                <option value="draft">Draft</option>
                                <option value="sent">Sent</option>
                                <option value="cancelled">Cancelled</option>
                            </select>
                        </div>

                        <div>
                            <label className="mb-2 block text-xs font-medium">
                                Payment Status *
                            </label>

                            <select
                                name="paymentStatus"
                                value={form.paymentStatus}
                                onChange={handleChange}
                                className={inputClass}
                            >
                                <option value="unpaid">Unpaid</option>
                                <option value="partially_paid">Partially Paid</option>
                                <option value="paid">Paid</option>
                                <option value="overdue">Overdue</option>
                            </select>
                        </div>

                        {['paid', 'partially_paid'].includes(form.paymentStatus) && (
                            <div>
                                <label className="mb-2 block text-xs font-medium">
                                    Paid Amount *
                                </label>

                                <input
                                    type="number"
                                    name="paidAmount"
                                    min="0"
                                    max={calculations.totalAmount}
                                    step="0.01"
                                    value={
                                        form.paymentStatus === 'paid'
                                            ? calculations.totalAmount
                                            : form.paidAmount
                                    }
                                    disabled={form.paymentStatus === 'paid'}
                                    onChange={handleChange}
                                    required
                                    className={`${inputClass} ${form.paymentStatus === 'paid'
                                        ? 'cursor-not-allowed opacity-70'
                                        : ''
                                        }`}
                                />

                                <p className="mt-1 text-[10px] text-muted">
                                    {form.paymentStatus === 'paid'
                                        ? 'Full invoice amount is automatically marked as paid.'
                                        : 'Enter the amount received from the customer.'}
                                </p>
                            </div>
                        )}

                        <div>
                            <label className="mb-2 block text-xs font-medium">
                                Invoice Date *
                            </label>

                            <input
                                type="date"
                                name="invoiceDate"
                                value={form.invoiceDate}
                                onChange={handleChange}
                                required
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className="mb-2 block text-xs font-medium">
                                Due Date
                            </label>

                            <input
                                type="date"
                                name="dueDate"
                                min={form.invoiceDate}
                                value={form.dueDate}
                                onChange={handleChange}
                                className={inputClass}
                            />
                        </div>
                    </div>
                </div>

                {/* PRODUCTS */}

                <div className="bg-card border-app space-y-5 rounded-xl border p-5">

                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-sm font-semibold">
                                Products & Services
                            </h2>

                            <p className="mt-1 text-[11px] text-muted">
                                Update products and quantities.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={addProduct}
                            className="flex items-center gap-2 rounded-lg border border-app px-3 py-2 text-xs font-medium hover-app"
                        >
                            <Plus size={15} />
                            Add Product
                        </button>
                    </div>

                    {items.map((item, index) => {
                        const product = getProduct(item.productId);

                        const lineTotal = roundMoney(
                            Number(product?.price || 0) *
                            Number(item.quantity || 0)
                        );

                        return (
                            <div
                                key={index}
                                className="grid grid-cols-1 items-end gap-3 rounded-xl border border-app bg-app/30 p-4 md:grid-cols-[2fr_1fr_1fr_1fr_auto]"
                            >

                                <div>
                                    <label className="mb-2 block text-xs font-medium">
                                        Product *
                                    </label>

                                    <select
                                        value={item.productId}
                                        onChange={(e) =>
                                            updateItem(
                                                index,
                                                'productId',
                                                e.target.value
                                            )
                                        }
                                        required
                                        className={inputClass}
                                    >
                                        <option value="">Select product</option>

                                        {products.map((productItem) => (
                                            <option
                                                key={productItem._id}
                                                value={productItem._id}
                                                disabled={items.some(
                                                    (existing, i) =>
                                                        i !== index &&
                                                        existing.productId === productItem._id
                                                )}
                                            >
                                                {productItem.name}
                                                {productItem.sku
                                                    ? ` (${productItem.sku})`
                                                    : ''}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="mb-2 block text-xs font-medium">
                                        Price
                                    </label>

                                    <div className={`${inputClass} flex items-center`}>
                                        {formatCurrency(
                                            product?.price || 0,
                                            product?.currency || 'INR'
                                        )}
                                    </div>
                                </div>

                                <div>
                                    <label className="mb-2 block text-xs font-medium">
                                        Quantity *
                                    </label>

                                    <input
                                        type="number"
                                        min="0.01"
                                        step="0.01"
                                        value={item.quantity}
                                        onChange={(e) =>
                                            updateItem(
                                                index,
                                                'quantity',
                                                e.target.value
                                            )
                                        }
                                        required
                                        className={inputClass}
                                    />
                                </div>

                                <div>
                                    <label className="mb-2 block text-xs font-medium">
                                        Total
                                    </label>

                                    <div className={`${inputClass} flex items-center font-semibold`}>
                                        {formatCurrency(
                                            lineTotal,
                                            product?.currency || 'INR'
                                        )}
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => removeProduct(index)}
                                    disabled={items.length === 1}
                                    className="mb-1 rounded-lg p-2 text-red-500 hover:bg-red-500/10 disabled:opacity-30"
                                    title="Remove product"
                                >
                                    <Trash2 size={16} />
                                </button>

                            </div>
                        );
                    })}
                </div>

                {/* DISCOUNT AND GST */}

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">

                    <div className="bg-card border-app space-y-5 rounded-xl border p-5">

                        <h2 className="text-sm font-semibold">
                            Discount & Tax
                        </h2>

                        <div>
                            <label className="mb-2 block text-xs font-medium">
                                Discount Type
                            </label>

                            <select
                                name="discountType"
                                value={form.discountType}
                                onChange={handleChange}
                                className={inputClass}
                            >
                                <option value="fixed">Fixed Amount</option>
                                <option value="percentage">Percentage (%)</option>
                            </select>
                        </div>

                        <div>
                            <label className="mb-2 block text-xs font-medium">
                                Discount Value
                            </label>

                            <input
                                type="number"
                                name="discountValue"
                                min="0"
                                max={
                                    form.discountType === 'percentage'
                                        ? 100
                                        : undefined
                                }
                                step="0.01"
                                value={form.discountValue}
                                onChange={handleChange}
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className="mb-2 block text-xs font-medium">
                                GST Percentage (%)
                            </label>

                            <input
                                type="number"
                                name="gstPercentage"
                                min="0"
                                max="100"
                                step="0.01"
                                value={form.gstPercentage}
                                onChange={handleChange}
                                className={inputClass}
                            />
                        </div>

                        <p className="text-[10px] text-muted">
                            GST is calculated on the discounted subtotal,
                            not on individual product lines.
                        </p>
                    </div>

                    {/* SUMMARY */}

                    <div className="bg-card border-app space-y-4 rounded-xl border p-5">

                        <h2 className="text-sm font-semibold">
                            Invoice Summary
                        </h2>

                        <div className="space-y-3 text-xs">

                            <div className="flex justify-between">
                                <span className="text-muted">Subtotal</span>
                                <span className="font-medium">
                                    {formatCurrency(
                                        calculations.subtotal,
                                        calculations.currency
                                    )}
                                </span>
                            </div>

                            <div className="flex justify-between">
                                <span className="text-muted">Discount</span>
                                <span className="font-medium text-red-500">
                                    - {formatCurrency(
                                        calculations.discountAmount,
                                        calculations.currency
                                    )}
                                </span>
                            </div>

                            <div className="flex justify-between">
                                <span className="text-muted">Taxable Amount</span>
                                <span className="font-medium">
                                    {formatCurrency(
                                        calculations.taxableAmount,
                                        calculations.currency
                                    )}
                                </span>
                            </div>

                            <div className="flex justify-between">
                                <span className="text-muted">
                                    GST ({Number(form.gstPercentage) || 0}%)
                                </span>
                                <span className="font-medium">
                                    {formatCurrency(
                                        calculations.gstAmount,
                                        calculations.currency
                                    )}
                                </span>
                            </div>

                            <div className="border-app border-t pt-4">
                                <div className="flex justify-between">
                                    <span className="font-semibold">
                                        Grand Total
                                    </span>

                                    <span className="text-lg font-bold text-blue-500">
                                        {formatCurrency(
                                            calculations.totalAmount,
                                            calculations.currency
                                        )}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* ADDITIONAL INFORMATION */}

                <div className="bg-card border-app space-y-5 rounded-xl border p-5">

                    <h2 className="text-sm font-semibold">
                        Additional Information
                    </h2>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

                        <div>
                            <label className="mb-2 block text-xs font-medium">
                                Payment Terms
                            </label>

                            <textarea
                                name="paymentTerms"
                                value={form.paymentTerms}
                                onChange={handleChange}
                                rows={3}
                                placeholder="Enter payment terms"
                                className={`${inputClass} h-auto py-3`}
                            />
                        </div>

                        <div>
                            <label className="mb-2 block text-xs font-medium">
                                Notes
                            </label>

                            <textarea
                                name="notes"
                                value={form.notes}
                                onChange={handleChange}
                                rows={3}
                                placeholder="Enter notes"
                                className={`${inputClass} h-auto py-3`}
                            />
                        </div>

                        <div className="md:col-span-2">
                            <label className="mb-2 block text-xs font-medium">
                                Terms & Conditions
                            </label>

                            <textarea
                                name="termsAndConditions"
                                value={form.termsAndConditions}
                                onChange={handleChange}
                                rows={4}
                                placeholder="Enter terms and conditions"
                                className={`${inputClass} h-auto py-3`}
                            />
                        </div>

                    </div>
                </div>

                {/* ACTIONS */}

                <div className="flex flex-wrap justify-end gap-3">

                    <Link
                        href={`/invoices`}
                        className="hover-app rounded-lg border border-app px-5 py-2.5 text-xs font-medium"
                    >
                        Cancel
                    </Link>

                    <button
                        type="submit"
                        disabled={saving}
                        className="btn-primary flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-medium disabled:opacity-60"
                    >
                        {saving ? (
                            <Loader2 size={15} className="animate-spin" />
                        ) : (
                            <Save size={15} />
                        )}

                        {saving ? 'Updating...' : 'Update Invoice'}
                    </button>

                </div>

            </form>
        </div>
    );
}
