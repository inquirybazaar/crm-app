// src/app/leads/edit/[id]/components/EditHeader.jsx
'use client';

import Link from 'next/link';
import { Activity, ArrowLeft, ArrowRight, CalendarDays, ClipboardCheck, FileText, LaptopMinimalCheck, Mail, MessageCircle, MoreVertical, Phone, TrendingUp, User } from 'lucide-react';

export default function EditHeader({ lead, loading, onEdit, active, setActive, canEdit = false, canAccessTasks = false, canAccessCall, overdueTaskCount }) {
    const tabs = [
        { id: 'Insight', label: 'Insight', icon: User },
        { id: 'overview', label: 'Overview', icon: User },
        { id: 'meeting', label: 'Meetings', icon: LaptopMinimalCheck, badge: lead?.meetingCount || '0' },
        { id: 'notes', label: 'Notes', icon: FileText, badge: lead?.notes?.length || '0' },
        { id: 'activities', label: 'Activities', icon: Activity, badge: lead?.activities?.length || '0' },
        ...(canAccessCall
            ? [{ id: 'calls', label: 'Call History', icon: Phone, badge: lead?.callCount || '0' },]
            : []),
        { id: 'stage', label: 'Stage History', icon: TrendingUp, badge: lead?.stageHistory?.length || '0' },
        ...(canAccessTasks
            ? [{
                id: 'task',
                label: 'Tasks',
                icon: ClipboardCheck,
                badge: overdueTaskCount > 0
                    ? `${overdueTaskCount} Overdue`
                    : lead?.taskCount || '0',
            }]
            : []),
    ];

    return (
        <>
            {/* HEADER */}
            <div className="bg-surface border-app sticky top-16 z-40 border-b px-2 py-3 md:px-8">
                {/* Header */}
                <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                        <Link
                            href="/leads"
                            className="bg-app border-app hover-app text-app shrink-0 rounded-xl border p-2"
                        >
                            <ArrowLeft size={20} />
                        </Link>

                        <div className="bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold">
                            {lead?.name?.substring(0, 2).toUpperCase() || 'LD'}
                        </div>

                        <h1 className="text-app flex min-w-0 flex-col text-sm font-bold">
                            <span className="truncate">{lead?.name || '-'}</span>
                            <span className="text-muted flex items-center gap-1 text-xs font-normal">
                                <User size={12} />
                                {lead?.assignedTo?.name || 'Unassigned'}
                            </span>
                        </h1>
                    </div>

                    <div className="flex shrink-0 items-center gap-1 text-sm md:gap-2">
                        <Link
                            href="/leads"
                            className="bg-app border-app hover-app text-app flex h-8 items-center rounded-lg border px-3"
                        >
                            Cancel
                        </Link>

                        {canEdit && (
                            <button
                                disabled={loading}
                                onClick={onEdit}
                                className="btn-primary h-8 rounded-lg px-3"
                            >
                                {loading ? 'Editing' : 'Edit Lead'}
                            </button>
                        )}
                    </div>
                </div>

                {/* Sales Pipeline */}
                <div className="mt-4">
                    {(() => {
                        const stages = [
                            { id: 'new', label: 'New' },
                            { id: 'contacted', label: 'Contacted' },
                            { id: 'qualified', label: 'Qualified' },
                            { id: 'proposal_sent', label: 'Proposal Sent' },
                            { id: 'negotiation', label: 'Negotiation' },
                            { id: 'won', label: 'Won' },
                        ];

                        const currentStage = lead?.stage;
                        const activeIndex = stages.findIndex(
                            (stage) => stage.id === currentStage
                        );

                        const isLost = currentStage === 'lost';

                        return (
                            <>
                                <div className="flex items-center gap-1">
                                    {stages.map((stage, index) => {
                                        const completed = !isLost && activeIndex >= 0 && index < activeIndex;
                                        const active = !isLost && index === activeIndex;

                                        return (
                                            <div key={stage.id} className="min-w-0 flex-1">
                                                <div
                                                    className={`h-1.5 rounded-full transition-colors ${completed
                                                            ? 'bg-blue-600'
                                                            : active
                                                                ? 'bg-orange-500'
                                                                : 'bg-app border border-app'
                                                        }`}
                                                />

                                                <p
                                                    className={`mt-1.5 truncate text-[9px] md:text-[10px] ${active
                                                            ? 'font-bold text-orange-600 dark:text-orange-400'
                                                            : completed
                                                                ? 'font-medium text-blue-600 dark:text-blue-400'
                                                                : 'text-muted'
                                                        }`}
                                                >
                                                    {stage.label}
                                                </p>
                                            </div>
                                        );
                                    })}
                                </div>

                                <div className="mt-2 flex items-center justify-between">
                                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${isLost
                                            ? 'bg-red-500/10 text-red-600 dark:text-red-400'
                                            : currentStage === 'won'
                                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                                : 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                                        }`}>
                                        {isLost
                                            ? 'Lost'
                                            : stages.find((stage) => stage.id === currentStage)?.label || 'No Stage'}
                                    </span>

                                    <span className="text-muted text-[10px]">
                                        {activeIndex >= 0
                                            ? `${activeIndex + 1} of ${stages.length} stages`
                                            : isLost ? 'Closed' : 'Pipeline'}
                                    </span>
                                </div>
                            </>
                        );
                    })()}
                </div>
            </div>


            {/* TABS */}
            <div className="bg-surface border-app sticky top-[201] z-40 flex h-10 items-center overflow-x-auto overflow-y-hidden border-b px-1 md:px-4">
                {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = active === tab.id;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActive(tab.id)}
                            className={`relative flex h-11 min-w-max items-center justify-center gap-2 border-b-2 px-5 text-sm font-medium whitespace-nowrap transition-all duration-200 ${isActive ? 'border-blue-600 bg-blue-500/10 text-blue-600 dark:text-blue-400' : 'text-app hover-app border-transparent'
                                }`}
                        >
                            <Icon size={16} />
                            <span>{tab.label}</span>
                            {tab.badge && (
                                <span
                                    className={`flex h-5 min-w-5 px-2 items-center justify-center rounded-full text-[10px] ${isActive ? 'bg-blue-600 text-white' : 'bg-app border-app text-app border'
                                        }`}
                                >
                                    {tab.badge}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>
        </>
    );
}
