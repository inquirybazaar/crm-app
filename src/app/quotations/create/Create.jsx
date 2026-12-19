
'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import axios from 'axios';
import toast from 'react-hot-toast';

import {
    ArrowLeft,
    Plus,
    Trash2,
    Loader2,
    Save,
    FileText,
    LockKeyhole,
} from 'lucide-react';
import { useSelector } from 'react-redux';
import { hasPermission } from '@/utils/permissions';

const INITIAL_FORM = {
    leadId: '',
    quotationDate: new Date().toLocaleDateString('en-CA'),
    validUntil: '',
    discountType: 'fixed',
    discountValue: 0,
    gstPercentage: 18,
    paymentTerms: '',
    deliveryTerms: '',
    notes: '',
    termsAndConditions: '',
};

const inputClass =
    'border-app bg-app text-app h-10 w-full rounded-lg border px-3 text-xs outline-none focus:border-blue-500';

const getList = (data, keys) => {
    if (Array.isArray(data)) return data;

    const sources = [
        data,
        data?.data,
        data?.result,
    ];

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

const roundMoney = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export default function CreateQuotation() {
    const router = useRouter();
    const user = useSelector((state) => state.userAuth.user);
    const role = user?.roleId;

    // Main settings page access
    const canAdd = hasPermission(role, 'quotations', 'add');
    const [leads, setLeads] = useState([]);
    const [products, setProducts] = useState([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [form, setForm] = useState(INITIAL_FORM);

    const [items, setItems] = useState([
        { productId: '', quantity: 1 },
    ]);

    // ============================================================
    // FETCH LEADS AND PRODUCTS
    // ============================================================

    useEffect(() => {
        const fetchData = async () => {
            try {
                setLoading(true);

                const [leadResponse, productResponse] = await Promise.all([
                    axios.get('/api/user/lead/all', {
                        params: { page: 1, limit: 100 },
                    }),
                    axios.get('/api/user/products', {
                        params: { page: 1, limit: 100 },
                    }),
                ]);

                setLeads(
                    getList(leadResponse.data, ['leads', 'results'])
                );

                const fetchedProducts = getList(
                    productResponse.data,
                    ['products', 'results']
                );

                setProducts(
                    fetchedProducts.filter(
                        (product) => product.status === 'active'
                    )
                );
            } catch (error) {
                toast.error(
                    error.response?.data?.message ||
                    'Failed to load leads and products'
                );
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);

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
    // PRODUCT HANDLING
    // ============================================================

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

    const getProduct = (productId) =>
        products.find(
            (product) => product._id === productId
        );

    // ============================================================
    // CALCULATIONS
    // ============================================================

    const calculations = useMemo(() => {
        const selectedItems = items.map((item) => {
            const product = getProduct(item.productId);
            const quantity = Number(item.quantity) || 0;
            const price = Number(product?.price) || 0;

            return {
                ...item,
                product,
                price,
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
                ? (subtotal * discountValue) / 100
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
            selectedItems,
            subtotal,
            discountAmount,
            taxableAmount,
            gstAmount,
            totalAmount,
            currency,
        };
    }, [items, products, form.discountType, form.discountValue, form.gstPercentage]);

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
    // SAVE QUOTATION
    // ============================================================

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!form.leadId) {
            return toast.error('Please select a customer lead');
        }

        if (items.length === 0 || items.some((item) => !item.productId)) {
            return toast.error('Please select all quotation products');
        }

        if (items.some((item) =>
            !Number.isFinite(Number(item.quantity)) ||
            Number(item.quantity) <= 0
        )) {
            return toast.error('Enter a valid quantity for all products');
        }

        if (
            items.some((item) =>
                items.filter((other) => other.productId === item.productId).length > 1
            )
        ) {
            return toast.error('A product can only be added once');
        }

        const selectedProducts = items
            .map((item) => getProduct(item.productId))
            .filter(Boolean);

        const currencies = new Set(
            selectedProducts.map(
                (product) => (product.currency || 'INR').toUpperCase()
            )
        );

        if (currencies.size > 1) {
            return toast.error(
                'Please select products with the same currency'
            );
        }

        if (
            form.discountType === 'percentage' &&
            Number(form.discountValue) > 100
        ) {
            return toast.error('Discount percentage cannot exceed 100');
        }

        if (
            Number(form.discountValue) < 0 ||
            Number(form.gstPercentage) < 0 ||
            Number(form.gstPercentage) > 100
        ) {
            return toast.error('Enter valid discount and GST values');
        }

        if (
            form.validUntil &&
            form.validUntil < form.quotationDate
        ) {
            return toast.error(
                'Valid until date cannot be before quotation date'
            );
        }

        try {
            setSaving(true);

            const payload = {
                leadId: form.leadId,

                items: items.map((item) => ({
                    productId: item.productId,
                    quantity: Number(item.quantity),
                })),

                discountType: form.discountType,
                discountValue: Number(form.discountValue),
                gstPercentage: Number(form.gstPercentage),

                quotationDate: form.quotationDate,
                validUntil: form.validUntil || null,

                paymentTerms: form.paymentTerms,
                deliveryTerms: form.deliveryTerms,
                notes: form.notes,
                termsAndConditions: form.termsAndConditions,
            };

            const { data } = await axios.post(
                '/api/user/quotations',
                payload
            );

            toast.success('Quotation created successfully');

            router.push('/quotations');
        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                'Failed to create quotation'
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

            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <Link
                        href="/quotations"
                        className="hover-app rounded-lg border border-app p-2"
                    >
                        <ArrowLeft size={18} />
                    </Link>

                    <div>
                        <h1 className="text-xl font-semibold">
                            Create Quotation
                        </h1>

                        <p className="mt-1 text-xs text-muted">
                            Create a quotation for your customer.
                        </p>
                    </div>
                </div>

                <div className="rounded-xl bg-blue-500/10 p-3 text-blue-500">
                    <FileText size={22} />
                </div>
            </div>

            {loading ? (
                <div className="flex min-h-60 items-center justify-center">
                    <Loader2 className="animate-spin text-blue-500" size={28} />
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="space-y-6">

                    {/* CUSTOMER AND DATES */}

                    <div className="bg-card border-app space-y-5 rounded-xl border p-5">
                        <h2 className="text-sm font-semibold">
                            Customer & Quotation Details
                        </h2>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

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
                                    <option value="">Select customer</option>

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

                            <div>
                                <label className="mb-2 block text-xs font-medium">
                                    Quotation Date *
                                </label>

                                <input
                                    type="date"
                                    name="quotationDate"
                                    value={form.quotationDate}
                                    onChange={handleChange}
                                    required
                                    className={inputClass}
                                />
                            </div>

                            <div>
                                <label className="mb-2 block text-xs font-medium">
                                    Valid Until
                                </label>

                                <input
                                    type="date"
                                    name="validUntil"
                                    min={form.quotationDate}
                                    value={form.validUntil}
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
                                    Select products and enter their quantities.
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
                            const lineTotal = product
                                ? roundMoney(
                                    Number(product.price) *
                                    Number(item.quantity || 0)
                                )
                                : 0;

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
                                                    items.some((existing, i) =>
                                                        i !== index &&
                                                        existing.productId === selectedId
                                                    )
                                                ) {
                                                    return toast.error(
                                                        'This product is already added'
                                                    );
                                                }

                                                if (selectedProduct) {
                                                    const existingCurrency =
                                                        items
                                                            .map((existing) => getProduct(existing.productId))
                                                            .find(Boolean)?.currency || 'INR';

                                                    if (
                                                        existingCurrency.toUpperCase() !==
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
                                                >
                                                    {productItem.name}
                                                    {productItem.sku
                                                        ? ` (${productItem.sku})`
                                                        : ''}
                                                </option>
                                            ))}
                                        </select>

                                        {/* {product?.description && (
                                            <p className="mt-1 truncate text-[10px] text-muted">
                                                {product.description}
                                            </p>
                                        )} */}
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
                                        className="mb-1 rounded-lg p-2 text-red-500 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-30"
                                        title="Remove product"
                                    >
                                        <Trash2 size={17} />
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
                                    <option value="fixed">
                                        Fixed Amount
                                    </option>

                                    <option value="percentage">
                                        Percentage (%)
                                    </option>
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
                                not separately on each product.
                            </p>

                        </div>

                        {/* TOTAL SUMMARY */}

                        <div className="bg-card border-app space-y-4 rounded-xl border p-5">

                            <h2 className="text-sm font-semibold">
                                Quotation Summary
                            </h2>

                            <div className="space-y-3 text-xs">

                                <div className="flex justify-between gap-3">
                                    <span className="text-muted">
                                        Subtotal
                                    </span>

                                    <span className="font-medium">
                                        {formatCurrency(
                                            calculations.subtotal,
                                            calculations.currency
                                        )}
                                    </span>
                                </div>

                                <div className="flex justify-between gap-3">
                                    <span className="text-muted">
                                        Discount
                                    </span>

                                    <span className="font-medium text-red-500">
                                        - {formatCurrency(
                                            calculations.discountAmount,
                                            calculations.currency
                                        )}
                                    </span>
                                </div>

                                <div className="flex justify-between gap-3">
                                    <span className="text-muted">
                                        Taxable Amount
                                    </span>

                                    <span className="font-medium">
                                        {formatCurrency(
                                            calculations.taxableAmount,
                                            calculations.currency
                                        )}
                                    </span>
                                </div>

                                <div className="flex justify-between gap-3">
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
                                    <div className="flex items-center justify-between gap-3">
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

                    {/* ADDITIONAL DETAILS */}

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
                                    Delivery Terms
                                </label>

                                <textarea
                                    name="deliveryTerms"
                                    value={form.deliveryTerms}
                                    onChange={handleChange}
                                    rows={3}
                                    placeholder="Enter delivery terms"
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
                                    placeholder="Enter additional notes"
                                    className={`${inputClass} h-auto py-3`}
                                />
                            </div>

                            <div>
                                <label className="mb-2 block text-xs font-medium">
                                    Terms & Conditions
                                </label>

                                <textarea
                                    name="termsAndConditions"
                                    value={form.termsAndConditions}
                                    onChange={handleChange}
                                    rows={3}
                                    placeholder="Enter terms and conditions"
                                    className={`${inputClass} h-auto py-3`}
                                />
                            </div>

                        </div>
                    </div>

                    {/* ACTIONS */}

                    <div className="flex flex-wrap justify-end gap-3">

                        <Link
                            href="/quotations"
                            className="hover-app rounded-lg border border-app px-5 py-2.5 text-xs font-medium"
                        >
                            Cancel
                        </Link>

                        <button
                            type="submit"
                            disabled={saving || loading}
                            className="btn-primary flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-medium disabled:opacity-60"
                        >
                            {saving ? (
                                <Loader2 size={15} className="animate-spin" />
                            ) : (
                                <Save size={15} />
                            )}

                            {saving ? 'Saving...' : 'Create Quotation'}
                        </button>

                    </div>

                </form>
            )}
        </div>
    );
}
