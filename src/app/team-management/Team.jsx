// src/app/team-management/Team.jsx

'use client';

import Roles from '@/components/user/team/Role';
import Users from '@/components/user/team/User';
import { hasPermission } from '@/utils/permissions';
import { useSelector } from 'react-redux';
import axios from 'axios';
import { ArrowLeft, EllipsisVertical, Shield, User } from 'lucide-react';
import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';

export default function Team() {
    const currentUser = useSelector((state) => state.userAuth.user);

    const canAccess = hasPermission(currentUser?.roleId, 'team_management', 'access');
    const canAdd = hasPermission(currentUser?.roleId, 'team_management', 'add');
    const canEdit = hasPermission(currentUser?.roleId, 'team_management', 'edit');
    const canDelete = hasPermission(currentUser?.roleId, 'team_management', 'delete');

    const [open, setOpen] = useState(false);
    const [active, setActive] = useState('user');
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(false);
    const [loading1, setLoading1] = useState(false);
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(25);
    const [users, setUsers] = useState([]);
    const [roles, setRoles] = useState([]);

    const [form, setForm] = useState({
        name: '',
        email: '',
        phone: '',
        password: '',
        roleId: '',
    });

    const tabs = [
        {
            id: 'user',
            label: 'User',
            icon: User,
        },
        {
            id: 'role',
            label: 'Role',
            icon: Shield,
        },
    ];

    // ================= GET USERS =================
    const getUsers = async () => {
        try {
            setLoading(true);

            const res = await axios.get(
                `/api/user?page=${page}&limit=${rowsPerPage}&search=${search}`,
                { withCredentials: true }
            );

            setUsers(res.data.data);
            setTotal(res.data.pagination.total);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to load users.');
        } finally {
            setLoading(false);
        }
    };

    // ================= GET ROLES =================
    const fetchRoles = async () => {
        try {
            setLoading1(true);

            const data = await axios.get('/api/user/roles', {
                withCredentials: true,
            });

            if (data.data.success) {
                setRoles(data.data.roles || []);
            }
        } catch (error) {
            console.error('Get roles error:', error);
        } finally {
            setLoading1(false);
        }
    };

    useEffect(() => {
        if (canAccess) {
            fetchRoles();
        }
    }, [canAccess]);

    useEffect(() => {
        if (!canAccess) return;

        const timer = setTimeout(() => {
            getUsers();
        }, 500);

        return () => clearTimeout(timer);
    }, [canAccess, page, rowsPerPage, search]);

    // ================= CREATE USER =================
    const handleCreateUser = async () => {
        if (!canAdd) {
            return toast.error('You do not have permission to add users.');
        }

        if (
            !form.name.trim() ||
            !form.email.trim() ||
            !form.phone.trim() ||
            !form.password.trim() ||
            !form.roleId
        ) {
            return toast.error('All fields are mandatory');
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(form.email)) {
            return toast.error('Please enter a valid email address');
        }

        if (!/^\d{10}$/.test(form.phone)) {
            return toast.error('Phone number must be exactly 10 digits');
        }

        const toastId = toast.loading('Creating user...');

        try {
            setLoading(true);

            const res = await axios.post('/api/user', form, {
                withCredentials: true,
            });

            toast.success(res.data.message, { id: toastId });

            setOpen(false);

            setForm({
                name: '',
                email: '',
                phone: '',
                password: '',
                roleId: '',
            });

            getUsers();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to create user.', {
                id: toastId,
            });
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
                        You do not have permission to access team management.
                    </p>
                    <Link href="/settings" className="btn-primary mt-5 inline-flex rounded-lg px-4 py-2">
                        Back to Settings
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-surface text-app min-h-screen">
            {/* HEADER */}
            <div className="bg-surface border-app sticky top-0 z-40 flex h-16 items-center justify-between border-b px-1 md:px-8">
                <div className="flex items-center gap-1 md:gap-2">
                    <Link href="/settings" className="bg-app border-app hover-app text-app rounded-xl border p-2">
                        <ArrowLeft size={20} />
                    </Link>

                    <h1 className="text-app text-sm font-bold">Users & roles</h1>
                </div>

                <div className="flex items-center gap-1 text-sm md:gap-2">
                    <button className="bg-app border-app hover-app text-app rounded-xl border p-2">
                        <EllipsisVertical size={18} />
                    </button>
                </div>
            </div>

            {/* TABS */}
            <div className="bg-surface border-app sticky top-16 z-40 flex h-10 items-center gap-2 overflow-x-auto overflow-y-hidden border-b px-1 md:px-8">
                {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = active === tab.id;

                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActive(tab.id)}
                            className={`relative flex h-11 min-w-max items-center justify-center gap-2 border-b-2 px-5 text-sm font-medium whitespace-nowrap transition-all duration-200 ${isActive
                                    ? 'border-blue-600 bg-blue-500/10 text-blue-600 dark:text-blue-400'
                                    : 'text-app hover-app border-transparent'
                                }`}
                        >
                            <Icon size={16} />
                            <span>{tab.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* USERS */}
            {active === 'user' && (
                <Users
                    setOpen={setOpen}
                    search={search}
                    setSearch={setSearch}
                    loading={loading}
                    users={users}
                    page={page}
                    setPage={setPage}
                    total={total}
                    rowsPerPage={rowsPerPage}
                    setRowsPerPage={setRowsPerPage}
                    setForm={setForm}
                    form={form}
                    handleCreateUser={handleCreateUser}
                    open={open}
                    roles={roles}
                    canAdd={canAdd}
                    canEdit={canEdit}
                    canDelete={canDelete}
                />
            )}

            {/* ROLES */}
            {active === 'role' && (
                <Roles
                    roles={roles}
                    fetchRoles={fetchRoles}
                    loading={loading1}
                    canAdd={canAdd}
                    canEdit={canEdit}
                    canDelete={canDelete}
                />
            )}
        </div>
    );
}