import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { NextResponse } from 'next/server';

export const DEFAULT_YANDEX_ENDPOINT = 'https://storage.yandexcloud.net';
export const DEFAULT_YANDEX_REGION = 'ru-central1';

export interface YandexStorageConfig {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}

export function getYandexStorageConfig(): YandexStorageConfig | null {
  const endpoint = (
    process.env.YC_STORAGE_ENDPOINT?.trim() || DEFAULT_YANDEX_ENDPOINT
  ).replace(/\/+$/, '');
  const region = process.env.YC_STORAGE_REGION?.trim() || DEFAULT_YANDEX_REGION;
  const bucket = process.env.YC_STORAGE_BUCKET?.trim() || '';
  const accessKeyId = process.env.YC_ACCESS_KEY_ID?.trim() || '';
  const secretAccessKey = process.env.YC_SECRET_ACCESS_KEY?.trim() || '';

  if (!bucket || !accessKeyId || !secretAccessKey) {
    return null;
  }

  return { endpoint, region, bucket, accessKeyId, secretAccessKey };
}

export function getMissingYandexEnvVars(): string[] {
  const missing: string[] = [];
  if (!process.env.YC_STORAGE_BUCKET?.trim()) missing.push('YC_STORAGE_BUCKET');
  if (!process.env.YC_ACCESS_KEY_ID?.trim()) missing.push('YC_ACCESS_KEY_ID');
  if (!process.env.YC_SECRET_ACCESS_KEY?.trim()) missing.push('YC_SECRET_ACCESS_KEY');
  return missing;
}

export function yandexNotConfiguredResponse() {
  const missing = getMissingYandexEnvVars();
  return NextResponse.json(
    {
      error: `Yandex Cloud Object Storage is not configured yet. Missing server environment variables: ${missing.join(', ')}.`,
      missing,
    },
    { status: 503 },
  );
}

export function createYandexS3Client(config: YandexStorageConfig): S3Client {
  return new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: true,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
}

export function buildYandexPublicUrl(
  config: Pick<YandexStorageConfig, 'endpoint' | 'bucket'>,
  objectKey: string,
): string {
  const cleanKey = objectKey.replace(/^\/+/, '');
  const encodedKey = cleanKey
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `${config.endpoint.replace(/\/+$/, '')}/${encodeURIComponent(config.bucket)}/${encodedKey}`;
}

export function isAllowedYandexObjectUrl(
  rawUrl: string,
  expectedBucket?: string | null,
): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') return false;
  const host = parsed.hostname.toLowerCase();

  const bucketNormalized = expectedBucket?.trim().toLowerCase() || '';

  // Path-style: https://storage.yandexcloud.net/<bucket>/<key>
  if (host === 'storage.yandexcloud.net') {
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length < 2) return false;
    if (bucketNormalized && segments[0].toLowerCase() !== bucketNormalized) {
      return false;
    }
    return true;
  }

  // Virtual-hosted style: https://<bucket>.storage.yandexcloud.net/<key>
  if (host.endsWith('.storage.yandexcloud.net')) {
    const hostBucket = host.slice(0, -'.storage.yandexcloud.net'.length);
    if (!hostBucket || parsed.pathname.split('/').filter(Boolean).length < 1) {
      return false;
    }
    if (bucketNormalized && hostBucket !== bucketNormalized) {
      return false;
    }
    return true;
  }

  return false;
}

export function isSafeObjectKey(key: string): boolean {
  const trimmed = key.trim();
  if (!trimmed || trimmed.startsWith('/') || trimmed.includes('..') || trimmed.includes('\\')) {
    return false;
  }
  return /^(videos|thumbnails)\/[a-z0-9/_-]+\.[a-z0-9]+$/i.test(trimmed);
}

export async function createPresignedPutUrl(
  config: YandexStorageConfig,
  objectKey: string,
  contentType: string,
  expiresInSeconds = 600,
): Promise<string> {
  const client = createYandexS3Client(config);
  const command = new PutObjectCommand({
    Bucket: config.bucket,
    Key: objectKey,
    ContentType: contentType,
  });
  return getSignedUrl(client, command, { expiresIn: expiresInSeconds });
}

export async function deleteYandexObjects(
  config: YandexStorageConfig,
  objectKeys: Array<string | null | undefined>,
): Promise<void> {
  const validKeys = Array.from(
    new Set(
      objectKeys
        .map((k) => (typeof k === 'string' ? k.trim() : ''))
        .filter((k) => k.length > 0 && isSafeObjectKey(k)),
    ),
  );
  if (validKeys.length === 0) return;

  const client = createYandexS3Client(config);
  for (const key of validKeys) {
    try {
      await client.send(
        new DeleteObjectCommand({
          Bucket: config.bucket,
          Key: key,
        }),
      );
    } catch (err) {
      const status =
        typeof err === 'object' && err !== null && '$metadata' in err
          ? (err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode
          : undefined;
      const code =
        typeof err === 'object' && err !== null && 'name' in err
          ? String((err as { name?: unknown }).name)
          : '';
      // Ignore already-missing objects so database cleanup can proceed cleanly.
      if (status === 404 || code === 'NoSuchKey' || code === 'NotFound') {
        continue;
      }
      throw err;
    }
  }
}
