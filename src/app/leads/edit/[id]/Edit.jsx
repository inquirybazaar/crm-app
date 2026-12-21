// src/app/leads/edit/[id]/Edit.jsx
'use client';
import { useEffect, useState } from 'react';
import axios from 'axios';
import BasicInfo from '@/components/user/leads/form/BasicInfo';
import CampaignInfo from '@/components/user/leads/form/CampaignInfo';
import CompanyInfo from '@/components/user/leads/form/CompanyInfo';
import DealInfo from '@/components/user/leads/form/DealInfo';
import Description from '@/components/user/leads/form/Description';
import Notes from '@/components/user/leads/form/Notes';
import Activities from '@/components/user/leads/form/Activities';
import Call from '@/components/user/leads/form/Call';
import Stage from '@/components/user/leads/form/Stage';
import Task from '@/components/user/leads/form/Task';
import Meetings from '@/components/user/leads/form/Meetings';

import useLeadEdit from './hooks/useLeadEdit';
import EditHeader from './components/EditHeader';
import InsightTab from './components/InsightTab';
import { useSelector } from 'react-redux';
import { hasPermission } from '@/utils/permissions';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';

const Wrap = ({ children }) => <div className="mx-auto max-w-4xl space-y-4 px-2 py-5 md:py-10">{children}</div>;

export default function Edit() {
    const { id, active, setActive, loading, leadLoading, usersLoading, lead, users, form, handleChange, handleEdit, getLead } = useLeadEdit();
    const [overdueTaskCount, setOverdueTaskCount] = useState(0);

    useEffect(() => {
        if (!id) return;

        const fetchOverdueTasks = async () => {
            try {
                const res = await axios.get(
                    `/api/user/task?leadId=${id}&limit=1000`,
                    { withCredentials: true }
                );

                const tasks = res.data.data?.tasks || [];
                const now = new Date();

                setOverdueTaskCount(
                    tasks.filter(
                        (task) =>
                            task.status === 'pending' &&
                            task.dueDate &&
                            new Date(task.dueDate).getTime() < now.getTime()
                    ).length
                );
            } catch (error) {
                console.error('FETCH OVERDUE TASKS ERROR:', error);
            }
        };

        fetchOverdueTasks();
    }, [id]);
    const user = useSelector((state) => state.userAuth.user);
    const router = useRouter();
    const canAccessLeads = hasPermission(user?.roleId, 'leads', 'access');
    const canEditLead = hasPermission(user?.roleId, 'leads', 'edit');
    const canAccessTasks = hasPermission(user?.roleId, 'tasks', 'access');
    const canAccessCall = hasPermission(user?.roleId, 'call_logs', 'access');

    const handleSave = () => {
        if (!canEditLead) {
            toast.error("You don't have permission to edit leads");
            return;
        }

        handleEdit();
    };

    if (leadLoading) {
        return (
            <div className="bg-surface text-app flex min-h-[calc(100vh-64px)] items-center justify-center">
                <div className="text-sm opacity-70">Loading lead...</div>
            </div>
        );
    }

    if (!canAccessLeads) {
        return (
            <div className="bg-surface text-app flex min-h-[calc(100vh-64px)] flex-col items-center justify-center text-center">
                <h2 className="text-xl font-bold">Access Denied</h2>
                <p className="mt-2 text-sm opacity-60">
                    You don't have permission to access leads.
                </p>
                <Link href="/leads" className="btn-primary mt-4 rounded-lg px-4 py-2">
                    Back to Leads
                </Link>
            </div>
        );
    }

    if (!lead) {
        return (
            <div className="bg-surface text-app flex min-h-[calc(100vh-64px)] items-center justify-center">
                Lead not found.
            </div>
        );
    }

    return (
        <div className="bg-surface min-h-screen">
            <EditHeader overdueTaskCount={overdueTaskCount} lead={lead} loading={loading} onEdit={handleSave} active={active} setActive={setActive} canEdit={canEditLead} canAccessTasks={canAccessTasks} canAccessCall={canAccessCall} />

            {active === 'Insight' && <InsightTab lead={lead} onSchedule={() => setActive('meeting')} />}

            {active === 'overview' && (
                <Wrap>
                    <BasicInfo form={form} handleChange={handleChange} />
                    <CompanyInfo form={form} handleChange={handleChange} />
                    <DealInfo form={form} handleChange={handleChange} users={users} usersLoading={usersLoading} />
                    <CampaignInfo form={form} handleChange={handleChange} />
                    <Description form={form} handleChange={handleChange} />
                </Wrap>
            )}

            {active === 'meeting' && <Meetings leadId={id} users={users} usersLoading={usersLoading} />}

            {active === 'notes' && (
                <Wrap>
                    <Notes notes={lead?.notes || []} leadId={id} getLead={getLead} />
                </Wrap>
            )}

            {active === 'activities' && (
                <Wrap>
                    <Activities activities={lead?.activities || []} />
                </Wrap>
            )}

            {active === 'calls' && canAccessCall && (
                <Wrap>
                    <Call leadId={id} />
                </Wrap>
            )}

            {active === 'stage' && (
                <Wrap>
                    <Stage stage={lead?.stageHistory || []} />
                </Wrap>
            )}

            {active === 'nostage' && (
                <Wrap>
                    <Stage nostage={lead?.stageHistory || []} />
                </Wrap>
            )}

            {active === 'task' && canAccessTasks && (
                <Wrap>
                    <Task
                        lead={lead}
                        getLead={getLead}
                        users={users}
                        usersLoading={usersLoading}
                    />
                </Wrap>
            )}
        </div>
    );
}
