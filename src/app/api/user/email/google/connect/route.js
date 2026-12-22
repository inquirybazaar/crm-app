
import { NextResponse } from 'next/server';
import { google } from 'googleapis';
import crypto from 'crypto';

import { getCurrentUser } from '@/utils/auth';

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

function getTenantOrigin(request) {
    const url = new URL(request.url);

    const isLocalhost = [
        'localhost',
        '127.0.0.1',
    ].includes(url.hostname);

    if (
        !isLocalhost &&
        !url.hostname.startsWith('crm.')
    ) {
        throw new Error('Invalid CRM domain.');
    }

    if (
        process.env.NODE_ENV === 'production' &&
        url.protocol !== 'https:'
    ) {
        throw new Error('HTTPS is required.');
    }

    return url.origin;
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

        const clientId = process.env.GOOGLE_CLIENT_ID;
        const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
        const redirectUri = process.env.GOOGLE_EMAIL_REDIRECT_URI;

        if (!clientId || !clientSecret || !redirectUri) {
            throw new Error('Google OAuth configuration is missing.');
        }

        const tenantOrigin = getTenantOrigin(request);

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

        // No cookie required. State is cryptographically signed.
        return NextResponse.redirect(authUrl);

    } catch (error) {
        console.error('GMAIL CONNECT ERROR:', error.message);

        return NextResponse.json(
            {
                success: false,
                message: error.message || 'Unable to connect Gmail.',
            },
            { status: 500 }
        );
    }
}
