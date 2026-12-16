// src/app/organization-settings/OrgSetting.jsx

'use client';

import BasicInfo from '@/components/user/org/BasicInfo';
import BusinessInfo from '@/components/user/org/BusinessInfo';
import { hasPermission } from '@/utils/permissions';
import { useSelector } from 'react-redux';
import axios from 'axios';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import React, { useEffect, useState } from 'react';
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

    const handleChange = (e) => {
        if (!canEdit) return;

        setForm((prev) => ({
            ...prev,
            [e.target.name]: e.target.value,
        }));
    };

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
        } catch (error) {
            console.log(error);
            toast.error('Failed to load organization details');
        }
    };

    useEffect(() => {
        if (canAccess) {
            getCompany();
        }
    }, [canAccess]);

    const handleSave = async () => {
        if (!canEdit) {
            toast.error('You do not have permission to edit organization settings');
            return;
        }

        const toastId = toast.loading('Saving...');

        try {
            setLoading(true);

            const res = await axios.put(
                '/api/user/company/update',
                form,
                { withCredentials: true }
            );

            toast.success(res.data.message || 'Organization updated successfully', {
                id: toastId,
            });
        } catch (error) {
            toast.error(
                error.response?.data?.message || 'Update failed',
                { id: toastId }
            );
        } finally {
            setLoading(false);
        }
    };

    if (!canAccess) {
        return (
            <div className="bg-surface text-app flex min-h-screen items-center justify-center p-5">
                <div className="text-center">
                    <h2 className="text-xl font-bold">Access Denied</h2>
                    <p className="text-muted mt-2 text-sm">
                        You do not have permission to access organization settings.
                    </p>
                    <Link href="/settings" className="btn-primary mt-5 inline-flex rounded-lg px-4 py-2">
                        Back to Settings
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-surface min-h-screen">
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
                            disabled={loading}
                            onClick={handleSave}
                            className="btn-primary h-8 rounded-lg px-3"
                        >
                            {loading ? 'Saving...' : 'Save'}
                        </button>
                    )}
                </div>
            </div>

            <div className="mx-auto max-w-4xl space-y-4 px-2 py-5 md:py-10">
                {!canEdit && (
                    <div className="bg-app border-app text-muted rounded-xl border p-3 text-sm">
                        You have view-only access to organization settings.
                    </div>
                )}

                <BasicInfo
                    form={form}
                    handleChange={handleChange}
                    disabled={!canEdit}
                />

                <BusinessInfo
                    form={form}
                    handleChange={handleChange}
                    disabled={!canEdit}
                />
            </div>
        </div>
    );
}