
'use client';

import {
    Inbox,
    Star,
    Send,
    FileText,
    Archive,
    Trash2,
    PenLine,
    Mail,
    X,
    ChevronLeft,
    ChevronRight,
    Settings,
} from 'lucide-react';

const folders = [
    {
        id: 'inbox',
        label: 'Inbox',
        icon: Inbox,
    },
    {
        id: 'starred',
        label: 'Starred',
        icon: Star,
    },
    {
        id: 'sent',
        label: 'Sent',
        icon: Send,
    },
    {
        id: 'drafts',
        label: 'Drafts',
        icon: FileText,
    },
    {
        id: 'archived',
        label: 'Archived',
        icon: Archive,
    },
    {
        id: 'trash',
        label: 'Trash',
        icon: Trash2,
    },
];

export default function EmailSidebar({
    activeFolder = 'inbox',
    onFolderChange,
    onCompose,
    accountEmail = '',
    connected = false,
    unreadCount = 0,
    sidebarOpen = false,
    onClose,
    collapsed = false,
    onToggleCollapse,
}) {
    return (
        <>
            {/* Mobile overlay */}
            {sidebarOpen && (
                <div
                    className="fixed inset-0 z-40 bg-black/40 lg:hidden"
                    onClick={onClose}
                />
            )}

            <aside
                className={`
                    bg-card border-app flex h-[calc(100vh-60px)] shrink-0 flex-col border-r
                    transition-all duration-200
                    fixed inset-y-0 left-0 z-50 w-64
                    lg:relative lg:inset-auto lg:z-auto
                    ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
                    ${collapsed ? 'lg:w-[76px]' : 'lg:w-64'}
                `}
            >

                {/* Header */}
                <div className="border-app flex h-16 items-center justify-between border-b px-4">

                    <div className="flex min-w-0 items-center gap-3">

                        <div className="bg-primary/10 text-primary rounded-xl p-2">
                            <Mail size={21} />
                        </div>

                        {!collapsed && (
                            <span className="text-app truncate text-lg font-bold">
                                Mail
                            </span>
                        )}
                    </div>

                    <button
                        onClick={onClose}
                        className="hover-app rounded-lg p-2 lg:hidden"
                    >
                        <X size={18} />
                    </button>

                    <button
                        onClick={onToggleCollapse}
                        className="hover-app text-muted hidden rounded-lg p-2 lg:block"
                        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                    >
                        {collapsed ? (
                            <ChevronRight size={17} />
                        ) : (
                            <ChevronLeft size={17} />
                        )}
                    </button>
                </div>

                {/* Compose */}
                <div className="p-4">
                    <button
                        onClick={() => {
                            onCompose?.();
                            onClose?.();
                        }}
                        className={`
                            btn-primary flex items-center justify-center gap-2 rounded-xl
                            px-4 py-3 text-sm font-semibold
                            ${collapsed ? 'lg:w-full lg:px-2' : 'w-full'}
                        `}
                    >
                        <PenLine size={18} />

                        {!collapsed && (
                            <span>Compose</span>
                        )}
                    </button>
                </div>

                {/* Folders */}
                <nav className="flex-1 space-y-1 overflow-y-auto px-3">

                    {!collapsed && (
                        <p className="text-muted px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider">
                            Mailboxes
                        </p>
                    )}

                    {folders.map((folder) => {
                        const Icon = folder.icon;
                        const active = activeFolder === folder.id;

                        return (
                            <button
                                key={folder.id}
                                onClick={() => {
                                    onFolderChange?.(folder.id);
                                    onClose?.();
                                }}
                                title={collapsed ? folder.label : undefined}
                                className={`
                                    flex w-full items-center gap-3 rounded-lg px-3 py-3
                                    text-sm transition-colors
                                    ${active
                                        ? 'bg-primary/10 text-primary font-semibold'
                                        : 'text-muted hover-app'}
                                    ${collapsed ? 'lg:justify-center lg:px-2' : ''}
                                `}
                            >
                                <Icon
                                    size={18}
                                    className="shrink-0"
                                />

                                {!collapsed && (
                                    <>
                                        <span className="flex-1 text-left">
                                            {folder.label}
                                        </span>

                                        {folder.id === 'inbox' && unreadCount > 0 && (
                                            <span className="bg-primary text-white rounded-full px-2 py-0.5 text-[10px] font-semibold">
                                                {unreadCount > 99
                                                    ? '99+'
                                                    : unreadCount}
                                            </span>
                                        )}
                                    </>
                                )}
                            </button>
                        );
                    })}
                </nav>

                {/* Account */}
                <div className="border-app border-t p-3">

                    {!collapsed && (
                        <div className="bg-app rounded-xl p-3">

                            <div className="flex items-center gap-2">
                                <div className="bg-primary/10 text-primary rounded-lg p-2">
                                    <Mail size={16} />
                                </div>

                                <div className="min-w-0 flex-1">
                                    <p className="text-app text-xs font-semibold">
                                        Gmail Account
                                    </p>

                                    <p className="text-muted truncate text-[10px]">
                                        {connected
                                            ? accountEmail
                                            : 'Not connected'}
                                    </p>
                                </div>

                                <span
                                    className={`h-2 w-2 rounded-full ${connected
                                        ? 'bg-green-500'
                                        : 'bg-red-500'
                                        }`}
                                />
                            </div>

                            <p className="text-muted text-[10px]">
                                {connected
                                    ? 'Your mailbox is connected'
                                    : 'Connect Gmail to access emails'}
                            </p>
                        </div>
                    )}

                    {collapsed && (
                        <div
                            title={accountEmail || 'Gmail not connected'}
                            className="flex justify-center"
                        >
                            <span
                                className={`h-2.5 w-2.5 rounded-full ${connected
                                    ? 'bg-green-500'
                                    : 'bg-red-500'
                                    }`}
                            />
                        </div>
                    )}
                </div>
            </aside>
        </>
    );
}
