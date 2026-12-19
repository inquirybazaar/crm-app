
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import toast from 'react-hot-toast';

import {
    ArrowLeft,
    Plus,
    Trash2,
    Save,
    Loader2,
    Receipt,
    FileText,
    LockKeyhole,
} from 'lucide-react';
import { hasPermission } from '@/utils/permissions';
import { useSelector } from 'react-redux';

const today = () => {
    const date = new Date();

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
};

const INITIAL_FORM = {
    leadId: '',
    quotationId: '',
    invoiceDate: today(),
    dueDate: '',
    discountType: 'fixed',
    discountValue: 0,
    gstPercentage: 18,
    paymentTerms: '',
    notes: '',
    termsAndConditions: '',
};

const inputClass =
    'border-app bg-app text-app h-10 w-full rounded-lg border px-3 text-xs outline-none focus:border-blue-500';

const roundMoney = (value) =>
    Math.round((Number(value) + Number.EPSILON) * 100) / 100;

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

export default function CreateInvoice() {
    const router = useRouter();
    const user = useSelector((state) => state.userAuth.user);
    const role = user?.roleId;

    // Main settings page access
    const canAdd = hasPermission(role, 'invoices', 'add');
    const [sourceType, setSourceType] = useState('direct');

    const [leads, setLeads] = useState([]);
    const [products, setProducts] = useState([]);
    const [quotations, setQuotations] = useState([]);

    const [selectedQuotation, setSelectedQuotation] = useState(null);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [quotationLoading, setQuotationLoading] = useState(false);

    const [form, setForm] = useState(INITIAL_FORM);

    const [items, setItems] = useState([
        { productId: '', quantity: 1 },
    ]);

    // ============================================================
    // FETCH LEADS, PRODUCTS AND QUOTATIONS
    // ============================================================

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);

            const results = await Promise.allSettled([
                axios.get('/api/user/lead/all', {
                    params: { page: 1, limit: 100 },
                }),

                axios.get('/api/user/products', {
                    params: { page: 1, limit: 100 },
                }),

                axios.get('/api/user/quotations', {
                    params: { page: 1, limit: 100 },
                }),
            ]);

            const [leadResult, productResult, quotationResult] = results;

            if (leadResult.status === 'fulfilled') {
                setLeads(
                    getList(leadResult.value.data, ['leads', 'results'])
                );
            } else {
                throw new Error('Failed to load leads');
            }

            if (productResult.status === 'fulfilled') {
                const fetchedProducts = getList(
                    productResult.value.data,
                    ['products', 'results']
                );

                setProducts(
                    fetchedProducts.filter(
                        (product) => product.status === 'active'
                    )
                );
            } else {
                throw new Error('Failed to load products');
            }

            if (quotationResult.status === 'fulfilled') {
                const fetchedQuotations = getList(
                    quotationResult.value.data,
                    ['quotations', 'results']
                );

                setQuotations(fetchedQuotations);
            } else {
                toast.error('Could not load quotations');
            }

        } catch (error) {
            toast.error(error.message || 'Failed to load invoice data');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    // ============================================================
    // FORM HANDLING
    // ============================================================

    const handleChange = (e) => {
        const { name, value } = e.target;

        setForm((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    // ============================================================
    // SELECT SOURCE TYPE
    // ============================================================

    const handleSourceChange = (value) => {
        setSourceType(value);

        setSelectedQuotation(null);

        setForm((prev) => ({
            ...prev,
            leadId: '',
            quotationId: '',
            discountType: 'fixed',
            discountValue: 0,
            gstPercentage: 18,
            paymentTerms: '',
            notes: '',
            termsAndConditions: '',
        }));

        setItems([
            { productId: '', quantity: 1 },
        ]);
    };

    // ============================================================
    // SELECT QUOTATION
    // ============================================================

    const handleQuotationSelect = async (e) => {
        const quotationId = e.target.value;

        setSelectedQuotation(null);

        setForm((prev) => ({
            ...prev,
            quotationId,
        }));

        if (!quotationId) return;

        try {
            setQuotationLoading(true);

            const { data } = await axios.get(
                `/api/user/quotations/${quotationId}`
            );

            const quotation = data.quotation;

            if (!quotation) {
                throw new Error('Quotation not found');
            }

            setSelectedQuotation(quotation);

            const lead = quotation.leadId;

            // Ensure the selected quotation's products are available
            // for display, even if they are not active in the catalogue.
            const quotationProducts = (quotation.items || [])
                .map((item) => item.productId)
                .filter(
                    (product) =>
                        product &&
                        typeof product === 'object'
                );

            setProducts((prev) => {
                const productMap = new Map();

                [...prev, ...quotationProducts].forEach((product) => {
                    productMap.set(product._id, product);
                });

                return [...productMap.values()];
            });

            setForm((prev) => ({
                ...prev,

                leadId: lead?._id || quotation.leadId || '',

                discountType: quotation.discountType || 'fixed',
                discountValue: quotation.discountValue || 0,
                gstPercentage: quotation.gstPercentage || 0,

                paymentTerms: quotation.paymentTerms || '',
                notes: quotation.notes || '',
                termsAndConditions: quotation.termsAndConditions || '',
            }));

        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                error.message ||
                'Failed to load quotation'
            );

            setSelectedQuotation(null);
        } finally {
            setQuotationLoading(false);
        }
    };

    // ============================================================
    // DIRECT PRODUCT HANDLING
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
    // CALCULATE DIRECT INVOICE
    // ============================================================

    const calculations = useMemo(() => {
        const selectedItems = items.map((item) => {
            const product = getProduct(item.productId);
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
                currency: currency || 'INR',
                maximumFractionDigits: 2,
            }).format(Number(amount || 0));
        } catch {
            return `${currency} ${Number(amount || 0).toLocaleString('en-IN')}`;
        }
    };

    // ============================================================
    // ACTIVE SUMMARY
    // ============================================================

    const summary = sourceType === 'quotation' && selectedQuotation
        ? {
            subtotal: Number(selectedQuotation.subtotal || 0),
            discountAmount: Number(selectedQuotation.discountAmount || 0),
            taxableAmount: Number(selectedQuotation.subtotal || 0) -
                Number(selectedQuotation.discountAmount || 0),
            gstAmount: Number(selectedQuotation.gstAmount || 0),
            totalAmount: Number(selectedQuotation.totalAmount || 0),
            currency: selectedQuotation.currency || 'INR',
        }
        : calculations;

    // ============================================================
    // SAVE INVOICE
    // ============================================================

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (sourceType === 'quotation') {
            if (!form.quotationId || !selectedQuotation) {
                return toast.error('Please select a quotation');
            }
        } else {
            if (!form.leadId) {
                return toast.error('Please select a customer lead');
            }

            if (
                items.length === 0 ||
                items.some((item) => !item.productId)
            ) {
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

            const currencies = new Set(
                selectedProducts.map(
                    (product) =>
                        (product.currency || 'INR').toUpperCase()
                )
            );

            if (currencies.size > 1) {
                return toast.error(
                    'All products must use the same currency'
                );
            }

            if (
                form.discountType === 'percentage' &&
                Number(form.discountValue) > 100
            ) {
                return toast.error('Discount cannot exceed 100%');
            }

            if (
                Number(form.discountValue) < 0 ||
                Number(form.gstPercentage) < 0 ||
                Number(form.gstPercentage) > 100
            ) {
                return toast.error('Enter valid discount and GST values');
            }
        }

        if (
            form.dueDate &&
            form.dueDate < form.invoiceDate
        ) {
            return toast.error(
                'Due date cannot be before invoice date'
            );
        }

        try {
            setSaving(true);

            const payload = {
                leadId: form.leadId,

                invoiceDate: form.invoiceDate,
                dueDate: form.dueDate || null,

                paymentTerms: form.paymentTerms,
                notes: form.notes,
                termsAndConditions: form.termsAndConditions,
            };

            if (sourceType === 'quotation') {
                payload.quotationId = form.quotationId;

                // The API copies the original quotation's product totals,
                // discount and GST. These values are included for clarity.
                payload.items = selectedQuotation.items.map((item) => ({
                    productId: item.productId?._id || item.productId,
                    quantity: item.quantity,
                }));
            } else {
                payload.items = items.map((item) => ({
                    productId: item.productId,
                    quantity: Number(item.quantity),
                }));

                payload.discountType = form.discountType;
                payload.discountValue = Number(form.discountValue);
                payload.gstPercentage = Number(form.gstPercentage);
            }

            const { data } = await axios.post(
                '/api/user/invoices',
                payload
            );

            toast.success(
                data.message || 'Invoice created successfully'
            );

            router.push('/invoices');

        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                'Failed to create invoice'
            );
        } finally {
            setSaving(false);
        }
    };

    if (!canAdd) {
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

            <div className="flex flex-wrap items-center justify-between gap-3">

                <div className="flex items-center gap-3">

                    <Link
                        href="/invoices"
                        className="hover-app rounded-lg border border-app p-2"
                    >
                        <ArrowLeft size={18} />
                    </Link>

                    <div>
                        <h1 className="text-xl font-semibold">
                            Create Invoice
                        </h1>

                        <p className="mt-1 text-xs text-muted">
                            Create an invoice for your customer.
                        </p>
                    </div>

                </div>

                <div className="rounded-xl bg-green-500/10 p-3 text-green-500">
                    <Receipt size={22} />
                </div>

            </div>

            {loading ? (
                <div className="flex min-h-60 items-center justify-center">
                    <Loader2
                        size={28}
                        className="animate-spin text-blue-500"
                    />
                </div>
            ) : (
                <form
                    onSubmit={handleSubmit}
                    className="space-y-6"
                >

                    {/* INVOICE SOURCE */}

                    <div className="bg-card border-app space-y-4 rounded-xl border p-5">

                        <h2 className="text-sm font-semibold">
                            Invoice Source
                        </h2>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

                            <button
                                type="button"
                                onClick={() => handleSourceChange('direct')}
                                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${sourceType === 'direct'
                                    ? 'border-blue-500 bg-blue-500/5'
                                    : 'border-app hover-app'
                                    }`}
                            >
                                <Receipt
                                    size={20}
                                    className={
                                        sourceType === 'direct'
                                            ? 'text-blue-500'
                                            : 'text-muted'
                                    }
                                />

                                <div>
                                    <p className="text-xs font-semibold">
                                        Direct Invoice
                                    </p>

                                    <p className="mt-1 text-[11px] text-muted">
                                        Create a new invoice using a lead and products.
                                    </p>
                                </div>
                            </button>

                            <button
                                type="button"
                                onClick={() => handleSourceChange('quotation')}
                                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${sourceType === 'quotation'
                                    ? 'border-blue-500 bg-blue-500/5'
                                    : 'border-app hover-app'
                                    }`}
                            >
                                <FileText
                                    size={20}
                                    className={
                                        sourceType === 'quotation'
                                            ? 'text-blue-500'
                                            : 'text-muted'
                                    }
                                />

                                <div>
                                    <p className="text-xs font-semibold">
                                        From Proposal
                                    </p>

                                    <p className="mt-1 text-[11px] text-muted">
                                        Create an invoice using an existing quotation.
                                    </p>
                                </div>
                            </button>

                        </div>

                    </div>

                    {/* SELECT QUOTATION */}

                    {sourceType === 'quotation' && (
                        <div className="bg-card border-app space-y-4 rounded-xl border p-5">

                            <h2 className="text-sm font-semibold">
                                Select Proposal
                            </h2>

                            <div>
                                <label className="mb-2 block text-xs font-medium">
                                    Quotation *
                                </label>

                                <select
                                    name="quotationId"
                                    value={form.quotationId}
                                    onChange={handleQuotationSelect}
                                    required
                                    className={inputClass}
                                >
                                    <option value="">
                                        Select quotation
                                    </option>

                                    {quotations.map((quotation) => (
                                        <option
                                            key={quotation._id}
                                            value={quotation._id}
                                        >
                                            {quotation.quotationNumber}
                                            {' - '}
                                            {quotation.leadId?.companyName ||
                                                quotation.leadId?.name ||
                                                'Customer'}
                                        </option>
                                    ))}
                                </select>

                                {quotations.length === 0 && (
                                    <p className="mt-2 text-[11px] text-orange-500">
                                        No quotations found.
                                    </p>
                                )}
                            </div>

                            {quotationLoading && (
                                <div className="flex items-center gap-2 text-xs text-muted">
                                    <Loader2 size={15} className="animate-spin" />
                                    Loading quotation...
                                </div>
                            )}

                            {selectedQuotation && (
                                <div className="space-y-3 rounded-xl border border-app bg-app/40 p-4">

                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <p className="text-xs font-semibold text-app">
                                                {selectedQuotation.quotationNumber}
                                            </p>

                                            <p className="mt-1 text-[11px] text-muted">
                                                {selectedQuotation.leadId?.companyName ||
                                                    selectedQuotation.leadId?.name ||
                                                    'Customer'}
                                            </p>
                                        </div>

                                        <span className="rounded-full bg-green-500/10 px-3 py-1 text-[10px] font-medium capitalize text-green-500">
                                            {selectedQuotation.status}
                                        </span>
                                    </div>

                                    <div className="flex flex-wrap justify-between gap-3 border-t border-app pt-3 text-xs">
                                        <span className="text-muted">
                                            Products: {selectedQuotation.items?.length || 0}
                                        </span>

                                        <span className="font-semibold text-app">
                                            {formatCurrency(
                                                selectedQuotation.totalAmount,
                                                selectedQuotation.currency
                                            )}
                                        </span>
                                    </div>

                                    <p className="text-[10px] text-muted">
                                        The original product quantities, amounts,
                                        discount and GST will be copied from this proposal.
                                    </p>

                                </div>
                            )}

                        </div>
                    )}

                    {/* CUSTOMER DETAILS */}

                    <div className="bg-card border-app space-y-5 rounded-xl border p-5">

                        <h2 className="text-sm font-semibold">
                            Invoice Details
                        </h2>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

                            {sourceType === 'direct' ? (
                                <div className="md:col-span-2">
                                    <label className="mb-2 block text-xs font-medium">
                                        Select Customer / Lead *
                                    </label>

                                    <select
                                        name="leadId"
                                        value={form.leadId}
                                        onChange={handleChange}
                                        required
                                        className={inputClass}
                                    >
                                        <option value="">
                                            Select customer
                                        </option>

                                        {leads.map((lead) => (
                                            <option
                                                key={lead._id}
                                                value={lead._id}
                                            >
                                                {lead.name}
                                                {lead.companyName
                                                    ? ` - ${lead.companyName}`
                                                    : ''}
                                            </option>
                                        ))}
                                    </select>

                                    {leads.length === 0 && (
                                        <p className="mt-2 text-[11px] text-orange-500">
                                            No leads found. Add a lead first.
                                        </p>
                                    )}
                                </div>
                            ) : (
                                selectedQuotation && (
                                    <div className="md:col-span-2">
                                        <label className="mb-2 block text-xs font-medium">
                                            Customer
                                        </label>

                                        <div className={`${inputClass} flex items-center`}>
                                            {selectedQuotation.leadId?.name || '-'}
                                            {selectedQuotation.leadId?.companyName
                                                ? ` - ${selectedQuotation.leadId.companyName}`
                                                : ''}
                                        </div>
                                    </div>
                                )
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

                    {/* DIRECT PRODUCTS */}

                    {sourceType === 'direct' && (
                        <div className="bg-card border-app space-y-5 rounded-xl border p-5">

                            <div className="flex flex-wrap items-center justify-between gap-3">

                                <div>
                                    <h2 className="text-sm font-semibold">
                                        Products & Services
                                    </h2>

                                    <p className="mt-1 text-[11px] text-muted">
                                        Select products and their quantities.
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={addProduct}
                                    className="flex items-center gap-2 rounded-lg border border-app px-3 py-2 text-xs font-medium transition hover-app"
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
                                                onChange={(e) => {
                                                    const selectedId = e.target.value;
                                                    const selectedProduct = getProduct(selectedId);

                                                    if (
                                                        selectedProduct &&
                                                        items.some(
                                                            (existing, i) =>
                                                                i !== index &&
                                                                existing.productId === selectedId
                                                        )
                                                    ) {
                                                        return toast.error(
                                                            'This product is already added'
                                                        );
                                                    }

                                                    if (selectedProduct) {
                                                        const existingProduct =
                                                            items
                                                                .map((existing) =>
                                                                    getProduct(existing.productId)
                                                                )
                                                                .find(Boolean);

                                                        if (
                                                            existingProduct &&
                                                            (existingProduct.currency || 'INR').toUpperCase() !==
                                                            (selectedProduct.currency || 'INR').toUpperCase()
                                                        ) {
                                                            return toast.error(
                                                                'All products must use the same currency'
                                                            );
                                                        }
                                                    }

                                                    updateItem(index, 'productId', selectedId);
                                                }}
                                                required
                                                className={inputClass}
                                            >
                                                <option value="">
                                                    Select product
                                                </option>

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
                                            className="mb-1 rounded-lg p-2 text-red-500 transition hover:bg-red-500/10 disabled:opacity-30"
                                            title="Remove product"
                                        >
                                            <Trash2 size={16} />
                                        </button>

                                    </div>
                                );
                            })}

                            {products.length === 0 && (
                                <p className="rounded-lg border border-dashed border-app py-5 text-center text-xs text-muted">
                                    No active products found. Add products to your catalogue first.
                                </p>
                            )}

                        </div>
                    )}

                    {/* DIRECT DISCOUNT AND GST */}

                    {sourceType === 'direct' && (
                        <div className="bg-card border-app space-y-5 rounded-xl border p-5">

                            <h2 className="text-sm font-semibold">
                                Discount & Tax
                            </h2>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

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

                            </div>

                        </div>
                    )}

                    {/* QUOTATION TOTAL SUMMARY */}

                    {sourceType === 'quotation' && selectedQuotation && (
                        <div className="bg-card border-app space-y-4 rounded-xl border p-5">

                            <h2 className="text-sm font-semibold">
                                Original Proposal Summary
                            </h2>

                            <div className="space-y-3 text-xs">

                                <div className="flex justify-between">
                                    <span className="text-muted">Subtotal</span>

                                    <span className="font-medium">
                                        {formatCurrency(
                                            summary.subtotal,
                                            summary.currency
                                        )}
                                    </span>
                                </div>

                                <div className="flex justify-between">
                                    <span className="text-muted">Discount</span>

                                    <span className="font-medium text-red-500">
                                        - {formatCurrency(
                                            summary.discountAmount,
                                            summary.currency
                                        )}
                                    </span>
                                </div>

                                <div className="flex justify-between">
                                    <span className="text-muted">
                                        Taxable Amount
                                    </span>

                                    <span className="font-medium">
                                        {formatCurrency(
                                            summary.taxableAmount,
                                            summary.currency
                                        )}
                                    </span>
                                </div>

                                <div className="flex justify-between">
                                    <span className="text-muted">
                                        GST ({selectedQuotation.gstPercentage || 0}%)
                                    </span>

                                    <span className="font-medium">
                                        {formatCurrency(
                                            summary.gstAmount,
                                            summary.currency
                                        )}
                                    </span>
                                </div>

                                <div className="border-app border-t pt-4">
                                    <div className="flex justify-between">
                                        <span className="font-semibold">
                                            Grand Total
                                        </span>

                                        <span className="text-lg font-bold text-green-500">
                                            {formatCurrency(
                                                summary.totalAmount,
                                                summary.currency
                                            )}
                                        </span>
                                    </div>
                                </div>

                            </div>

                        </div>
                    )}

                    {/* DIRECT TOTAL SUMMARY */}

                    {sourceType === 'direct' && (
                        <div className="bg-card border-app space-y-4 rounded-xl border p-5">

                            <h2 className="text-sm font-semibold">
                                Invoice Summary
                            </h2>

                            <div className="space-y-3 text-xs">

                                <div className="flex justify-between">
                                    <span className="text-muted">Subtotal</span>

                                    <span className="font-medium">
                                        {formatCurrency(
                                            summary.subtotal,
                                            summary.currency
                                        )}
                                    </span>
                                </div>

                                <div className="flex justify-between">
                                    <span className="text-muted">Discount</span>

                                    <span className="font-medium text-red-500">
                                        - {formatCurrency(
                                            summary.discountAmount,
                                            summary.currency
                                        )}
                                    </span>
                                </div>

                                <div className="flex justify-between">
                                    <span className="text-muted">Taxable Amount</span>

                                    <span className="font-medium">
                                        {formatCurrency(
                                            summary.taxableAmount,
                                            summary.currency
                                        )}
                                    </span>
                                </div>

                                <div className="flex justify-between">
                                    <span className="text-muted">
                                        GST ({Number(form.gstPercentage) || 0}%)
                                    </span>

                                    <span className="font-medium">
                                        {formatCurrency(
                                            summary.gstAmount,
                                            summary.currency
                                        )}
                                    </span>
                                </div>

                                <div className="border-app border-t pt-4">
                                    <div className="flex justify-between">
                                        <span className="font-semibold">
                                            Grand Total
                                        </span>

                                        <span className="text-lg font-bold text-green-500">
                                            {formatCurrency(
                                                summary.totalAmount,
                                                summary.currency
                                            )}
                                        </span>
                                    </div>
                                </div>

                            </div>

                        </div>
                    )}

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
                            href="/invoices"
                            className="hover-app rounded-lg border border-app px-5 py-2.5 text-xs font-medium"
                        >
                            Cancel
                        </Link>

                        <button
                            type="submit"
                            disabled={
                                saving ||
                                quotationLoading ||
                                (
                                    sourceType === 'quotation' &&
                                    !selectedQuotation
                                )
                            }
                            className="btn-primary flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-medium disabled:opacity-60"
                        >
                            {saving ? (
                                <Loader2 size={15} className="animate-spin" />
                            ) : (
                                <Save size={15} />
                            )}

                            {saving ? 'Creating...' : 'Create Invoice'}
                        </button>

                    </div>

                </form>
            )}

        </div>
    );
}
