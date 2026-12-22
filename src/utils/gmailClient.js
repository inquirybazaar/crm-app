
import { google } from 'googleapis';
import GoogleEmailAccount from '@/models/googleEmailAccount.model.js';
import { decryptEmailToken, encryptEmailToken, } from '@/utils/emailTokenCrypto';
import { connectDB } from '@/config/db';

export async function getGmailClient(user) {
    if (!user?._id || !user?.companyId) {
        throw new Error('Unauthorized');
    }

    await connectDB();

    const account = await GoogleEmailAccount.findOne({
        userId: user._id,
        companyId: user.companyId,
        isConnected: true,
    }).select('+accessToken +refreshToken');

    if (!account) {
        throw new Error('Gmail account is not connected');
    }

    const oauth2Client = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        process.env.GOOGLE_EMAIL_REDIRECT_URI
    );

    oauth2Client.setCredentials({
        access_token: decryptEmailToken(account.accessToken),
        refresh_token: decryptEmailToken(account.refreshToken),
        expiry_date: account.expiryDate
            ? account.expiryDate.getTime()
            : undefined,
    });

    // Refresh access token when necessary.
    await oauth2Client.getAccessToken();

    const tokens = oauth2Client.credentials;

    if (tokens.access_token) {
        account.accessToken = encryptEmailToken(
            tokens.access_token
        );
    }

    if (tokens.refresh_token) {
        account.refreshToken = encryptEmailToken(
            tokens.refresh_token
        );
    }

    if (tokens.expiry_date) {
        account.expiryDate = new Date(tokens.expiry_date);
    }

    await account.save();

    const gmail = google.gmail({
        version: 'v1',
        auth: oauth2Client,
    });

    return {
        gmail,
        account,
    };
}
