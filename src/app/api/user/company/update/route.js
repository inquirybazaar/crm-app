
import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';

import { connectDB } from '@/config/db';
import { getCurrentUser } from '@/utils/auth';
import { hasPermission } from '@/utils/permissions';

import Company from '@/models/company.model.js';

import {
    PutObjectCommand,
    DeleteObjectCommand,
} from '@aws-sdk/client-s3';

import {
    r2,
    R2_BUCKET,
    R2_PUBLIC_URL,
} from '@/config/cloudflare';

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
};

// ============================================================
// DELETE OLD COMPANY LOGO
// ============================================================

const deleteCompanyLogo = async (key, companyId) => {
    if (!key || !companyId) return;

    const allowedPrefix = `companies/${companyId}/`;

    // Never delete files belonging to another company.
    if (!key.startsWith(allowedPrefix)) {
        return;
    }

    try {
        await r2.send(
            new DeleteObjectCommand({
                Bucket: R2_BUCKET,
                Key: key,
            })
        );
    } catch (error) {
        console.error(
            'DELETE COMPANY LOGO ERROR:',
            error.message
        );
    }
};

// ============================================================
// UPDATE ORGANIZATION
// ============================================================

export async function PUT(request) {
    let uploadedKey = null;

    try {
        await connectDB();

        const user = await getCurrentUser(request);

        if (!user.companyId) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'Company not found',
                },
                { status: 400 }
            );
        }

        // ========================================================
        // PERMISSION CHECK
        // ========================================================

        if (
            !hasPermission(
                user.roleId,
                'organization_settings',
                'edit'
            )
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'You do not have permission to edit organization settings',
                },
                { status: 403 }
            );
        }

        const company = await Company.findById(user.companyId);

        if (!company) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'Company not found',
                },
                { status: 404 }
            );
        }

        const formData = await request.formData();

        const name = String(formData.get('name') || '').trim();
        const email = String(formData.get('email') || '').trim();
        const phone = String(formData.get('phone') || '').trim();
        const website = String(formData.get('website') || '').trim();
        const gst = String(formData.get('gst') || '').trim();
        const address = String(formData.get('address') || '').trim();
        const state = String(formData.get('state') || '').trim();
        const country = String(
            formData.get('country') || 'India'
        ).trim();

        const logoFile = formData.get('logo');
        const removeLogo = formData.get('removeLogo') === 'true';

        // ========================================================
        // UPDATE ORGANIZATION FIELDS
        // ========================================================

        const updateData = {
            name,
            email,
            phone,
            website,
            gst,
            address,
            state,
            country,
        };

        const oldLogoKey = company.logoField || '';

        // ========================================================
        // UPLOAD NEW COMPANY LOGO
        // ========================================================

        const hasNewLogo =
            logoFile &&
            typeof logoFile.arrayBuffer === 'function' &&
            logoFile.size > 0;

        if (hasNewLogo) {
            if (!ALLOWED_TYPES[logoFile.type]) {
                return NextResponse.json(
                    {
                        success: false,
                        message: 'Only JPG, PNG and WEBP images are allowed',
                    },
                    { status: 400 }
                );
            }

            if (logoFile.size > MAX_FILE_SIZE) {
                return NextResponse.json(
                    {
                        success: false,
                        message: 'Logo size cannot exceed 5MB',
                    },
                    { status: 400 }
                );
            }

            if (!R2_BUCKET || !R2_PUBLIC_URL) {
                throw new Error(
                    'Cloudflare R2 bucket or public URL is not configured'
                );
            }

            const extension = ALLOWED_TYPES[logoFile.type];

            const fileName = `logo-${randomUUID()}.${extension}`;

            const companyId = user.companyId.toString();

            const key = `companies/${companyId}/${fileName}`;

            const buffer = Buffer.from(
                await logoFile.arrayBuffer()
            );

            await r2.send(
                new PutObjectCommand({
                    Bucket: R2_BUCKET,
                    Key: key,
                    Body: buffer,
                    ContentType: logoFile.type,
                    ContentLength: buffer.length,
                    CacheControl: 'public, max-age=31536000',
                })
            );

            uploadedKey = key;

            updateData.logoUrl = `${R2_PUBLIC_URL}/${key}`;
            updateData.logoField = key;

        } else if (removeLogo) {
            updateData.logoUrl = '';
            updateData.logoField = '';
        }

        // ========================================================
        // SAVE COMPANY
        // ========================================================

        const updatedCompany = await Company.findByIdAndUpdate(
            user.companyId,
            {
                $set: updateData,
            },
            {
                new: true,
                runValidators: true,
            }
        );

        if (!updatedCompany) {
            throw new Error('Failed to update company');
        }

        // ========================================================
        // DELETE PREVIOUS LOGO AFTER SUCCESSFUL UPDATE
        // ========================================================

        if (
            oldLogoKey &&
            oldLogoKey !== updatedCompany.logoField &&
            (hasNewLogo || removeLogo)
        ) {
            await deleteCompanyLogo(
                oldLogoKey,
                user.companyId.toString()
            );
        }

        return NextResponse.json({
            success: true,
            message: 'Organization updated successfully',
            data: updatedCompany,
        });

    } catch (error) {
        console.error('UPDATE ORGANIZATION ERROR:', error);

        // If database update fails, remove the newly uploaded file.
        if (uploadedKey) {
            try {
                const user = await getCurrentUser(request);

                await deleteCompanyLogo(
                    uploadedKey,
                    user.companyId?.toString()
                );
            } catch (cleanupError) {
                console.error(
                    'NEW LOGO CLEANUP ERROR:',
                    cleanupError.message
                );
            }
        }

        const authErrors = [
            'Not authenticated',
            'Invalid or expired session',
            'Invalid token',
            'User not found',
            'User account is inactive',
        ];

        if (authErrors.includes(error.message)) {
            return NextResponse.json(
                {
                    success: false,
                    message: error.message,
                },
                { status: 401 }
            );
        }

        const status =
            error.code === 11000 ? 409 :
                error.name === 'ValidationError' ? 400 :
                    500;

        return NextResponse.json(
            {
                success: false,
                message:
                    error.code === 11000
                        ? 'Email or website already exists'
                        : error.message || 'Organization update failed',
            },
            { status }
        );
    }
}
