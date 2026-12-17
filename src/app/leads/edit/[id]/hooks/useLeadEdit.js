// src/app/leads/edit/[id]/hooks/useLeadEdit.js
'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import axios from 'axios';
import toast from 'react-hot-toast';

const EMPTY_FORM = {
    name: '',
    email: '',
    phone: '',
    place: '',
    source: '',
    companyName: '',
    gstNumber: '',
    assignedTo: '',
    stage: 'new',
    priceRange: '',
    dealValue: '',
    expectedClosureDate: '',
    campaignId: '',
    campaignName: '',
    product: '',
    message: '',
};

export default function useLeadEdit() {
    const { id } = useParams();

    const [active, setActive] = useState('Insight');
    const [loading, setLoading] = useState(false);
    const [leadLoading, setLeadLoading] = useState(true);
    const [usersLoading, setUsersLoading] = useState(true);
    const [lead, setLead] = useState(null);
    const [users, setUsers] = useState([]);
    const [form, setForm] = useState(EMPTY_FORM);

    const handleChange = useCallback(({ target: { name, value } }) => {
        setForm((prev) => ({ ...prev, [name]: value }));
    }, []);

    const getUsers = useCallback(async () => {
        try {
            setUsersLoading(true);
            const res = await axios.get('/api/user?limit=100', { withCredentials: true });
            const fetchedUsers = res.data?.data || [];

            setUsers((prev) => {
                const merged = [...fetchedUsers];

                prev.forEach((user) => {
                    const exists = merged.some(
                        (item) => String(item._id) === String(user._id)
                    );

                    if (!exists) merged.push(user);
                });

                return merged;
            });
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to load users.');
        } finally {
            setUsersLoading(false);
        }
    }, []);

    const getLead = useCallback(async () => {
        if (!id) return;
        try {
            setLeadLoading(true);
            const res = await axios.get(`/api/user/lead/${id}`, { withCredentials: true });
            const data = res.data?.data;

            setLead(data);
            setForm({
                name: data.name || '',
                email: data.email || '',
                phone: data.phone || '',
                place: data.place || '',
                source: data.source || '',
                companyName: data.companyName || '',
                gstNumber: data.gstNumber || '',
                assignedTo: data.assignedTo?._id || data.assignedTo || '',
                stage: data.stage || 'new',
                priceRange: data.priceRange ?? '',          // ✅ preserves 0
                dealValue: data.dealValue ?? '',            // ✅ preserves 0
                expectedClosureDate: data.expectedClosureDate ? data.expectedClosureDate.slice(0, 10) : '',
                campaignId: data.campaignId || '',
                campaignName: data.campaignName || '',
                product: data.product || '',
                message: data.message || '',
            });
            // Keep the currently assigned employee available in the dropdown,
            // even if the users API does not include them in its first 100 results.
            if (data.assignedTo && typeof data.assignedTo === 'object' && data.assignedTo._id) {
                setUsers((prev) => {
                    const exists = prev.some(
                        (user) => String(user._id) === String(data.assignedTo._id)
                    );

                    return exists ? prev : [...prev, data.assignedTo];
                });
            }
            setActive('Insight');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to load lead');
        } finally {
            setLeadLoading(false);
        }
    }, [id]);

    useEffect(() => {
        if (!id) return;
        getLead();
        getUsers();
    }, [id, getLead, getUsers]);

    const handleEdit = useCallback(async () => {
        const toastId = toast.loading('Updating lead...');
        try {
            setLoading(true);

            // Build a payload with only the fields that actually changed.
            const payload = {};

            Object.entries(form).forEach(([key, value]) => {
                let original;

                switch (key) {
                    case 'assignedTo':
                        original = lead?.assignedTo?._id || lead?.assignedTo || '';
                        break;
                    case 'priceRange':
                        original = lead?.priceRange ?? '';
                        break;
                    case 'dealValue':
                        original = lead?.dealValue ?? '';
                        break;
                    case 'expectedClosureDate':
                        original = lead?.expectedClosureDate
                            ? lead.expectedClosureDate.slice(0, 10)
                            : '';
                        break;
                    default:
                        original = lead?.[key] ?? '';
                }

                const a = String(original ?? '');
                const b = String(value ?? '');

                if (a !== b) {
                    payload[key] = value;
                }
            });

            if (Object.keys(payload).length === 0) {
                toast('No changes to save.', { id: toastId });
                setLoading(false);
                return;
            }

            const res = await axios.put(`/api/user/lead/${id}`, payload, { withCredentials: true });
            toast.success(res.data.message, { id: toastId });
            await getLead();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update lead', { id: toastId });
        } finally {
            setLoading(false);
        }
    }, [id, form, lead, getLead]);

    return {
        id,
        active,
        setActive,
        loading,
        leadLoading,
        usersLoading,
        lead,
        users,
        form,
        handleChange,
        handleEdit,
        getLead,
    };
}