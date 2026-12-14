
"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
    Settings, User, ShieldCheck, Users, CreditCard, Plus,
    Save, Mail, Phone, Camera, Lock, Eye, EyeOff,
    RefreshCw, Search, CalendarDays, Clock, CheckCircle2,
    XCircle, Ban, ChevronRight, Building2
} from "lucide-react";
import toast from "react-hot-toast";

const tabs = [
    { id: "general", label: "General Settings", icon: Settings },
    { id: "security", label: "Account Security", icon: ShieldCheck },
    { id: "admins", label: "Administrator Management", icon: Users },
    { id: "plans", label: "Subscription Plans", icon: CreditCard },
    { id: "add-admin", label: "Add New Admin User", icon: Plus },
];

const roles = [
    "owner",
    "superadmin",
    "sales",
    "support",
    "accounts",
    "developer",
];

const permissionGroups = [
    {
        label: "Company Management",
        permissions: [
            "company.create",
            "company.update",
        ],
    },
    {
        label: "Employee Management",
        permissions: [
            "employee.create",
            "employee.update",
        ],
    },
    {
        label: "Billing",
        permissions: [
            "billing.view",
        ],
    },
];

const plans = [
    { name: "Free", slug: "free", description: "Free subscription tier" },
    { name: "Starter", slug: "starter", description: "Starter subscription tier" },
    { name: "Growth", slug: "growth", description: "Growth subscription tier" },
    { name: "Pro", slug: "pro", description: "Professional subscription tier" },
    { name: "Elite", slug: "elite", description: "Elite subscription tier" },
];

function Field({ label, value, onChange, placeholder, type = "text", icon: Icon }) {
    return (
        <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">
                {label}
            </label>
            <div className="relative">
                {Icon && (
                    <Icon size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                )}
                <input
                    type={type}
                    value={value ?? ""}
                    onChange={onChange}
                    placeholder={placeholder || label}
                    className={`w-full rounded-xl border border-slate-200 bg-white py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 ${Icon ? "pl-11 pr-4" : "px-4"
                        }`}
                />
            </div>
        </div>
    );
}

