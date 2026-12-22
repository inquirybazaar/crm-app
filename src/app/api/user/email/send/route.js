
import { NextResponse } from 'next/server';

import { getCurrentUser } from '@/utils/auth';
import { getGmailClient } from '@/utils/gmailClient';

const MAX_ATTACHMENT_SIZE = 20 * 1024 * 1024;
const MAX_TOTAL_SIZE = 25 * 1024 * 1024;

function cleanHeader(value = '') {
    return String(value).replace(/[\r\n]/g, '').trim();
}

function parseRecipients(value) {
    if (!value) return [];

    return String(value)
        .split(/[;,]/)
        .map((email) => email.trim())
        .filter(Boolean);
}

function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function encodeSubject(subject) {
    if (/^[\x00-\x7F]*$/.test(subject)) {
        return subject;
    }

    return `=?UTF-8?B?${Buffer.from(subject, 'utf8').toString('base64')}?=`;
}

function wrapBase64(value) {
    return value.match(/.{1,76}/g)?.join('\r\n') || '';
}

function createRawMessage({
    to,
    cc,
    bcc,
    subject,
    message,
    attachments,
}) {
    const boundary = `----CRM_${Date.now()}_${Math.random()
        .toString(16)
        .slice(2)}`;

    const lines = [
        `To: ${to.join(', ')}`,
    ];

    if (cc.length) {
        lines.push(`Cc: ${cc.join(', ')}`);
    }

    if (bcc.length) {
        lines.push(`Bcc: ${bcc.join(', ')}`);
    }

    lines.push(
        `Subject: ${encodeSubject(subject)}`,
        'MIME-Version: 1.0',
        `Content-Type: multipart/mixed; boundary="${boundary}"`,
        '',
        `--${boundary}`,
        'Content-Type: text/plain; charset="UTF-8"',
        'Content-Transfer-Encoding: base64',
        '',
        wrapBase64(Buffer.from(message, 'utf8').toString('base64'))
    );

    for (const attachment of attachments) {
        const encodedFilename = encodeURIComponent(
            attachment.name
        );

        lines.push(
            `--${boundary}`,
            `Content-Type: ${attachment.type}; name*=UTF-8''${encodedFilename}`,
            'Content-Transfer-Encoding: base64',
            `Content-Disposition: attachment; filename*=UTF-8''${encodedFilename}`,
            '',
            wrapBase64(attachment.buffer.toString('base64'))
        );
    }

    lines.push(`--${boundary}--`);

    const raw = lines.join('\r\n');

    return Buffer.from(raw, 'utf8')
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
}

export async function POST(request) {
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

        let toValue = '';
        let ccValue = '';
        let bccValue = '';
        let subjectValue = '';
        let messageValue = '';
        let uploadedFiles = [];

        const contentType = request.headers.get('content-type') || '';

        if (contentType.includes('multipart/form-data')) {
            const formData = await request.formData();

            toValue = formData.get('to') || '';
            ccValue = formData.get('cc') || '';
            bccValue = formData.get('bcc') || '';
            subjectValue = formData.get('subject') || '';
            messageValue = formData.get('message') || '';

            uploadedFiles = formData.getAll('attachments');
        } else {
            const body = await request.json();

            toValue = body.to || '';
            ccValue = body.cc || '';
            bccValue = body.bcc || '';
            subjectValue = body.subject || '';
            messageValue = body.message || '';
        }

        const to = parseRecipients(toValue);
        const cc = parseRecipients(ccValue);
        const bcc = parseRecipients(bccValue);

        const subject = cleanHeader(subjectValue);
        const message = String(messageValue).trim();

        if (!to.length) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'At least one recipient is required',
                },
                { status: 400 }
            );
        }

        const allRecipients = [...to, ...cc, ...bcc];

        if (allRecipients.some((email) => !isValidEmail(email))) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'One or more email addresses are invalid',
                },
                { status: 400 }
            );
        }

        if (!subject) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'Subject is required',
                },
                { status: 400 }
            );
        }

        if (!message && !uploadedFiles.length) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'Message or attachment is required',
                },
                { status: 400 }
            );
        }

        const attachments = [];
        let totalSize = 0;

        for (const file of uploadedFiles) {
            if (!file || typeof file.arrayBuffer !== 'function') {
                continue;
            }

            if (!file.size) continue;

            if (file.size > MAX_ATTACHMENT_SIZE) {
                return NextResponse.json(
                    {
                        success: false,
                        message: `Attachment "${file.name}" exceeds the 20 MB limit`,
                    },
                    { status: 400 }
                );
            }

            totalSize += file.size;

            if (totalSize > MAX_TOTAL_SIZE) {
                return NextResponse.json(
                    {
                        success: false,
                        message: 'Total attachment size cannot exceed 25 MB',
                    },
                    { status: 400 }
                );
            }

            attachments.push({
                name: cleanHeader(file.name) || 'attachment',
                type: file.type || 'application/octet-stream',
                buffer: Buffer.from(await file.arrayBuffer()),
            });
        }

        const { gmail } = await getGmailClient(user);

        const raw = createRawMessage({
            to,
            cc,
            bcc,
            subject,
            message,
            attachments,
        });

        const response = await gmail.users.messages.send({
            userId: 'me',
            requestBody: {
                raw,
            },
        });

        return NextResponse.json({
            success: true,
            message: 'Email sent successfully',
            data: {
                id: response.data.id,
                threadId: response.data.threadId,
            },
        });
    } catch (error) {
        console.error('SEND EMAIL ERROR:', error);

        return NextResponse.json(
            {
                success: false,
                message: 'Failed to send email. Please try again.',
            },
            { status: 500 }
        );
    }
}
