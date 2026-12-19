import 'server-only';

import { randomUUID } from 'crypto';
import { PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import {
    r2,
    R2_BUCKET,
    R2_PUBLIC_URL,
} from '@/config/cloudflare';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
};

export const uploadProductImage = async ({ file, companyId }) => {
    if (!file || !companyId) {
        throw new Error('Image and company are required');
    }

    if (!ALLOWED_TYPES[file.type]) {
        throw new Error('Only JPG, PNG and WEBP images are allowed');
    }

    if (file.size > MAX_FILE_SIZE) {
        throw new Error('Image size cannot exceed 5MB');
    }

    const extension = ALLOWED_TYPES[file.type];

    const fileName = `${randomUUID()}.${extension}`;

    const key = `products/${companyId}/${fileName}`;

    const buffer = Buffer.from(await file.arrayBuffer());

    const command = new PutObjectCommand({
        Bucket: R2_BUCKET,
        Key: key,
        Body: buffer,
        ContentType: file.type,
        CacheControl: 'public, max-age=31536000',
    });

    await r2.send(command);

    return {
        key,
        url: `${R2_PUBLIC_URL}/${key}`,
    };
};

export const deleteProductImage = async (key, companyId) => {
    try {
        if (!key || !companyId) return false;

        const allowedPrefix = `products/${companyId}/`;

        if (!key.startsWith(allowedPrefix)) {
            throw new Error('Invalid product image key');
        }

        await r2.send(
            new DeleteObjectCommand({
                Bucket: R2_BUCKET,
                Key: key,
            })
        );

        return true;

    } catch (error) {
        console.error('Product Image Delete Error:', error.message);
        return false;
    }
};