// src/app/api/user/roles/[id]/route.js


import { NextResponse } from 'next/server';
import mongoose from 'mongoose';

import { connectDB } from '@/config/db';
import Role from '@/models/role.model.js';
import User from '@/models/user.model.js';
import { getCurrentUser } from '@/utils/auth';
import { PERMISSION_MODULES } from '@/constants/permissions.js';

export async function PUT(request, { params }) {
    try {
        await connectDB();

        // ---------------------------------------
        // AUTHENTICATION
        // ---------------------------------------

        const currentUser = await getCurrentUser(request);

        if (!currentUser?._id) {
            return NextResponse.json(
                { success: false, message: 'Unauthorized.' },
                { status: 401 }
            );
        }

        // ---------------------------------------
        // GET CURRENT USER ROLE
        // ---------------------------------------

        const user = await User.findById(currentUser._id)
            .populate('roleId', 'name permissions isSystemRole');

        if (!user) {
            return NextResponse.json(
                { success: false, message: 'User not found.' },
                { status: 404 }
            );
        }

        const userRole = user.roleId;

        if (!userRole) {
            return NextResponse.json(
                { success: false, message: 'User role not found.' },
                { status: 403 }
            );
        }

        // ---------------------------------------
        // CHECK EDIT PERMISSION
        // ---------------------------------------

        const teamPermission = userRole.permissions?.find(
            (permission) => permission.module === 'team_management'
        );

        const canEditRoles =
            userRole.isSystemRole ||
            teamPermission?.actions?.includes('edit');

        if (!canEditRoles) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'You are not authorized to edit role permissions.',
                },
                { status: 403 }
            );
        }

        // ---------------------------------------
        // GET PARAMS
        // ---------------------------------------

        const { id } = await params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return NextResponse.json(
                { success: false, message: 'Invalid role ID.' },
                { status: 400 }
            );
        }

        // ---------------------------------------
        // GET BODY
        // ---------------------------------------

        const body = await request.json();
        const { permissions } = body;

        if (!Array.isArray(permissions)) {
            return NextResponse.json(
                { success: false, message: 'Permissions must be an array.' },
                { status: 400 }
            );
        }

        // ---------------------------------------
        // FIND ROLE IN SAME COMPANY
        // ---------------------------------------

        const role = await Role.findOne({
            _id: id,
            companyId: user.companyId,
        });

        if (!role) {
            return NextResponse.json(
                { success: false, message: 'Role not found.' },
                { status: 404 }
            );
        }

        // ---------------------------------------
        // PROTECT SYSTEM ROLE
        // ---------------------------------------

        if (role.isSystemRole) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'System role permissions cannot be changed.',
                },
                { status: 403 }
            );
        }

        // ---------------------------------------
        // VALIDATE PERMISSIONS
        // ---------------------------------------

        const validModules = new Map(
            PERMISSION_MODULES.map((module) => [module.key, module])
        );

        const allowedScopes = ['own', 'team', 'all'];

        const cleanPermissions = [];
        const usedModules = new Set();

        for (const permission of permissions) {
            if (!permission || typeof permission !== 'object' || Array.isArray(permission)) {
                return NextResponse.json(
                    { success: false, message: 'Invalid permission format.' },
                    { status: 400 }
                );
            }

            const moduleKey = permission.module;
            const module = validModules.get(moduleKey);

            if (!module) {
                return NextResponse.json(
                    { success: false, message: `Invalid module: ${moduleKey}` },
                    { status: 400 }
                );
            }

            if (usedModules.has(moduleKey)) {
                return NextResponse.json(
                    { success: false, message: `Duplicate module: ${moduleKey}` },
                    { status: 400 }
                );
            }

            usedModules.add(moduleKey);

            if (!Array.isArray(permission.actions)) {
                return NextResponse.json(
                    { success: false, message: `Invalid actions for ${moduleKey}.` },
                    { status: 400 }
                );
            }

            const validActions = [];

            for (const action of permission.actions) {
                if (
                    typeof action !== 'string' ||
                    !module.actions.includes(action)
                ) {
                    return NextResponse.json(
                        {
                            success: false,
                            message: `Invalid action "${action}" for ${moduleKey}.`,
                        },
                        { status: 400 }
                    );
                }

                if (!validActions.includes(action)) {
                    validActions.push(action);
                }
            }

            const scope = permission.scope;

            if (!allowedScopes.includes(scope)) {
                return NextResponse.json(
                    {
                        success: false,
                        message: `Invalid scope for ${moduleKey}.`,
                    },
                    { status: 400 }
                );
            }

            if (validActions.length > 0) {
                cleanPermissions.push({
                    module: moduleKey,
                    actions: validActions,
                    scope,
                });
            }
        }

        // ---------------------------------------
        // SAVE PERMISSIONS
        // ---------------------------------------

        role.permissions = cleanPermissions;

        await role.save();

        // ---------------------------------------
        // RETURN UPDATED ROLE
        // ---------------------------------------

        const updatedRole = await Role.findById(role._id)
            .populate('createdBy', 'name email')
            .lean();

        return NextResponse.json(
            {
                success: true,
                message: 'Permissions updated successfully.',
                data: updatedRole,
            },
            { status: 200 }
        );

    } catch (error) {
        console.error('UPDATE ROLE PERMISSIONS ERROR:', error);

        return NextResponse.json(
            {
                success: false,
                message: error.message || 'Failed to update permissions.',
            },
            {
                status: error.name === 'JsonWebTokenError' ? 401 : 400,
            }
        );
    }
}

