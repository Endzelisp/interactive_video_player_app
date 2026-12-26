import crypto from 'node:crypto';
import path from 'node:path';
import { NextResponse } from 'next/server';
import {
  buildYandexPublicUrl,
  createPresignedPutUrl,
  getYandexStorageConfig,
  yandexNotConfiguredResponse,
} from '@/lib/storage/yandex';
import { slugify } from '@/utils/media';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_VIDEO_BYTES = 250 * 1024 * 1024; // 250 MB
const MAX_THUMBNAIL_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.mov', '.m4v', '.ogg', '.ogv']);

const EXT_TO_MIME: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.ogg': 'video/ogg',
  '.ogv': 'video/ogg',
};

const MIME_TO_EXT: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/x-m4v': '.m4v',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'video/ogg': '.ogg',
};

interface PresignRequestBody {
  title?: unknown;
  fileName?: unknown;
  contentType?: unknown;
  fileSize?: unknown;
  includeThumbnail?: unknown;
  thumbnailSize?: unknown;
}

function resolveVideoFormat(
  fileName: string,
  contentType: string,
): { ext: string; mime: string } | null {
  const normalizedType = contentType.trim().toLowerCase();
  const extFromName = path.extname(fileName.trim()).toLowerCase();

  if (ALLOWED_VIDEO_EXTENSIONS.has(extFromName)) {
    const mime =
      normalizedType.startsWith('video/') && MIME_TO_EXT[normalizedType]
        ? normalizedType
        : EXT_TO_MIME[extFromName] || 'video/mp4';
    return { ext: extFromName, mime };
  }

  const extFromMime = MIME_TO_EXT[normalizedType];
  if (extFromMime) {
    return { ext: extFromMime, mime: normalizedType };
  }

  return null;
}

export async function POST(request: Request) {
  const config = getYandexStorageConfig();
  if (!config) {
    return yandexNotConfiguredResponse();
  }

  let body: PresignRequestBody;
  try {
    body = (await request.json()) as PresignRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const fileName = typeof body.fileName === 'string' ? body.fileName.trim() : '';
  const contentType =
    typeof body.contentType === 'string' ? body.contentType.trim() : '';
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const fileSize = Number(body.fileSize);
  const includeThumbnail = Boolean(body.includeThumbnail);
  const thumbnailSize = Number(body.thumbnailSize);

  if (!fileName) {
    return NextResponse.json(
      { error: 'Video file name is required.' },
      { status: 400 },
    );
  }

  if (!Number.isFinite(fileSize) || fileSize <= 0) {
    return NextResponse.json(
      { error: 'Video file size must be greater than zero.' },
      { status: 400 },
    );
  }

  if (fileSize > MAX_VIDEO_BYTES) {
    return NextResponse.json(
      { error: 'Video file exceeds the 250 MB upload limit.' },
      { status: 413 },
    );
  }

  const format = resolveVideoFormat(fileName, contentType);
  if (!format) {
    return NextResponse.json(
      { error: 'Unsupported format. Please upload an MP4, WebM, MOV, M4V, or OGG video.' },
      { status: 415 },
    );
  }

  if (
    includeThumbnail &&
    (!Number.isFinite(thumbnailSize) ||
      thumbnailSize <= 0 ||
      thumbnailSize > MAX_THUMBNAIL_BYTES)
  ) {
    return NextResponse.json(
      { error: 'Generated thumbnail exceeds the 5 MB limit.' },
      { status: 400 },
    );
  }

  const baseName = title || path.basename(fileName, path.extname(fileName));
  const safeSlug = (slugify(baseName) || 'lesson-video').slice(0, 60);
  const uniqueId = crypto.randomUUID().slice(0, 12);

  const videoKey = `videos/english/${safeSlug}-${uniqueId}${format.ext}`;
  const videoUploadUrl = await createPresignedPutUrl(config, videoKey, format.mime, 600);
  const videoPublicUrl = buildYandexPublicUrl(config, videoKey);

  let thumbnail: {
    object_key: string;
    upload_url: string;
    public_url: string;
    content_type: string;
  } | null = null;

  if (includeThumbnail) {
    const thumbKey = `thumbnails/english/${safeSlug}-${uniqueId}.jpg`;
    const thumbUploadUrl = await createPresignedPutUrl(
      config,
      thumbKey,
      'image/jpeg',
      600,
    );
    thumbnail = {
      object_key: thumbKey,
      upload_url: thumbUploadUrl,
      public_url: buildYandexPublicUrl(config, thumbKey),
      content_type: 'image/jpeg',
    };
  }

  return NextResponse.json({
    storage_provider: 'yandex',
    bucket_name: config.bucket,
    video: {
      object_key: videoKey,
      upload_url: videoUploadUrl,
      public_url: videoPublicUrl,
      content_type: format.mime,
    },
    thumbnail,
  });
}
