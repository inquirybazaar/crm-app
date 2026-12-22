
import { NextResponse } from 'next/server';
import { google } from 'googleapis';
import crypto from 'crypto';

import GoogleEmailAccount from '@/models/googleEmailAccount.model';
import {
    encryptEmailToken,
    decryptEmailToken,
} from '@/utils/emailTokenCrypto';
import { connectDB } from '@/config/db';

function verifyState(signedState) {
    try {
        if (!signedState) return null;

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

        if (
            !payload.userId ||
            !payload.companyId ||
            !payload.nonce ||
            !payload.createdAt ||
            !payload.returnOrigin
        ) {
            return null;
        }

        if (
            Date.now() - payload.createdAt > 10 * 60 * 1000 ||
            Date.now() < payload.createdAt
        ) {
            return null;
        }

        // Validate the original CRM domain.
        const origin = new URL(payload.returnOrigin);

        const isLocalhost = [
            'localhost',
            '127.0.0.1',
        ].includes(origin.hostname);

        if (
            !isLocalhost &&
            !origin.hostname.startsWith('crm.')
        ) {
            return null;
        }

        if (
            process.env.NODE_ENV === 'production' &&
            origin.protocol !== 'https:'
        ) {
            return null;
        }

        if (
            origin.pathname !== '/' ||
            origin.search ||
            origin.hash ||
            origin.username ||
            origin.password
        ) {
            return null;
        }

        return payload;

    } catch {
        return null;
    }
}

function redirectToEmail(origin, status, message = '') {
    const safeOrigin = origin || 'https://crm.inquirybazaar.com';

    const url = new URL('/email', safeOrigin);

    url.searchParams.set('gmail', status);

    if (message) {
        url.searchParams.set('message', message);
    }

    return NextResponse.redirect(url);
}

export async function GET(request) {
    let returnOrigin = 'https://crm.inquirybazaar.com';

    try {
        const { searchParams } = new URL(request.url);

        const code = searchParams.get('code');
        const state = searchParams.get('state');
        const googleError = searchParams.get('error');

        // Verify signed state received directly from Google.
        const oauthUser = verifyState(state);

        if (!oauthUser) {
            return redirectToEmail(
                returnOrigin,
                'error',
                'Invalid or expired Google authorization session. Please connect again.'
            );
        }

        // Recover original client domain.
        returnOrigin = oauthUser.returnOrigin;

        if (googleError) {
            return redirectToEmail(
                returnOrigin,
                'error',
                'Gmail connection was cancelled.'
            );
        }

        if (!code) {
            return redirectToEmail(
                returnOrigin,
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

        // Exchange Google authorization code.
        const { tokens } = await oauth2Client.getToken(code);

        oauth2Client.setCredentials(tokens);

        if (!tokens.access_token) {
            throw new Error('Google did not provide an access token.');
        }

        // Get Google account profile.
        const oauth2 = google.oauth2({
            auth: oauth2Client,
            version: 'v2',
        });

        const { data: profile } = await oauth2.userinfo.get();

        if (!profile.email || profile.verified_email === false) {
            throw new Error('Unable to verify your Google email address.');
        }

        // Find existing Gmail account for this employee.
        const existingAccount = await GoogleEmailAccount.findOne({
            userId: oauthUser.userId,
            companyId: oauthUser.companyId,
        }).select('+refreshToken');

        let refreshToken = tokens.refresh_token;

        // Reuse existing refresh token when Google does not return a new one.
        if (!refreshToken && existingAccount?.refreshToken) {
            refreshToken = decryptEmailToken(
                existingAccount.refreshToken
            );
        }

        if (!refreshToken) {
            throw new Error(
                'Google did not provide a refresh token. Please reconnect Gmail.'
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

        return redirectToEmail(returnOrigin, 'connected');

    } catch (error) {
        console.error(
            'GMAIL CALLBACK ERROR:',
            error.message
        );

        return redirectToEmail(
            returnOrigin,
            'error',
            error.message || 'Unable to connect Gmail. Please try again.'
        );
    }
}
