
// src/utils/dataScope.js

export const applyLeadScope = ({ filter, user, role }) => {
    const permission = role?.permissions?.find(
        (item) => item.module === 'leads'
    );

    if (role?.isSystemRole) {
        return filter;
    }

    if (!permission?.actions?.includes('access')) {
        throw new Error("You don't have permission to access leads");
    }

    switch (permission.scope) {
        case 'all':
            return filter;

        case 'own':
            filter.assignedTo = user._id;
            return filter;

        case 'team':
            if (!user.teamId) {
                throw new Error('Team not assigned to user');
            }

            filter.teamId = user.teamId;
            return filter;

        default:
            throw new Error('Invalid lead access scope');
    }
};
