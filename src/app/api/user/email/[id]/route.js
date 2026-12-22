
import { NextResponse } from 'next/server';

import { getCurrentUser } from '@/utils/auth';
import { getGmailClient } from '@/utils/gmailClient';

function decodeBase64Url(data) {
    if (!data) return '';

    return Buffer.from(data, 'base64url').toString('utf8');
}

function getHeaders(headers = []) {
    const result = {};

    headers.forEach((header) => {
        result[header.name.toLowerCase()] = header.value;
    });

    return result;
}

function extractMessageContent(payload) {
    let textBody = '';
    let htmlBody = '';
    const attachments = [];

    function walk(part) {
        if (!part) return;

        const mimeType = part.mimeType || '';
        const filename = part.filename || '';
        const attachmentId = part.body?.attachmentId;

        // Collect attachment information only.
        if (filename || attachmentId) {
            attachments.push({
                attachmentId: attachmentId || null,
                filename: filename || 'attachment',
                mimeType: mimeType || 'application/octet-stream',
                size: part.body?.size || 0,
            });
        } else if (part.body?.data) {
            const content = decodeBase64Url(part.body.data);

            if (mimeType === 'text/plain' && !textBody) {
                textBody = content;
            }

            if (mimeType === 'text/html' && !htmlBody) {
                htmlBody = content;
            }
        }

        if (part.parts?.length) {
            part.parts.forEach(walk);
        }
    }

    walk(payload);

    return {
        textBody,
        htmlBody,
        attachments,
    };
}

export async function GET(request, { params }) {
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

        const { id } = await params;

        if (!id) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'Email ID is required',
                },
                { status: 400 }
            );
        }

        const { gmail } = await getGmailClient(user);

        const response = await gmail.users.messages.get({
            userId: 'me',
            id,
            format: 'full',
        });

        const email = response.data;
        const payload = email.payload;
        const headers = getHeaders(payload?.headers);

        const content = extractMessageContent(payload);

        // Mark email as read when opened.
        let isUnread = email.labelIds?.includes('UNREAD') || false;

        if (isUnread) {
            await gmail.users.messages.modify({
                userId: 'me',
                id,
                requestBody: {
                    removeLabelIds: ['UNREAD'],
                },
            });

            isUnread = false;
        }

        return NextResponse.json({
            success: true,
            message: {
                id: email.id,
                threadId: email.threadId,

                from: headers.from || '',
                to: headers.to || '',
                cc: headers.cc || '',
                bcc: headers.bcc || '',
                replyTo: headers['reply-to'] || '',

                subject: headers.subject || '(No Subject)',
                date: headers.date || (
                    email.internalDate
                        ? new Date(Number(email.internalDate)).toISOString()
                        : null
                ),

                snippet: email.snippet || '',

                textBody: content.textBody,
                htmlBody: content.htmlBody,

                attachments: content.attachments,

                isUnread,
                isStarred: email.labelIds?.includes('STARRED') || false,

                labels: email.labelIds || [],
            },
        });
    } catch (error) {
        console.error('GET EMAIL DETAIL ERROR:', error);

        const status = error.code === 404 ? 404 : 500;

        return NextResponse.json(
            {
                success: false,
                message:
                    status === 404
                        ? 'Email not found'
                        : 'Failed to fetch email',
            },
            { status }
        );
    }
}
