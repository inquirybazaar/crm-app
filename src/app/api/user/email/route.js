
import { NextResponse } from 'next/server';
import { google } from 'googleapis';
import GoogleEmailAccount from '@/models/googleEmailAccount.model';
import { getCurrentUser } from '@/utils/auth';
import { decryptEmailToken, encryptEmailToken } from '@/utils/emailTokenCrypto';
import { connectDB } from '@/config/db';

const FOLDER_QUERIES = {
    inbox: 'in:inbox',
    starred: 'is:starred',
    sent: 'in:sent',
    drafts: 'in:drafts',
    archived: '-in:inbox -in:sent -in:drafts -in:trash',
    trash: 'in:trash',
};

export async function GET(request) {
    try {
        await connectDB();

        const user = await getCurrentUser(request);

        if (!user || !user.companyId) {
            return NextResponse.json(
                { success: false, message: 'Unauthorized' },
                { status: 401 }
            );
        }

        const { searchParams } = new URL(request.url);

        const folder = searchParams.get('folder') || 'inbox';
        const search = searchParams.get('search')?.trim() || '';
        const pageToken = searchParams.get('pageToken') || '';

        if (!FOLDER_QUERIES[folder]) {
            return NextResponse.json(
                { success: false, message: 'Invalid email folder' },
                { status: 400 }
            );
        }

        const account = await GoogleEmailAccount.findOne({
            userId: user._id,
            companyId: user.companyId,
            isConnected: true,
        }).select('+accessToken +refreshToken');

        if (!account) {
            return NextResponse.json(
                {
                    success: false,
                    connected: false,
                    message: 'Please connect your Gmail account first.',
                },
                { status: 404 }
            );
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

        // Automatically refresh expired access tokens
        await oauth2Client.getAccessToken();

        const updatedTokens = oauth2Client.credentials;

        if (updatedTokens.access_token) {
            account.accessToken = encryptEmailToken(
                updatedTokens.access_token
            );

            if (updatedTokens.expiry_date) {
                account.expiryDate = new Date(
                    updatedTokens.expiry_date
                );
            }

            await account.save();
        }

        const gmail = google.gmail({
            version: 'v1',
            auth: oauth2Client,
        });

        let query = FOLDER_QUERIES[folder];

        if (search) {
            query += ` ${search}`;
        }

        const listResponse = await gmail.users.messages.list({
            userId: 'me',
            q: query,
            maxResults: 25,
            pageToken: pageToken || undefined,
        });

        const messageRefs = listResponse.data.messages || [];

        const messages = await Promise.all(
            messageRefs.map(async (message) => {
                const response = await gmail.users.messages.get({
                    userId: 'me',
                    id: message.id,
                    format: 'metadata',
                    metadataHeaders: [
                        'From',
                        'To',
                        'Cc',
                        'Subject',
                        'Date',
                    ],
                });

                const data = response.data;
                const headers = data.payload?.headers || [];

                const getHeader = (name) =>
                    headers.find(
                        (header) =>
                            header.name?.toLowerCase() ===
                            name.toLowerCase()
                    )?.value || '';

                return {
                    id: data.id,
                    threadId: data.threadId,
                    from: getHeader('From'),
                    to: getHeader('To'),
                    cc: getHeader('Cc'),
                    subject: getHeader('Subject') || '(No subject)',
                    date: getHeader('Date'),
                    snippet: data.snippet || '',
                    isUnread: (data.labelIds || []).includes('UNREAD'),
                    isStarred: (data.labelIds || []).includes('STARRED'),
                    labels: data.labelIds || [],
                };
            })
        );

        return NextResponse.json({
            success: true,
            connected: true,
            email: account.email,
            messages,
            nextPageToken: listResponse.data.nextPageToken || null,
            resultSizeEstimate: listResponse.data.resultSizeEstimate || 0,
        });
    } catch (error) {
        console.error('GMAIL INBOX ERROR:', error.message);

        return NextResponse.json(
            {
                success: false,
                message: 'Unable to fetch Gmail messages.',
            },
            { status: 500 }
        );
    }
}
