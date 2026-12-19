// src/constants/permissions.js

export const PERMISSION_ACTIONS = [
    {
        key: 'access',
        label: 'Access',
    },
    {
        key: 'add',
        label: 'Add',
    },
    {
        key: 'edit',
        label: 'Edit',
    },
    {
        key: 'delete',
        label: 'Delete',
    },
    {
        key: 'import',
        label: 'Import',
    },
    {
        key: 'export',
        label: 'Export',
    },
];

export const PERMISSION_SCOPES = [
    {
        key: 'own',
        label: 'Own',
    },
    {
        key: 'team',
        label: 'Team',
    },
    {
        key: 'all',
        label: 'All',
    },
];

export const PERMISSION_MODULES = [
    {
        key: 'dashboard',
        name: 'Dashboard',
        path: '/dashboard',
        actions: ['access',],
    },

    {
        key: 'leads',
        name: 'Leads',
        path: '/leads',
        actions: ['access', 'add', 'edit', 'delete', 'import', 'export',],
    },

    {
        key: 'profile',
        name: 'Profile',
        path: '/profile',
        actions: ['access', 'edit'],
    },

    {
        key: 'call_logs',
        name: 'Call Logs',
        path: '/call-logs',
        actions: ['access', 'export'],
    },

    {
        key: 'tasks',
        name: 'Tasks',
        path: '/tasks',
        actions: ['access', 'add', 'edit', 'delete',],
    },

    {
        key: 'reports',
        name: 'Reports',
        path: '/reports',
        actions: ['access', 'export',],
    },

    {
        key: 'organization_settings',
        name: 'Organization Settings',
        path: '/organization-settings',
        actions: ['access', 'edit'],
    },

    {
        key: 'team_management',
        name: 'Team Management',
        path: '/team-management',
        actions: ['access', 'add', 'edit', 'delete', 'import', 'export',],
    },

    {
        key: 'integration',
        name: 'Integration',
        path: '/integration',
        actions: ['access', 'add', 'edit', 'delete'],
    },

    {
        key: 'products',
        name: 'Products',
        path: '/products',
        actions: ['access', 'add', 'edit', 'delete', 'import', 'export'],
    },

    {
        key: 'quotations',
        name: 'Quotations',
        path: '/quotations',
        actions: ['access', 'add', 'edit', 'delete', 'export'],
    },

    {
        key: 'invoices',
        name: 'Invoices',
        path: '/invoices',
        actions: ['access', 'add', 'edit', 'delete', 'export'],
    },

    {
        key: 'settings',
        name: 'Settings',
        path: '/settings',
        actions: ['access',],
    },
];

/**
 * Default permissions for a newly created role.
 *
 * Every available action for every module is enabled.
 * Every module gets scope = "all".
 */
export const getDefaultRolePermissions = () => {
    return PERMISSION_MODULES.map((module) => ({
        module: module.key,
        actions: [...module.actions],
        scope: 'all',
    }));
};