function SelectField({ label, value, onChange, options }) {
    return (
        <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">
                {label}
            </label>
            <select
                value={value}
                onChange={onChange}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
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

function SectionHeading({ title, description }) {
    return (
        <div className="mb-6">
            <h2 className="text-lg font-bold text-slate-900">{title}</h2>
            <p className="mt-1 text-sm text-slate-500">{description}</p>
        </div>
    );
}

function StatusBadge({ status }) {
    const styles = {
        active: "bg-emerald-50 text-emerald-700",
        inactive: "bg-slate-100 text-slate-600",
        blocked: "bg-red-50 text-red-700",
    };

    return (
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${styles[status] || styles.inactive}`}>
            {status || "unknown"}
        </span>
    );
}

function formatDate(date) {
    if (!date) return "Never";
    return new Date(date).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

export default function Setting() {
    const [activeTab, setActiveTab] = useState("general");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [adminsLoading, setAdminsLoading] = useState(false);
    const [admins, setAdmins] = useState([]);
    const [search, setSearch] = useState("");

    const [profile, setProfile] = useState({
        name: "",
        email: "",
        phone: "",
        profileImage: "",
        role: "",
        permissions: [],
        status: "",
        lastLogin: null,
        createdAt: null,
    });

    const [password, setPassword] = useState({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
    });

    const [showPasswords, setShowPasswords] = useState(false);

    const [newAdmin, setNewAdmin] = useState({
        name: "",
        email: "",
        phone: "",
        password: "",
        role: "support",
        permissions: [],
    });

    const request = async (url, options = {}) => {
        const response = await fetch(url, {
            ...options,
            headers: {
                "Content-Type": "application/json",
                ...(options.headers || {}),
            },
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Something went wrong");
        }

        return result;
    };

    const loadProfile = useCallback(async () => {
        try {
            setLoading(true);
            const result = await request("/api/admin/settings");
            setProfile(result.data);
        } catch (error) {
            toast.error(error.message);
        } finally {
            setLoading(false);
        }
    }, []);

    const loadAdmins = useCallback(async () => {
        try {
            setAdminsLoading(true);
            const result = await request("/api/admin/admin-users");
            setAdmins(result.data || []);
        } catch (error) {
            toast.error(error.message);
        } finally {
            setAdminsLoading(false);
        }
    }, []);

    useEffect(() => {
        loadProfile();
        loadAdmins();
    }, [loadProfile, loadAdmins]);

    const updateProfile = (key, value) => {
        setProfile((prev) => ({ ...prev, [key]: value }));
    };

    const saveProfile = async () => {
        try {
            setSaving(true);

            const result = await request("/api/admin/settings", {
                method: "PATCH",
                body: JSON.stringify({
                    name: profile.name,
                    email: profile.email,
                    phone: profile.phone,
                    profileImage: profile.profileImage,
                }),
            });

            setProfile(result.data);
            toast.success(result.message);
        } catch (error) {
            toast.error(error.message);
        } finally {
            setSaving(false);
        }
    };

    const changePassword = async (e) => {
        e.preventDefault();

        try {
            setSaving(true);

            const result = await request("/api/admin/auth/change-password", {
                method: "POST",
                body: JSON.stringify(password),
            });

            toast.success(result.message);

            setPassword({
                currentPassword: "",
                newPassword: "",
                confirmPassword: "",
            });
        } catch (error) {
            toast.error(error.message);
        } finally {
            setSaving(false);
        }
    };

    const createAdmin = async (e) => {
        e.preventDefault();

        try {
            setSaving(true);

            const result = await request("/api/admin/admin-users", {
                method: "POST",
                body: JSON.stringify(newAdmin),
            });

            toast.success(result.message);

            setNewAdmin({
                name: "",
                email: "",
                phone: "",
                password: "",
                role: "support",
                permissions: [],
            });

            await loadAdmins();
            setActiveTab("admins");
        } catch (error) {
            toast.error(error.message);
        } finally {
            setSaving(false);
        }
    };

    const updateAdmin = async (id, body) => {
        try {
            const result = await request(`/api/admin/admin-users/${id}`, {
                method: "PATCH",
                body: JSON.stringify(body),
            });

            toast.success(result.message);
            await loadAdmins();
        } catch (error) {
            toast.error(error.message);
        }
    };

    const togglePermission = (permission, selected, setter) => {
        setter((prev) => ({
            ...prev,
            permissions: selected
                ? [...prev.permissions, permission]
                : prev.permissions.filter((item) => item !== permission),
        }));
    };

    const filteredAdmins = admins.filter((admin) => {
        const query = search.toLowerCase();

        return (
            admin.name?.toLowerCase().includes(query) ||
            admin.email?.toLowerCase().includes(query) ||
            admin.role?.toLowerCase().includes(query)
        );
    });

    const currentTab = tabs.find((tab) => tab.id === activeTab);
    const CurrentIcon = currentTab?.icon;

    if (loading) {
        return (
            <div className="flex min-h-[60vh] items-center justify-center">
                <RefreshCw className="animate-spin text-blue-600" size={28} />
            </div>
        );
    }

    return (
        <div className="min-h-screen text-black">

            {/* Header */}
            <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span>Dashboard</span>
                        <ChevronRight size={14} />
                        <span className="font-semibold text-blue-600">Settings</span>
                    </div>

                    <h1 className="mt-2 text-2xl font-bold text-slate-900">
                        Settings
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Manage your administrator account and CRM access.
                    </p>
                </div>

                {activeTab === "general" && (
                    <button
                        onClick={saveProfile}
                        disabled={saving}
                        className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                        <Save size={17} />
                        {saving ? "Saving..." : "Save Profile"}
                    </button>
                )}

                {activeTab === "admins" && (
                    <button
                        onClick={() => setActiveTab("add-admin")}
                        className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
                    >
                        <Plus size={17} />
                        Add New Admin
                    </button>
                )}
            </div>

            <div className="grid items-start gap-6 lg:grid-cols-[255px_minmax(0,1fr)]">

                {/* Sidebar */}
                <aside className="rounded-2xl sticky top-2 border border-slate-200 bg-white p-3 shadow-sm">
                    <p className="px-3 pb-3 pt-2 text-[11px] font-bold uppercase tracking-widest text-slate-400">
                        Account Settings
                    </p>

                    <div className="space-y-1">
                        {tabs.map((tab) => {
                            const Icon = tab.icon;
                            const active = activeTab === tab.id;

                            return (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold transition ${active
                                        ? "bg-blue-50 text-blue-700"
                                        : "text-slate-600 hover:bg-slate-50"
                                        }`}
                                >
                                    <Icon size={18} />
                                    <span>{tab.label}</span>
                                    {active && <ChevronRight size={15} className="ml-auto" />}
                                </button>
                            );
                        })}
                    </div>

                    <div className="mt-6 rounded-xl bg-slate-50 p-4">
                        <div className="flex items-center gap-2">
                            <ShieldCheck size={18} className="text-emerald-600" />
                            <span className="text-xs font-bold text-slate-800">
                                {profile.role || "Admin"}
                            </span>
                        </div>
                        <p className="mt-2 text-xs leading-5 text-slate-500">
                            Your account has platform administrator access.
                        </p>
                    </div>
                </aside>

                {/* Content */}
                <main className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
                    <div className="mb-7 flex items-center gap-3 border-b border-slate-100 pb-5">
                        <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                            {CurrentIcon && <CurrentIcon size={22} />}
                        </div>
                        <div>
                            <h2 className="font-bold text-slate-900">
                                {currentTab?.label}
                            </h2>
                            <p className="mt-1 text-xs text-slate-500">
                                Manage your {currentTab?.label.toLowerCase()}.
                            </p>
                        </div>
                    </div>

                    {/* GENERAL SETTINGS */}
                    {activeTab === "general" && (
                        <div>
                            <SectionHeading
                                title="Administrator Information"
                                description="Your account information from the AdminUser database."
                            />

                            <div className="mb-7 flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 p-4">
                                <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-blue-50 text-blue-600">
                                    {profile.profileImage ? (
                                        <img
                                            src={profile.profileImage}
                                            alt="Admin profile"
                                            className="h-full w-full object-cover"
                                        />
                                    ) : (
                                        <User size={32} />
                                    )}
                                </div>

                                <div>
                                    <p className="font-bold text-slate-800">Profile Image</p>
                                    <p className="mt-1 text-xs text-slate-500">
                                        Select an image URL for your profile.
                                    </p>
                                    <input
                                        value={profile.profileImage || ""}
                                        onChange={(e) => updateProfile("profileImage", e.target.value)}
                                        placeholder="https://example.com/profile.jpg"
                                        className="mt-2 w-full max-w-sm rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
                                    />
                                </div>
                            </div>

                            <div className="grid gap-5 md:grid-cols-2">
                                <Field
                                    label="Full Name"
                                    value={profile.name}
                                    onChange={(e) => updateProfile("name", e.target.value)}
                                    icon={User}
                                />

                                <Field
                                    label="Email Address"
                                    value={profile.email}
                                    onChange={(e) => updateProfile("email", e.target.value)}
                                    type="email"
                                    icon={Mail}
                                />

                                <Field
                                    label="Phone Number"
                                    value={profile.phone}
                                    onChange={(e) => updateProfile("phone", e.target.value)}
                                    icon={Phone}
                                />

                                <Field
                                    label="Admin Role"
                                    value={profile.role}
                                    onChange={() => { }}
                                    icon={ShieldCheck}
                                />

                                <Field
                                    label="Account Status"
                                    value={profile.status}
                                    onChange={() => { }}
                                />

                                <Field
                                    label="Last Login"
                                    value={profile.lastLogin ? new Date(profile.lastLogin).toLocaleString("en-IN") : "Never"}
                                    onChange={() => { }}
                                    icon={Clock}
                                />

                                <Field
                                    label="Account Created"
                                    value={formatDate(profile.createdAt)}
                                    onChange={() => { }}
                                    icon={CalendarDays}
                                />
                            </div>

                            <div className="mt-7">
                                <h3 className="mb-3 text-sm font-bold text-slate-800">
                                    Assigned Permissions
                                </h3>

                                <div className="flex flex-wrap gap-2">
                                    {profile.permissions?.length ? (
                                        profile.permissions.map((permission) => (
                                            <span
                                                key={permission}
                                                className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700"
                                            >
                                                {permission}
                                            </span>
                                        ))
                                    ) : (
                                        <p className="text-sm text-slate-400">
                                            No individual permissions assigned.
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ACCOUNT SECURITY */}
                    {activeTab === "security" && (
                        <form onSubmit={changePassword}>
                            <SectionHeading
                                title="Change Password"
                                description="Update your administrator login password."
                            />

                            <div className="mb-5 max-w-xl space-y-5">
                                {[
                                    ["currentPassword", "Current Password"],
                                    ["newPassword", "New Password"],
                                    ["confirmPassword", "Confirm New Password"],
                                ].map(([key, label]) => (
                                    <div key={key}>
                                        <label className="mb-2 block text-sm font-semibold text-slate-700">
                                            {label}
                                        </label>

                                        <div className="relative">
                                            <Lock size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                            <input
                                                required
                                                type={showPasswords ? "text" : "password"}
                                                value={password[key]}
                                                onChange={(e) =>
                                                    setPassword((prev) => ({
                                                        ...prev,
                                                        [key]: e.target.value,
                                                    }))
                                                }
                                                className="w-full rounded-xl border border-slate-200 py-3 pl-11 pr-12 text-sm outline-none focus:border-blue-500"
                                                placeholder={label}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowPasswords(!showPasswords)}
                                                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                                            >
                                                {showPasswords ? <EyeOff size={17} /> : <Eye size={17} />}
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="mb-6 rounded-xl bg-blue-50 p-4 text-sm text-blue-800">
                                Use at least 8 characters for your new password.
                            </div>

                            <button
                                type="submit"
                                disabled={saving}
                                className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                            >
                                {saving ? "Updating..." : "Update Password"}
                            </button>
                        </form>
                    )}

                    {/* ADMINISTRATOR MANAGEMENT */}
                    {activeTab === "admins" && (
                        <div>
                            <SectionHeading
                                title="All Administrator Users"
                                description="View and manage all CRM platform administrators."
                            />

                            <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row">
                                <div className="relative w-full sm:max-w-sm">
                                    <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder="Search name, email or role..."
                                        className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500"
                                    />
                                </div>

                                <button
                                    onClick={loadAdmins}
                                    className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                                >
                                    <RefreshCw size={16} />
                                    Refresh
                                </button>
                            </div>

                            <div className="overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full min-w-[850px] text-left">
                                    <thead className="bg-slate-50">
                                        <tr className="text-xs font-bold uppercase tracking-wide text-slate-500">
                                            <th className="px-5 py-4">Administrator</th>
                                            <th className="px-5 py-4">Role</th>
                                            <th className="px-5 py-4">Status</th>
                                            <th className="px-5 py-4">Last Login</th>
                                            <th className="px-5 py-4">Created</th>
                                            <th className="px-5 py-4">Update Status</th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-slate-100">
                                        {adminsLoading ? (
                                            <tr>
                                                <td colSpan="6" className="px-5 py-10 text-center text-sm text-slate-500">
                                                    Loading administrators...
                                                </td>
                                            </tr>
                                        ) : filteredAdmins.length === 0 ? (
                                            <tr>
                                                <td colSpan="6" className="px-5 py-10 text-center text-sm text-slate-500">
                                                    No administrator users found.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredAdmins.map((admin) => (
                                                <tr key={admin._id} className="hover:bg-slate-50/70">
                                                    <td className="px-5 py-4">
                                                        <div className="flex items-center gap-3">
                                                            <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-blue-50 text-sm font-bold text-blue-700">
                                                                {admin.profileImage ? (
                                                                    <img src={admin.profileImage} alt="" className="h-full w-full object-cover" />
                                                                ) : (
                                                                    admin.name?.charAt(0)?.toUpperCase()
                                                                )}
                                                            </div>
                                                            <div>
                                                                <p className="text-sm font-bold text-slate-800">{admin.name}</p>
                                                                <p className="mt-1 text-xs text-slate-500">{admin.email}</p>
                                                            </div>
                                                        </div>
                                                    </td>

                                                    <td className="px-5 py-4">
                                                        <select
                                                            value={admin.role}
                                                            disabled={
                                                                admin._id === profile._id ||
                                                                (profile.role !== "owner" && ["owner", "superadmin"].includes(admin.role))
                                                            }
                                                            onChange={(e) => updateAdmin(admin._id, { role: e.target.value })}
                                                            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold capitalize outline-none disabled:bg-slate-100"
                                                        >
                                                            {roles
                                                                .filter((role) =>
                                                                    profile.role === "owner" ||
                                                                    !["owner", "superadmin"].includes(role)
                                                                )
                                                                .map((role) => (
                                                                    <option key={role} value={role}>{role}</option>
                                                                ))}
                                                        </select>
                                                    </td>

                                                    <td className="px-5 py-4">
                                                        <StatusBadge status={admin.status} />
                                                    </td>

                                                    <td className="px-5 py-4 text-xs text-slate-500">
                                                        {admin.lastLogin ? new Date(admin.lastLogin).toLocaleString("en-IN") : "Never"}
                                                    </td>

                                                    <td className="px-5 py-4 text-xs text-slate-500">
                                                        {formatDate(admin.createdAt)}
                                                    </td>

                                                    <td className="px-5 py-4">
                                                        <select
                                                            value={admin.status}
                                                            disabled={
                                                                admin._id === profile._id ||
                                                                (profile.role !== "owner" && ["owner", "superadmin"].includes(admin.role))
                                                            }
                                                            onChange={(e) => updateAdmin(admin._id, { status: e.target.value })}
                                                            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none disabled:bg-slate-100"
                                                        >
                                                            <option value="active">Active</option>
                                                            <option value="inactive">Inactive</option>
                                                            <option value="blocked">Blocked</option>
                                                        </select>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            <p className="mt-4 text-xs text-slate-500">
                                Showing {filteredAdmins.length} of {admins.length} administrators.
                            </p>
                        </div>
                    )}

                    {/* SUBSCRIPTION PLANS */}
                    {activeTab === "plans" && (
                        <div>
                            <SectionHeading
                                title="Available Subscription Plans"
                                description="These are the subscription tiers available to your client companies."
                            />

                            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                                {plans.map((plan, index) => (
                                    <div
                                        key={plan.slug}
                                        className="rounded-2xl border border-slate-200 p-5 transition hover:border-blue-300 hover:shadow-md"
                                    >
                                        <div className="flex items-center justify-between">
                                            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                                                <CreditCard size={21} />
                                            </div>
                                            <span className="text-xs font-bold text-slate-400">
                                                PLAN 0{index + 1}
                                            </span>
                                        </div>

                                        <h3 className="mt-5 text-xl font-bold text-slate-900">
                                            {plan.name}
                                        </h3>
                                        <p className="mt-2 text-sm text-slate-500">
                                            {plan.description}
                                        </p>

                                        <div className="mt-5 border-t border-slate-100 pt-4">
                                            <span className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold capitalize text-slate-700">
                                                {plan.slug}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* ADD ADMIN USER */}
                    {activeTab === "add-admin" && (
                        <form onSubmit={createAdmin}>
                            <SectionHeading
                                title="Create Administrator"
                                description="Create a new user who can access the CRM admin panel."
                            />

                            <div className="grid gap-5 md:grid-cols-2">
                                <Field
                                    label="Full Name"
                                    value={newAdmin.name}
                                    onChange={(e) => setNewAdmin((p) => ({ ...p, name: e.target.value }))}
                                    icon={User}
                                    placeholder="Enter full name"
                                />

                                <Field
                                    label="Email Address"
                                    type="email"
                                    value={newAdmin.email}
                                    onChange={(e) => setNewAdmin((p) => ({ ...p, email: e.target.value }))}
                                    icon={Mail}
                                    placeholder="Enter email address"
                                />

                                <Field
                                    label="Phone Number"
                                    value={newAdmin.phone}
                                    onChange={(e) => setNewAdmin((p) => ({ ...p, phone: e.target.value }))}
                                    icon={Phone}
                                    placeholder="Enter phone number"
                                />

                                <Field
                                    label="Password"
                                    type="password"
                                    value={newAdmin.password}
                                    onChange={(e) => setNewAdmin((p) => ({ ...p, password: e.target.value }))}
                                    icon={Lock}
                                    placeholder="Minimum 8 characters"
                                />

                                <SelectField
                                    label="Administrator Role"
                                    value={newAdmin.role}
                                    onChange={(e) => setNewAdmin((p) => ({ ...p, role: e.target.value }))}
                                    options={roles
                                        .filter((role) =>
                                            profile.role === "owner" ||
                                            !["owner", "superadmin"].includes(role)
                                        )
                                        .map((role) => ({
                                            value: role,
                                            label: role.charAt(0).toUpperCase() + role.slice(1),
                                        }))}
                                />
                            </div>

                            <div className="mt-7">
                                <h3 className="mb-2 text-sm font-bold text-slate-800">
                                    Assign Permissions
                                </h3>

                                <p className="mb-5 text-xs text-slate-500">
                                    Select the modules and actions this administrator can access.
                                </p>

                                <div className="space-y-5">
                                    {permissionGroups.map((group) => (
                                        <div
                                            key={group.label}
                                            className="rounded-xl border border-slate-200 p-4"
                                        >
                                            <h4 className="mb-3 text-sm font-bold text-slate-800">
                                                {group.label}
                                            </h4>

                                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                                {group.permissions.map((permission) => (
                                                    <label
                                                        key={permission}
                                                        className="flex cursor-pointer items-center gap-3 rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-700 transition hover:bg-blue-50"
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            checked={newAdmin.permissions.includes(permission)}
                                                            onChange={(e) =>
                                                                togglePermission(
                                                                    permission,
                                                                    e.target.checked,
                                                                    setNewAdmin
                                                                )
                                                            }
                                                            className="h-4 w-4 accent-blue-600"
                                                        />

                                                        <span>{permission}</span>
                                                    </label>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="mt-8 flex justify-end border-t border-slate-100 pt-5">
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                                >
                                    <Plus size={17} />
                                    {saving ? "Creating..." : "Create Admin User"}
                                </button>
                            </div>
                        </form>
                    )}
                </main>
            </div>
        </div>
    );
}
