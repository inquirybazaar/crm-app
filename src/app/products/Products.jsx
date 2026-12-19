
'use client';

import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import {
    Plus,
    Search,
    Trash2,
    Loader2,
    RefreshCw,
    ImagePlus,
    X,
    Image as ImageIcon,
    SquarePen,
    LockKeyhole,
} from 'lucide-react';
import Input from '@/components/user/ui/Input';
import DynamicTable from '@/components/user/ui/DynamicTable';
import Modal from '@/components/user/ui/Modal';
import SelectInput from '@/components/user/ui/SelectInput';
import TextArea from '@/components/user/ui/TextArea';
import { useSelector } from 'react-redux';
import { hasPermission } from '@/utils/permissions';
import Link from 'next/link';

const INITIAL_FORM = {
    name: '',
    sku: '',
    description: '',
    price: '',
    currency: 'INR',
    unit: 'Piece',
    status: 'active',
    specifications: [],
};

export default function Products() {
    const user = useSelector((state) => state.userAuth.user);
    const role = user?.roleId;

    // Main settings page access
    const canAccess = hasPermission(role, 'products', 'access');
    const canAdd = hasPermission(role, 'products', 'add');
    const canEdit = hasPermission(role, 'products', 'edit');
    const canDelete = hasPermission(role, 'products', 'delete');
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [imageFile, setImageFile] = useState(null);
    const [imagePreview, setImagePreview] = useState('');
    const [removeImage, setRemoveImage] = useState(false);
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [rowsPerPage, setRowsPerPage] = useState(25);
    const [total, setTotal] = useState(0);

    const [showModal, setShowModal] = useState(false);
    const [editingId, setEditingId] = useState(null);

    const [form, setForm] = useState(INITIAL_FORM);

    // ============================================================
    // FETCH PRODUCTS
    // ============================================================

    const fetchProducts = useCallback(async () => {
        try {
            setLoading(true);

            const { data } = await axios.get('/api/user/products', {
                params: {
                    search,
                    page,
                    limit: rowsPerPage,
                },
            });

            setProducts(data.products || []);
            setTotal(data.pagination?.total || 0);
        } catch (error) {
            toast.error(
                error.response?.data?.message || 'Failed to load products'
            );
        } finally {
            setLoading(false);
        }
    }, [search, page, rowsPerPage]);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchProducts();
        }, 300);

        return () => clearTimeout(timer);
    }, [fetchProducts]);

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
    // IMAGE HANDLING
    // ============================================================

    const handleImageChange = (e) => {
        const file = e.target.files?.[0];

        if (!file) return;

        const allowedTypes = [
            'image/jpeg',
            'image/png',
            'image/webp',
        ];

        if (!allowedTypes.includes(file.type)) {
            toast.error('Only JPG, PNG and WEBP images are allowed');
            e.target.value = '';
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            toast.error('Image size cannot exceed 5MB');
            e.target.value = '';
            return;
        }

        setImageFile(file);
        setImagePreview(URL.createObjectURL(file));
        setRemoveImage(false);
    };

    const clearImage = () => {
        setImageFile(null);
        setImagePreview('');
        setRemoveImage(true);
    };

    const resetImage = () => {
        setImageFile(null);
        setImagePreview('');
        setRemoveImage(false);
    };

    // ============================================================
    // SPECIFICATIONS
    // ============================================================

    const addSpecification = () => {
        setForm((prev) => ({
            ...prev,
            specifications: [
                ...prev.specifications,
                { label: '', value: '' },
            ],
        }));
    };

    const updateSpecification = (index, field, value) => {
        setForm((prev) => ({
            ...prev,
            specifications: prev.specifications.map((item, i) =>
                i === index
                    ? { ...item, [field]: value }
                    : item
            ),
        }));
    };

    const removeSpecification = (index) => {
        setForm((prev) => ({
            ...prev,
            specifications: prev.specifications.filter(
                (_, i) => i !== index
            ),
        }));
    };

    // ============================================================
    // OPEN ADD MODAL
    // ============================================================
    const openAddModal = () => {
        setEditingId(null);
        setForm({ ...INITIAL_FORM });
        resetImage();
        setShowModal(true);
    };

    // ============================================================
    // OPEN EDIT MODAL
    // ============================================================
    const openEditModal = (product) => {
        setEditingId(product._id);

        setForm({
            name: product.name || '',
            sku: product.sku || '',
            description: product.description || '',
            price: product.price ?? '',
            currency: product.currency || 'INR',
            unit: product.unit || 'Piece',
            status: product.status || 'active',
            specifications: product.specifications || [],
        });

        setImageFile(null);
        setImagePreview(product.image?.url || '');
        setRemoveImage(false);

        setShowModal(true);
    };

    // ============================================================
    // SAVE PRODUCT
    // ============================================================
    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!form.name.trim()) {
            return toast.error('Product name is required');
        }

        if (
            form.price === '' ||
            !Number.isFinite(Number(form.price)) ||
            Number(form.price) < 0
        ) {
            return toast.error('Enter a valid product price');
        }

        try {
            setSaving(true);

            const formData = new FormData();

            formData.append('name', form.name);
            formData.append('sku', form.sku);
            formData.append('description', form.description);
            formData.append('price', String(Number(form.price)));
            formData.append('currency', form.currency);
            formData.append('unit', form.unit);
            formData.append('status', form.status);

            formData.append(
                'specifications',
                JSON.stringify(form.specifications)
            );

            if (imageFile) {
                formData.append('image', imageFile);
            }

            if (removeImage) {
                formData.append('removeImage', 'true');
            }

            if (editingId) {
                await axios.put(
                    `/api/user/products/${editingId}`,
                    formData
                );

                toast.success('Product updated successfully');
            } else {
                await axios.post(
                    '/api/user/products',
                    formData
                );

                toast.success('Product added successfully');
            }

            setShowModal(false);
            setEditingId(null);
            setForm({ ...INITIAL_FORM });
            resetImage();

            await fetchProducts();

        } catch (error) {
            toast.error(
                error.response?.data?.message || 'Something went wrong'
            );
        } finally {
            setSaving(false);
        }
    };

    // ============================================================
    // DELETE PRODUCT
    // ============================================================

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this product?')) {
            return;
        }

        try {
            await axios.delete(`/api/user/products/${id}`);

            toast.success('Product deleted successfully');

            await fetchProducts();
        } catch (error) {
            toast.error(
                error.response?.data?.message || 'Failed to delete product'
            );
        }
    };

    // ============================================================
    // TABLE COLUMNS
    // ============================================================

    const columns = [
        {
            key: 'name',
            label: 'PRODUCT',
            render: (row) => (
                <div>
                    <p className="font-medium text-app">
                        {row.name}
                    </p>

                    <p className="mt-1 max-w-xs truncate text-[11px] text-muted">
                        {row.description || 'No description'}
                    </p>
                </div>
            ),
        },
        {
            key: 'sku',
            label: 'SKU',
            render: (row) => row.sku || '-',
        },
        {
            key: 'price',
            label: 'PRICE',
            render: (row) => (
                <span className="font-medium">
                    {row.currency === 'INR'
                        ? '₹'
                        : `${row.currency} `}
                    {Number(row.price).toLocaleString('en-IN')}
                </span>
            ),
        },
        {
            key: 'unit',
            label: 'UNIT',
        },
        {
            key: 'status',
            label: 'STATUS',
            render: (row) => (
                <span
                    className={`rounded-full px-3 py-1 text-[10px] font-medium ${row.status === 'active'
                        ? 'bg-green-500/10 text-green-500'
                        : 'bg-gray-500/10 text-muted'
                        }`}
                >
                    {row.status}
                </span>
            ),
        },
        ...(canEdit || canDelete
            ? [
                {
                    key: 'action',
                    label: 'Action',
                    render: (row) => (
                        <div className="flex items-center gap-2">
                            {canEdit && (
                                <button
                                    type="button"
                                    onClick={() => openEditModal(row)}
                                    className="rounded-lg bg-blue-500 p-2 text-white transition hover:bg-blue-600"
                                    title="Edit Product"
                                >
                                    <SquarePen size={15} />
                                </button>
                            )}

                            {canDelete && (
                                <button
                                    type="button"
                                    onClick={() => handleDelete(row._id)}
                                    className="rounded-lg bg-red-500 p-2 text-white transition hover:bg-red-600"
                                    title="Delete Product"
                                >
                                    <Trash2 size={15} />
                                </button>
                            )}
                        </div>
                    ),
                },
            ]
            : []),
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
                        You don't have permission to access Products.
                    </p>
                    <Link href="/settings" className="btn-primary mt-5 inline-flex rounded-lg px-4 py-2">
                        Back to Settings
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-surface text-app min-h-[calc(100vh-64px)] space-y-6 p-4 md:p-6">

            {/* HEADER */}

            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-xl font-semibold">
                        Products
                    </h1>

                    <p className="mt-1 text-xs text-muted">
                        Manage your company product catalogue.
                    </p>
                </div>
                {canAdd && (
                    <button
                        type="button"
                        onClick={openAddModal}
                        className="btn-primary flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-medium"
                    >
                        <Plus size={16} />
                        Add Product
                    </button>
                )}
            </div>

            {/* SEARCH */}
            <div className="bg-card border-app flex items-center gap-3 rounded-xl border px-4 py-3">
                <Search size={17} className="text-muted" />

                <input
                    type="text"
                    placeholder="Search products..."
                    value={search}
                    onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                    }}
                    className="w-full bg-transparent text-xs text-app outline-none"
                />

                <button
                    type="button"
                    onClick={fetchProducts}
                    className="text-muted transition hover:text-app"
                    title="Refresh"
                >
                    <RefreshCw size={16} />
                </button>
            </div>

            {/* PRODUCT TABLE */}
            <div className="bg-card border-app overflow-hidden rounded-xl border">
                <DynamicTable
                    loading={loading}
                    columns={columns}
                    data={products}
                    page={page}
                    setPage={setPage}
                    total={total}
                    rowsPerPage={rowsPerPage}
                    setRowsPerPage={setRowsPerPage}
                // onAction={openEditModal}
                />
            </div>

            {/* ADD / EDIT MODAL */}
            <Modal
                isOpen={showModal}
                onClose={() => { setShowModal(false); resetImage(); }}
                size="lg"
            >
                <Modal.Header
                    onClose={() => setShowModal(false)}
                >
                    {editingId ? 'Edit Product' : 'Add Product'}
                </Modal.Header>

                <form onSubmit={handleSubmit}>
                    <Modal.Body>
                        <div className="space-y-5">
                            {/* BASIC DETAILS */}
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                                <Input
                                    name="name"
                                    label="Product Name"
                                    required
                                    value={form.name}
                                    onChange={handleChange}
                                    placeholder="Enter product name"
                                />

                                <Input
                                    name="sku"
                                    label="SKU"
                                    value={form.sku}
                                    onChange={handleChange}
                                    placeholder="Enter SKU"
                                />

                                <div className="sm:col-span-2">
                                    <TextArea
                                        label="Description"
                                        name="description"
                                        value={form.description}
                                        onChange={handleChange}
                                        placeholder="Enter product description"
                                        rows={3}
                                    />
                                </div>

                            </div>

                            {/* PRICE DETAILS */}
                            <div className="border-app grid grid-cols-1 gap-4 border-t pt-5 sm:grid-cols-2">

                                <Input
                                    name="price"
                                    label="Product Price (Excluding GST)"
                                    required
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={form.price}
                                    onChange={handleChange}
                                    placeholder="Enter price"
                                />

                                <SelectInput
                                    name="currency"
                                    label="Currency"
                                    value={form.currency}
                                    onChange={handleChange}
                                    options={[
                                        { label: 'INR (₹)', value: 'INR' },
                                        { label: 'USD ($)', value: 'USD' },
                                        { label: 'EUR (€)', value: 'EUR' },
                                    ]}
                                />

                                <Input
                                    name="unit"
                                    label="Unit"
                                    value={form.unit}
                                    onChange={handleChange}
                                    placeholder="Piece, Kg, Box..."
                                />

                                <SelectInput
                                    name="status"
                                    label="Status"
                                    value={form.status}
                                    onChange={handleChange}
                                    options={[
                                        { label: 'Active', value: 'active' },
                                        { label: 'Inactive', value: 'inactive' },
                                    ]}
                                />

                            </div>

                            {/* PRODUCT IMAGE */}
                            <div className="border-app space-y-3 border-t pt-5">
                                <div>
                                    <h3 className="text-sm font-semibold text-app">
                                        Product Image
                                    </h3>

                                    <p className="mt-1 text-[11px] text-muted">
                                        Upload JPG, PNG or WEBP. Maximum size 5MB.
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-4 w-full">

                                    {imagePreview ? (
                                        <div className="relative h-32 w-32 overflow-hidden rounded-xl border border-app">
                                            <img
                                                src={imagePreview}
                                                alt="Product preview"
                                                className="h-full w-full object-cover"
                                            />

                                            <button
                                                type="button"
                                                onClick={clearImage}
                                                className="absolute right-2 top-2 rounded-full bg-black/70 p-1.5 text-white hover:bg-red-500"
                                                title="Remove image"
                                            >
                                                <X size={14} />
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="flex h-32 w-32 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-app bg-app text-muted">
                                            <ImageIcon size={28} />
                                            <span className="text-[10px]">
                                                No Image
                                            </span>
                                        </div>
                                    )}

                                    <div className="space-y-2">

                                        <label className="flex w-fit cursor-pointer items-center gap-2 rounded-lg border border-app px-4 py-2.5 text-xs font-medium text-app transition hover-app">
                                            <ImagePlus size={16} />

                                            {imagePreview ? 'Change Image' : 'Upload Image'}

                                            <input
                                                type="file"
                                                accept="image/jpeg,image/png,image/webp"
                                                onChange={handleImageChange}
                                                className="hidden"
                                            />
                                        </label>

                                        <p className="text-[10px] text-muted">
                                            Image will be stored in Cloudflare R2.
                                        </p>

                                        {imageFile && (
                                            <p className="max-w-52 truncate text-[11px] text-green-500">
                                                {imageFile.name}
                                            </p>
                                        )}

                                    </div>

                                </div>
                            </div>

                            {/* SPECIFICATIONS */}
                            <div className="border-app border-t pt-5">

                                <div className="mb-4 flex items-center justify-between">
                                    <div>
                                        <h3 className="text-sm font-semibold text-app">
                                            Product Specifications
                                        </h3>

                                        <p className="mt-1 text-[11px] text-muted">
                                            Add custom product specifications.
                                        </p>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={addSpecification}
                                        className="text-xs font-medium text-blue-500 hover:text-blue-400"
                                    >
                                        + Add Field
                                    </button>
                                </div>

                                {form.specifications.length === 0 && (
                                    <p className="rounded-lg border border-dashed border-app py-5 text-center text-xs text-muted">
                                        No specifications added.
                                    </p>
                                )}

                                <div className="space-y-3">
                                    {form.specifications.map((item, index) => (
                                        <div
                                            key={index}
                                            className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[1fr_1fr_auto]"
                                        >
                                            <input
                                                value={item.label}
                                                onChange={(e) =>
                                                    updateSpecification(
                                                        index,
                                                        'label',
                                                        e.target.value
                                                    )
                                                }
                                                placeholder="Specification name"
                                                className="border-app bg-app text-app h-9 w-full rounded-lg border px-3 text-xs outline-none"
                                            />

                                            <input
                                                value={item.value}
                                                onChange={(e) =>
                                                    updateSpecification(
                                                        index,
                                                        'value',
                                                        e.target.value
                                                    )
                                                }
                                                placeholder="Specification value"
                                                className="border-app bg-app text-app h-9 w-full rounded-lg border px-3 text-xs outline-none"
                                            />

                                            <button
                                                type="button"
                                                onClick={() => removeSpecification(index)}
                                                className="w-fit rounded-lg p-2 text-red-500 hover:bg-red-500/10"
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </div>
                                    ))}
                                </div>

                            </div>
                        </div>
                    </Modal.Body>

                    <Modal.Footer>
                        <button
                            type="button"
                            onClick={() => {
                                setShowModal(false);
                                resetImage();
                            }}
                            disabled={saving}
                            className="hover-app rounded-lg px-4 py-2 text-xs font-medium"
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            disabled={saving}
                            className="btn-primary flex items-center gap-2 rounded-lg px-5 py-2 text-xs font-medium disabled:opacity-60"
                        >
                            {saving && (
                                <Loader2 size={15} className="animate-spin" />
                            )}

                            {editingId ? 'Update Product' : 'Save Product'}
                        </button>
                    </Modal.Footer>
                </form>
            </Modal>
        </div>
    );
}