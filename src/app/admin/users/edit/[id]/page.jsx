
'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import axios from 'axios';
import toast from 'react-hot-toast';
import Sidebar from '@/components/admin/Sidebar';
import {
    ArrowLeft,
    Building2,
    User,
    Mail,
    Phone,
    Globe,
    Lock,
    MapPin,
    Save,
    RefreshCw,
    CreditCard,
    Hash
} from 'lucide-react';

const inputClass = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none transition focus:border-[#082c62] focus:ring-2 focus:ring-blue-100';
const labelClass = 'mb-1.5 block text-sm font-medium text-gray-700';

const initialForm = {
    userName: '',
    userEmail: '',
    userPhone: '',
    password: '',
    userStatus: 'active',
    companyName: '',
    website: '',
    crmDomain: '',
    plan: 'free',
    status: 'active',
    address: '',
    state: '',
    country: 'India',
    gst: '',
    maxEmployees: 2,
};

const plans = ['free', 'starter', 'growth', 'pro', 'elite'];

const planLimits = {
    free: 1,
    starter: 3,
    growth: 5,
    pro: 10,
    elite: 20,
};

function Field({
    label,
    name,
    icon: Icon,
    type = 'text',
    placeholder,
    required = false,
    disabled = false,
    formData,
    handleChange,
    handleWebsiteChange,
}) {
    return (
        <div>
            <label htmlFor={name} className={labelClass}>
                {label} {required && <span className="text-red-500">*</span>}
            </label>

            <div className="relative">
                {Icon && (
                    <Icon
                        size={17}
                        className="absolute top-1/2 left-3 -translate-y-1/2 text-gray-400"
                    />
                )}

                <input
                    id={name}
                    type={type}
                    name={name}
                    value={formData[name] ?? ''}
                    onChange={name === 'website' ? handleWebsiteChange : handleChange}
                    placeholder={placeholder}
                    disabled={disabled}
                    required={required}
                    className={`${inputClass} ${Icon ? 'pl-10' : ''} disabled:bg-gray-100`}
                />
            </div>
        </div>
    );
}

function SelectField({
    label,
    name,
    options,
    formData,
    handleChange,
}) {
    return (
        <div>
            <label htmlFor={name} className={labelClass}>
                {label}
            </label>

            <select
                id={name}
                name={name}
                value={formData[name] ?? ''}
                onChange={handleChange}
                className={inputClass}
            >
                {options.map((option) => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
        </div>
    );
}

function Section({ title, description, icon: Icon, children }) {
    return (
        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <div className="flex items-center gap-3 border-b border-gray-200 px-5 py-4">
                <div className="rounded-lg bg-blue-50 p-2 text-[#082c62]">
                    <Icon size={20} />
                </div>

                <div>
                    <h3 className="font-semibold text-gray-800">{title}</h3>
                    <p className="text-xs text-gray-500">{description}</p>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-5 p-5 md:grid-cols-2">
                {children}
            </div>
        </section>
    );
}

export default function Page() {
    const router = useRouter();
    const params = useParams();
    const id = params.id;

    const [employees, setEmployees] = useState([]);
    const [formData, setFormData] = useState(initialForm);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (id) {
            getCompany();
        }
    }, [id]);

    const getCompany = async () => {
        try {
            setLoading(true);

            const res = await axios.get(`/api/admin/companies/${id}`);

            if (res.data.success) {
                const { company, user, employees } = res.data.data;

                setEmployees(employees || []);

                setFormData({
                    userName: user?.name || '',
                    userEmail: user?.email || company.email || '',
                    userPhone: user?.phone || company.phone || '',
                    password: '',
                    userStatus: user?.status || 'active',

                    companyName: company.name || '',
                    website: company.website || '',
                    crmDomain: company.crmDomain || '',
                    plan: company.plan || 'free',
                    status: company.status || 'active',

                    address: company.address || '',
                    state: company.state || '',
                    country: company.country || 'India',
                    gst: company.gst || '',
                    maxEmployees: company.maxEmployees ?? 2,
                });
            }
        } catch (error) {
            toast.error(
                error.response?.data?.message || 'Failed to fetch company'
            );
        } finally {
            setLoading(false);
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleWebsiteChange = (e) => {
        const website = e.target.value;

        setFormData((prev) => {
            let crmDomain = prev.crmDomain;

            try {
                if (website.trim()) {
                    const formatted = website.startsWith('http')
                        ? website
                        : `https://${website}`;

                    const hostname = new URL(formatted)
                        .hostname
                        .replace(/^www\./, '');

                    crmDomain = `crm.${hostname}`;
                }
            } catch {
                // Keep previous domain until a valid URL is entered.
            }

            return {
                ...prev,
                website,
                crmDomain,
            };
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (
            !formData.userName.trim() ||
            !formData.userEmail.trim() ||
            !formData.companyName.trim() ||
            !formData.website.trim() ||
            !formData.crmDomain.trim()
        ) {
            toast.error('Please fill all required fields');
            return;
        }

        try {
            setSaving(true);

            const payload = {
                ...formData,
                maxEmployees: Number(formData.maxEmployees),
            };

            if (!payload.password) {
                delete payload.password;
            }

            const res = await axios.put(
                `/api/admin/companies/${id}`,
                payload
            );

            if (res.data.success) {
                toast.success('Company updated successfully!');
                router.push('/admin/users');
            }
        } catch (error) {
            toast.error(
                error.response?.data?.message || 'Failed to update company'
            );
        } finally {
            setSaving(false);
        }
    };

    const commonFieldProps = {
        formData,
        handleChange,
        handleWebsiteChange,
    };

    const commonSelectProps = {
        formData,
        handleChange,
    };

    if (loading) {
        return (
            <div className="flex min-h-screen bg-gray-100">
                <Sidebar />

                <main className="flex-1 px-4 pt-20 md:p-6">
                    <div className="animate-pulse space-y-5">
                        <div className="h-12 rounded-lg bg-gray-200" />
                        <div className="h-64 rounded-xl bg-white" />
                        <div className="h-64 rounded-xl bg-white" />
                    </div>
                </main>
            </div>
        );
    }

    return (
        <div className="flex min-h-screen bg-gray-100">
            <Sidebar />

            <main className="min-w-0 flex-1 px-4 pt-20 pb-8 md:p-6">
                {/* HEADER */}
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 shadow-sm">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => router.push('/admin/users')}
                            className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-gray-100"
                        >
                            <ArrowLeft size={19} />
                        </button>

                        <div>
                            <h1 className="text-xl font-bold text-gray-800">
                                Edit Company
                            </h1>
                            <p className="text-sm text-gray-500">
                                Manage company and administrator details
                            </p>
                        </div>
                    </div>

                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#082c62]">
                        COMPANY MANAGEMENT
                    </span>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">

                    {/* COMPANY INFORMATION */}
                    <Section
                        title="Company Information"
                        description="Basic company and website details"
                        icon={Building2}
                    >
                        <Field {...commonFieldProps} label="Company Name" name="companyName" icon={Building2} placeholder="Company name" required />

                        <Field {...commonFieldProps} label="Website" name="website" icon={Globe} placeholder="https://example.com" required />

                        <Field {...commonFieldProps} label="CRM Domain" name="crmDomain" icon={Globe} placeholder="crm.example.com" required />

                        <Field {...commonFieldProps} label="GST Number" name="gst" icon={Hash} placeholder="GST number" />

                        <Field {...commonFieldProps} label="Address" name="address" icon={MapPin} placeholder="Company address" />

                        <Field {...commonFieldProps} label="State" name="state" icon={MapPin} placeholder="State" />

                        <Field {...commonFieldProps} label="Country" name="country" icon={Globe} placeholder="India" />

                        <Field {...commonFieldProps} label="Maximum Employees" name="maxEmployees" icon={User} type="number" placeholder="2" />
                    </Section>

                    {/* ADMINISTRATOR DETAILS */}
                    <Section
                        title="Administrator Details"
                        description="Primary company administrator account"
                        icon={User}
                    >
                        <Field {...commonFieldProps} label="User Name" name="userName" icon={User} placeholder="Admin name" required />

                        <Field {...commonFieldProps} label="User Email" name="userEmail" icon={Mail} type="email" placeholder="admin@example.com" required />

                        <Field {...commonFieldProps} label="User Phone" name="userPhone" icon={Phone} placeholder="Phone number" />

                        <Field {...commonFieldProps} label="New Password" name="password" icon={Lock} type="password" placeholder="Leave blank to keep current password" />

                        <SelectField
                            {...commonSelectProps}
                            label="User Status"
                            name="userStatus"
                            options={[
                                { label: 'Active', value: 'active' },
                                { label: 'Inactive', value: 'inactive' },
                            ]}
                        />
                    </Section>

                    {/* SUBSCRIPTION */}
                    <Section
                        title="Subscription & Account"
                        description="Manage company plan and account status"
                        icon={CreditCard}
                    >
                        <SelectField
                            {...commonSelectProps}
                            label="Subscription Plan"
                            name="plan"
                            options={plans.map((plan) => ({
                                label: plan.charAt(0).toUpperCase() + plan.slice(1),
                                value: plan,
                            }))}
                        />

                        <SelectField
                            {...commonSelectProps}
                            label="Company Status"
                            name="status"
                            options={[
                                { label: 'Active', value: 'active' },
                                { label: 'Inactive', value: 'inactive' },
                                { label: 'Blocked', value: 'blocked' },
                            ]}
                        />
                    </Section>

                    {/* COMPANY EMPLOYEES */}
                    <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 px-5 py-4">
                            <div className="flex items-center gap-3">
                                <div className="rounded-lg bg-blue-50 p-2 text-[#082c62]">
                                    <User size={20} />
                                </div>

                                <div>
                                    <h3 className="font-semibold text-gray-800">
                                        Company Employees
                                    </h3>
                                    <p className="text-xs text-gray-500">
                                        All employees and their assigned roles
                                    </p>
                                </div>
                            </div>

                            <span className="rounded-lg bg-blue-50 px-3 py-2 text-sm font-semibold text-[#082c62]">
                                {employees.length} / {planLimits[formData.plan] || 1} Employees
                            </span>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 text-gray-600">
                                    <tr>
                                        <th className="px-5 py-3 text-left">Employee</th>
                                        <th className="px-5 py-3 text-left">Email</th>
                                        <th className="px-5 py-3 text-left">Phone</th>
                                        <th className="px-5 py-3 text-left">Role</th>
                                        <th className="px-5 py-3 text-left">Status</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {employees.length > 0 ? (
                                        employees.map((employee) => (
                                            <tr
                                                key={employee._id}
                                                className="border-t border-gray-200 hover:bg-gray-50"
                                            >
                                                <td className="px-5 py-3">
                                                    <div className="flex items-center gap-2">
                                                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#082c62] font-semibold text-white uppercase">
                                                            {employee.name?.charAt(0)}
                                                        </div>
                                                        <span className="font-medium text-gray-800">
                                                            {employee.name}
                                                        </span>
                                                    </div>
                                                </td>

                                                <td className="px-5 py-3 text-gray-600">
                                                    {employee.email}
                                                </td>

                                                <td className="px-5 py-3 text-gray-600">
                                                    {employee.phone || '-'}
                                                </td>

                                                <td className="px-5 py-3">
                                                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                                                        {employee.roleId?.name || 'No Role'}
                                                    </span>
                                                </td>

                                                <td className="px-5 py-3">
                                                    <span className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${employee.status === 'active'
                                                        ? 'bg-green-100 text-green-700'
                                                        : 'bg-red-100 text-red-700'
                                                        }`}>
                                                        {employee.status}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan={5} className="px-5 py-10 text-center text-gray-500">
                                                No employees found for this company.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>

                    {/* FOOTER */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                        <button
                            type="button"
                            onClick={getCompany}
                            disabled={saving}
                            className="flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                        >
                            <RefreshCw size={16} />
                            Reload Data
                        </button>

                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={() => router.push('/admin/users')}
                                className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-100"
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                disabled={saving}
                                className="flex items-center gap-2 rounded-lg bg-[#082c62] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#051f48] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                <Save size={17} />
                                {saving ? 'Updating...' : 'Save Changes'}
                            </button>
                        </div>
                    </div>
                </form>
            </main>
        </div>
    );
}
