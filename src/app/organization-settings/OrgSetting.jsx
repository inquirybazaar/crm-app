
'use client';

import BasicInfo from '@/components/user/org/BasicInfo';
import BusinessInfo from '@/components/user/org/BusinessInfo';

import { hasPermission } from '@/utils/permissions';
import { useSelector } from 'react-redux';

import axios from 'axios';

import {
    ArrowLeft,
    ImagePlus,
    Image as ImageIcon,
    X,
} from 'lucide-react';

import Link from 'next/link';
import React, { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';

export default function OrgSetting() {
    const user = useSelector((state) => state.userAuth.user);

    const canAccess = hasPermission(
        user?.roleId,
        'organization_settings',
        'access'
    );

    const canEdit = hasPermission(
        user?.roleId,
        'organization_settings',
        'edit'
    );

    const [loading, setLoading] = useState(false);

    const [logoFile, setLogoFile] = useState(null);
    const [logoPreview, setLogoPreview] = useState('');
    const [removeLogo, setRemoveLogo] = useState(false);

    const logoInputRef = useRef(null);

    const [form, setForm] = useState({
        name: '',
        email: '',
        phone: '',
        website: '',
        gst: '',
        address: '',
        state: '',
        country: 'India',
    });

    // ============================================================
    // CLEANUP OBJECT URL
    // ============================================================

    useEffect(() => {
        return () => {
            if (logoPreview?.startsWith('blob:')) {
                URL.revokeObjectURL(logoPreview);
            }
        };
    }, [logoPreview]);

    // ============================================================
    // FORM CHANGE
    // ============================================================

    const handleChange = (e) => {
        if (!canEdit) return;

        setForm((prev) => ({
            ...prev,
            [e.target.name]: e.target.value,
        }));
    };

    // ============================================================
    // GET COMPANY
    // ============================================================

    const getCompany = async () => {
        try {
            const res = await axios.get('/api/user/company', {
                withCredentials: true,
            });

            const company = res.data.data;

            setForm({
                name: company.name || '',
                email: company.email || '',
                phone: company.phone || '',
                website: company.website || '',
                gst: company.gst || '',
                address: company.address || '',
                state: company.state || '',
                country: company.country || 'India',
            });

            setLogoPreview(company.logoUrl || '');
            setLogoFile(null);
            setRemoveLogo(false);

        } catch (error) {
            console.error(error);

            toast.error(
                error.response?.data?.message ||
                'Failed to load organization details'
            );
        }
    };

    useEffect(() => {
        if (canAccess) {
            getCompany();
        }
    }, [canAccess]);

    // ============================================================
    // LOGO CHANGE
    // ============================================================

    const handleLogoChange = (e) => {
        if (!canEdit) return;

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
            toast.error('Logo size cannot exceed 5MB');

            e.target.value = '';
            return;
        }

        setLogoFile(file);
        setLogoPreview(URL.createObjectURL(file));
        setRemoveLogo(false);
    };

    // ============================================================
    // REMOVE LOGO
    // ============================================================

    const handleRemoveLogo = () => {
        if (!canEdit) return;

        setLogoFile(null);
        setLogoPreview('');
        setRemoveLogo(true);

        if (logoInputRef.current) {
            logoInputRef.current.value = '';
        }
    };

    // ============================================================
    // SAVE ORGANIZATION
    // ============================================================

    const handleSave = async () => {
        if (!canEdit) {
            toast.error(
                'You do not have permission to edit organization settings'
            );
            return;
        }

        const toastId = toast.loading('Saving organization details...');

        try {
            setLoading(true);

            const formData = new FormData();

            // Organization fields.
            Object.entries(form).forEach(([key, value]) => {
                formData.append(key, value ?? '');
            });

            // New logo.
            if (logoFile) {
                formData.append('logo', logoFile);
            }

            // Remove existing logo when requested.
            formData.append(
                'removeLogo',
                String(removeLogo)
            );

            const res = await axios.put(
                '/api/user/company/update',
                formData,
                {
                    withCredentials: true,
                }
            );

            const updatedCompany = res.data.data;

            setLogoPreview(updatedCompany.logoUrl || '');
            setLogoFile(null);
            setRemoveLogo(false);

            if (logoInputRef.current) {
                logoInputRef.current.value = '';
            }

            toast.success(
                res.data.message ||
                'Organization updated successfully',
                { id: toastId }
            );

        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                'Organization update failed',
                { id: toastId }
            );
        } finally {
            setLoading(false);
        }
    };

    // ============================================================
    // ACCESS DENIED
    // ============================================================

    if (!canAccess) {
        return (
            <div className="bg-surface text-app flex min-h-screen items-center justify-center p-5">
                <div className="text-center">

                    <h2 className="text-xl font-bold">
                        Access Denied
                    </h2>

                    <p className="text-muted mt-2 text-sm">
                        You do not have permission to access organization settings.
                    </p>

                    <Link
                        href="/settings"
                        className="btn-primary mt-5 inline-flex rounded-lg px-4 py-2"
                    >
                        Back to Settings
                    </Link>

                </div>
            </div>
        );
    }

    // ============================================================
    // RENDER
    // ============================================================

    return (
        <div className="bg-surface min-h-screen">

            {/* STICKY HEADER */}

            <div className="bg-surface border-app sticky top-16 z-40 flex h-16 items-center justify-between border-b px-1 md:px-8">

                <div className="flex items-center gap-1 md:gap-2">

                    <Link
                        href="/settings"
                        className="bg-app border-app hover-app text-app rounded-xl border p-2"
                    >
                        <ArrowLeft size={20} />
                    </Link>

                    <h1 className="text-app text-sm font-bold">
                        Organization
                    </h1>

                </div>

                <div className="flex items-center gap-1 text-sm md:gap-2">

                    <Link
                        href="/settings"
                        className="bg-app border-app hover-app text-app flex h-8 items-center rounded-lg border px-3"
                    >
                        Cancel
                    </Link>

                    {canEdit && (
                        <button
                            type="button"
                            disabled={loading}
                            onClick={handleSave}
                            className="btn-primary h-8 rounded-lg px-3 disabled:opacity-60"
                        >
                            {loading ? 'Saving...' : 'Save'}
                        </button>
                    )}

                </div>
            </div>

            {/* CONTENT */}

            <div className="mx-auto max-w-4xl space-y-4 px-2 py-5 md:py-10">

                {!canEdit && (
                    <div className="bg-app border-app text-muted rounded-xl border p-3 text-sm">
                        You have view-only access to organization settings.
                    </div>
                )}

                {/* COMPANY LOGO */}

                <div className="bg-card border-app space-y-4 rounded-xl border p-5">

                    <div>
                        <h2 className="text-sm font-semibold text-app">
                            Company Logo
                        </h2>

                        <p className="mt-1 text-xs text-muted">
                            Upload your company logo. It will appear on your proposals and invoices.
                        </p>
                    </div>

                    <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">

                        {/* LOGO PREVIEW */}

                        <div className="bg-app border-app flex h-32 w-44 shrink-0 items-center justify-center overflow-hidden rounded-xl border">

                            {logoPreview ? (
                                <img
                                    src={logoPreview}
                                    alt="Company Logo"
                                    className="h-full w-full object-contain p-3"
                                />
                            ) : (
                                <div className="flex flex-col items-center gap-2 text-muted">
                                    <ImageIcon size={32} />

                                    <span className="text-[11px]">
                                        No Logo
                                    </span>
                                </div>
                            )}

                        </div>

                        {/* UPLOAD ACTIONS */}

                        <div className="space-y-3">

                            {canEdit && (
                                <div className="flex flex-wrap items-center gap-2">

                                    <label className="btn-primary flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-medium">

                                        <ImagePlus size={15} />

                                        {logoPreview ? 'Change Logo' : 'Upload Logo'}

                                        <input
                                            ref={logoInputRef}
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            onChange={handleLogoChange}
                                            className="hidden"
                                        />

                                    </label>

                                    {logoPreview && (
                                        <button
                                            type="button"
                                            onClick={handleRemoveLogo}
                                            className="flex items-center gap-2 rounded-lg border border-red-500/30 px-3 py-2.5 text-xs font-medium text-red-500 transition hover:bg-red-500/10"
                                        >
                                            <X size={15} />
                                            Remove
                                        </button>
                                    )}

                                </div>
                            )}

                            <p className="text-[11px] text-muted">
                                Supported formats: JPG, PNG and WEBP.
                            </p>

                            <p className="text-[11px] text-muted">
                                Maximum file size: 5MB.
                            </p>

                            {logoFile && (
                                <p className="max-w-64 truncate text-[11px] font-medium text-green-500">
                                    Selected: {logoFile.name}
                                </p>
                            )}

                            {!canEdit && (
                                <p className="text-[11px] text-muted">
                                    Only users with edit permission can change the company logo.
                                </p>
                            )}

                        </div>

                    </div>
                </div>

                {/* BASIC INFORMATION */}

                <BasicInfo
                    form={form}
                    handleChange={handleChange}
                    disabled={!canEdit}
                />

                {/* BUSINESS INFORMATION */}

                <BusinessInfo
                    form={form}
                    handleChange={handleChange}
                    disabled={!canEdit}
                />

            </div>
        </div>
    );
}
