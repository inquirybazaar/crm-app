import { S3Client } from '@aws-sdk/client-s3';

export const r2 = new S3Client({
    region: 'auto',
    endpoint: process.env.CLOUD_FLARE_R2_ENDPOINT,
    credentials: {
        accessKeyId: process.env.CLOUD_FLARE_ACCESS_KEY_ID,
        secretAccessKey: process.env.CLOUD_FLARE_SECRET_ACCESS_KEY,
    },
    forcePathStyle: true,
});

export const R2_BUCKET = process.env.CLOUD_FLARE_R2_BUCKET;

export const R2_PUBLIC_URL = (
    process.env.CLOUD_FLARE_R2_PUBLIC_URL || ''
).replace(/\/$/, '');