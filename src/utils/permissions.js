
// src/utils/permissions.js
import { PERMISSION_MODULES, PERMISSION_ACTIONS } from "@/constants/permissions";

export const getPermission = (role, module) => {
    if (!role || !module) return null;

    if (role.isSystemRole) {
        const moduleConfig = PERMISSION_MODULES.find(
            (item) => item.key === module
        );

        if (!moduleConfig) return null;

        return {
            module,
            actions: PERMISSION_ACTIONS
                .filter(action => moduleConfig.actions.includes(action.key))
                .map(action => action.key),
            scope: 'all',
        };
    }

    return role.permissions?.find(
        (permission) => permission.module === module
    ) || null;
};

export const hasPermission = (role, module, action) => {
    const permission = getPermission(role, module);

    if (!permission) return false;

    if (action !== 'access' && !permission.actions?.includes('access')) {
        return false;
    }

    return permission.actions?.includes(action) || false;
};

export const getPermissionScope = (role, module) => {
    const permission = getPermission(role, module);

    if (!permission?.actions?.includes('access')) return null;

    return permission.scope || 'own';
};
