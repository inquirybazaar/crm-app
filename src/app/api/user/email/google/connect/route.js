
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

export async function GET(request) {
    try {
        const user = await getCurrentUser(request);

        if (!user || !user.companyId || !user._id) {
            return NextResponse.json(
                { success: false, message: 'Unauthorized' },
                { status: 401 }
            );
        }

        const clientId = process.env.GOOGLE_CLIENT_ID;
        const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
        const redirectUri = process.env.GOOGLE_EMAIL_REDIRECT_URI;

        if (!clientId || !clientSecret || !redirectUri) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'Google OAuth configuration is missing.',
                },
                { status: 500 }
            );
        }

        const oauth2Client = new google.auth.OAuth2(
            clientId,
            clientSecret,
            redirectUri
        );

        const state = crypto.randomBytes(32).toString('hex');

        const signedState = signState({
            state,
            userId: user._id.toString(),
            companyId: user.companyId.toString(),
            createdAt: Date.now(),
        });

        const authUrl = oauth2Client.generateAuthUrl({
            access_type: 'offline',
            prompt: 'consent',
            scope: GMAIL_SCOPES,
            state,
            include_granted_scopes: true,
        });

        // Redirect directly to Google OAuth
        const response = NextResponse.redirect(authUrl);

        // Save signed state for callback verification
        response.cookies.set('gmail_oauth_state', signedState, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/',
            maxAge: 10 * 60,
        });

        return response;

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
