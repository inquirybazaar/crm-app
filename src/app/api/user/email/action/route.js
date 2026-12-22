
import { NextResponse } from 'next/server';

import { getCurrentUser } from '@/utils/auth';
import { getGmailClient } from '@/utils/gmailClient';

const ALLOWED_ACTIONS = [
    'star',
    'unstar',
    'archive',
    'trash',
    'restore',
    'markRead',
    'markUnread',
];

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

        const { id, action } = await request.json();

        if (!id || !action) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'Email ID and action are required',
                },
                { status: 400 }
            );
        }

        if (!ALLOWED_ACTIONS.includes(action)) {
            return NextResponse.json(
                {
                    success: false,
                    message: 'Invalid email action',
                },
                { status: 400 }
            );
        }

        const { gmail } = await getGmailClient(user);

        let response;

        switch (action) {
            case 'star':
                response = await gmail.users.messages.modify({
                    userId: 'me',
                    id,
                    requestBody: {
                        addLabelIds: ['STARRED'],
                    },
                });
                break;

            case 'unstar':
                response = await gmail.users.messages.modify({
                    userId: 'me',
                    id,
                    requestBody: {
                        removeLabelIds: ['STARRED'],
                    },
                });
                break;

            case 'archive':
                response = await gmail.users.messages.modify({
                    userId: 'me',
                    id,
                    requestBody: {
                        removeLabelIds: ['INBOX'],
                    },
                });
                break;

            case 'trash':
                response = await gmail.users.messages.trash({
                    userId: 'me',
                    id,
                });
                break;

            case 'restore':
                response = await gmail.users.messages.untrash({
                    userId: 'me',
                    id,
                });
                break;

            case 'markRead':
                response = await gmail.users.messages.modify({
                    userId: 'me',
                    id,
                    requestBody: {
                        removeLabelIds: ['UNREAD'],
                    },
                });
                break;

            case 'markUnread':
                response = await gmail.users.messages.modify({
                    userId: 'me',
                    id,
                    requestBody: {
                        addLabelIds: ['UNREAD'],
                    },
                });
                break;

            default:
                break;
        }

        return NextResponse.json({
            success: true,
            message: 'Email updated successfully',
            data: response?.data || null,
        });
    } catch (error) {
        console.error('EMAIL ACTION ERROR:', error);

        const status = error.code === 404 ? 404 : 500;

        return NextResponse.json(
            {
                success: false,
                message:
                    status === 404
                        ? 'Email not found'
                        : 'Failed to update email',
            },
            { status }
        );
    }
}
