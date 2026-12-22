
import { NextResponse } from 'next/server';
import { google } from 'googleapis';
import crypto from 'crypto';

import { getCurrentUser } from '@/utils/auth';
import { connectDB } from '@/config/db';
import Company from '@/models/company.model.js';

const GMAIL_SCOPES = [
    'openid',
    'email',
    'https://www.googleapis.com/auth/gmail.readonly',
    'https://www.googleapis.com/auth/gmail.send',
    'https://www.googleapis.com/auth/gmail.modify',
];

function signState(payload) {
    const key = process.env.EMAIL_TOKEN_ENCRYPTION_KEY;

    if (!key || !/^[a-f0-9]{64}$/i.test(key)) {
        throw new Error('Email encryption key is missing or invalid.');
    }

    const encoded = Buffer
        .from(JSON.stringify(payload))
        .toString('base64url');

    const signature = crypto
        .createHmac('sha256', Buffer.from(key, 'hex'))
        .update(encoded)
        .digest('hex');

    return `${encoded}.${signature}`;
}

function getTenantOrigin(crmDomain) {
    if (!crmDomain) {
        throw new Error('Company CRM domain not found.');
    }

    const hostname = crmDomain
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .replace(/\/+$/, '');

    // Production CRM domains must be valid hostnames.
    if (
        !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(hostname)
    ) {
        throw new Error('Invalid company CRM domain.');
    }

    return `https://${hostname}`;
}

export async function GET(request) {
    try {
        const user = await getCurrentUser(request);

        if (!user?._id || !user?.companyId) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'Unauthorized',
                },
                { status: 401 }
            );
        }

        await connectDB();

        // Get the authenticated user's actual company domain.
        const company = await Company.findById(user.companyId)
            .select('crmDomain status')
            .lean();

        if (!company) {
            throw new Error('Company not found.');
        }

        if (company.status !== 'active') {
            throw new Error('Your company account is not active.');
        }

        const tenantOrigin = getTenantOrigin(company.crmDomain);

        const clientId = process.env.GOOGLE_CLIENT_ID;
        const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
        const redirectUri = process.env.GOOGLE_EMAIL_REDIRECT_URI;

        if (!clientId || !clientSecret || !redirectUri) {
            throw new Error('Google OAuth configuration is missing.');
        }

        const oauth2Client = new google.auth.OAuth2(
            clientId,
            clientSecret,
            redirectUri
        );

        const state = signState({
            userId: user._id.toString(),
            companyId: user.companyId.toString(),
            returnOrigin: tenantOrigin,
            nonce: crypto.randomBytes(32).toString('hex'),
            createdAt: Date.now(),
        });

        const authUrl = oauth2Client.generateAuthUrl({
            access_type: 'offline',
            prompt: 'consent',
            scope: GMAIL_SCOPES,
            state,
            include_granted_scopes: true,
        });

        return NextResponse.redirect(authUrl);

    } catch (error) {
        console.error('GMAIL CONNECT ERROR:', error);

        return NextResponse.json(
            {
                success: false,
                message: error.message || 'Unable to connect Gmail.',
            },
            { status: 500 }
        );
    }
}
