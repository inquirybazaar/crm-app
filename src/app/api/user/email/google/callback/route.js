
import { NextResponse } from 'next/server';
import { google } from 'googleapis';
import crypto from 'crypto';

import GoogleEmailAccount from '@/models/googleEmailAccount.model';
import {
    encryptEmailToken,
    decryptEmailToken,
} from '@/utils/emailTokenCrypto';
import { connectDB } from '@/config/db';

function verifyState(signedState, receivedState) {
    try {
        if (!signedState || !receivedState) return null;

        const [encoded, signature] = signedState.split('.');

        if (!encoded || !signature) return null;

        const key = process.env.EMAIL_TOKEN_ENCRYPTION_KEY;

        if (!key || !/^[a-f0-9]{64}$/i.test(key)) {
            return null;
        }

        const expectedSignature = crypto
            .createHmac('sha256', Buffer.from(key, 'hex'))
            .update(encoded)
            .digest('hex');

        const received = Buffer.from(signature, 'hex');
        const expected = Buffer.from(expectedSignature, 'hex');

        if (
            received.length !== expected.length ||
            !crypto.timingSafeEqual(received, expected)
        ) {
            return null;
        }

        const payload = JSON.parse(
            Buffer.from(encoded, 'base64url').toString('utf8')
        );

        if (payload.state !== receivedState) return null;

        // OAuth state expires after 10 minutes
        if (
            !payload.createdAt ||
            Date.now() - payload.createdAt > 10 * 60 * 1000
        ) {
            return null;
        }

        return payload;
    } catch {
        return null;
    }
}

function redirectToEmail(request, status, message = '') {
    const url = new URL('/email', request.url);

    url.searchParams.set('gmail', status);

    if (message) {
        url.searchParams.set('message', message);
    }

    const response = NextResponse.redirect(url);

    response.cookies.set('gmail_oauth_state', '', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 0,
    });

    return response;
}

export async function GET(request) {
    try {
        const { searchParams } = new URL(request.url);

        const code = searchParams.get('code');
        const state = searchParams.get('state');
        const googleError = searchParams.get('error');

        // Verify signed OAuth state and recover employee identity
        const signedState = request.cookies.get(
            'gmail_oauth_state'
        )?.value;

        const oauthUser = verifyState(signedState, state);

        if (!oauthUser) {
            return redirectToEmail(
                request,
                'error',
                'Invalid or expired Google authorization session. Please connect again.'
            );
        }

        if (googleError) {
            return redirectToEmail(
                request,
                'error',
                'Gmail connection was cancelled.'
            );
        }

        if (!code) {
            return redirectToEmail(
                request,
                'error',
                'Google authorization code is missing.'
            );
        }

        await connectDB();

        const oauth2Client = new google.auth.OAuth2(
            process.env.GOOGLE_CLIENT_ID,
            process.env.GOOGLE_CLIENT_SECRET,
            process.env.GOOGLE_EMAIL_REDIRECT_URI
        );

        // Exchange authorization code for tokens
        const { tokens } = await oauth2Client.getToken(code);

        oauth2Client.setCredentials(tokens);

        if (!tokens.access_token) {
            return redirectToEmail(
                request,
                'error',
                'Google did not provide an access token.'
            );
        }

        // Get Google account profile
        const oauth2 = google.oauth2({
            auth: oauth2Client,
            version: 'v2',
        });

        const { data: profile } = await oauth2.userinfo.get();

        if (!profile.email || profile.verified_email === false) {
            return redirectToEmail(
                request,
                'error',
                'Unable to verify your Google email address.'
            );
        }

        // Find this employee's existing Gmail account
        const existingAccount = await GoogleEmailAccount.findOne({
            userId: oauthUser.userId,
            companyId: oauthUser.companyId,
        }).select('+refreshToken');

        // Reuse refresh token if Google does not return a new one
        let refreshToken = tokens.refresh_token;

        if (!refreshToken && existingAccount?.refreshToken) {
            refreshToken = decryptEmailToken(
                existingAccount.refreshToken
            );
        }

        if (!refreshToken) {
            return redirectToEmail(
                request,
                'error',
                'Google did not provide a refresh token. Please reconnect and grant offline access.'
            );
        }

        await GoogleEmailAccount.findOneAndUpdate(
            {
                userId: oauthUser.userId,
                companyId: oauthUser.companyId,
            },
            {
                $set: {
                    userId: oauthUser.userId,
                    companyId: oauthUser.companyId,
                    email: profile.email.toLowerCase(),
                    accessToken: encryptEmailToken(
                        tokens.access_token
                    ),
                    refreshToken: encryptEmailToken(
                        refreshToken
                    ),
                    expiryDate: tokens.expiry_date
                        ? new Date(tokens.expiry_date)
                        : null,
                    scopes: tokens.scope
                        ? tokens.scope.split(' ')
                        : [],
                    isConnected: true,
                },
            },
            {
                upsert: true,
                new: true,
                runValidators: true,
                setDefaultsOnInsert: true,
            }
        );

        return redirectToEmail(request, 'connected');
    } catch (error) {
        console.error('GMAIL CALLBACK ERROR:', error.message);

        return redirectToEmail(
            request,
            'error',
            'Unable to connect Gmail. Please try again.'
        );
    }
}
