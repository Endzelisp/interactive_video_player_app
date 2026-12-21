import crypto from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_FILE_SIZE_BYTES = 250 * 1024 * 1024; // 250 MB

const ALLOWED_EXTENSIONS = new Set(['.mp4', '.webm', '.mov', '.m4v', '.ogg', '.ogv']);

const MIME_TO_EXT: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'video/x-m4v': '.m4v',
  'video/ogg': '.ogg',
};

function sanitizeSlug(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function getUploadDir(): string {
  return path.join(process.cwd(), '.uploads');
}

function resolveExtension(file: File): string | null {
  const nameExt = path.extname(file.name).toLowerCase();
  if (ALLOWED_EXTENSIONS.has(nameExt)) return nameExt;
  const mimeExt = MIME_TO_EXT[file.type.toLowerCase()];
  if (mimeExt) return mimeExt;
  return null;
}

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: 'Invalid upload request. Expected multipart form data.' },
      { status: 400 },
    );
  }

  const fileEntry = formData.get('file');
  const titleEntry = formData.get('title');

  if (!(fileEntry instanceof File) || fileEntry.size === 0) {
    return NextResponse.json(
      { error: 'Please select a non-empty video file to upload.' },
      { status: 400 },
    );
  }

  if (fileEntry.size > MAX_FILE_SIZE_BYTES) {
    return NextResponse.json(
      { error: 'Video file exceeds the 250 MB upload limit.' },
      { status: 413 },
    );
  }

  const ext = resolveExtension(fileEntry);
  if (!ext) {
    return NextResponse.json(
      { error: 'Unsupported format. Please upload an MP4, WebM, or MOV video.' },
      { status: 415 },
    );
  }

  const rawTitle =
    typeof titleEntry === 'string' && titleEntry.trim()
      ? titleEntry.trim()
      : path.basename(fileEntry.name, path.extname(fileEntry.name));
  const safeSlug = sanitizeSlug(rawTitle) || 'lesson-video';
  const uniqueSuffix = crypto.randomUUID().slice(0, 8);
  const videoId = `vid-${uniqueSuffix}`;
  const catalogPath = `/videos/english/${safeSlug}-${uniqueSuffix}${ext}`;

  // If ImageKit server credentials are configured, upload straight to ImageKit.
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  const urlEndpoint = process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT;

  if (privateKey && urlEndpoint) {
    try {
      const ikForm = new FormData();
      ikForm.append('file', fileEntry, `${safeSlug}-${uniqueSuffix}${ext}`);
      ikForm.append('fileName', `${safeSlug}-${uniqueSuffix}${ext}`);
      ikForm.append('folder', '/videos/english');
      ikForm.append('useUniqueFileName', 'true');

      const authHeader = `Basic ${Buffer.from(`${privateKey}:`).toString('base64')}`;
      const ikRes = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
        method: 'POST',
        headers: { Authorization: authHeader },
        body: ikForm,
      });

      const ikData = (await ikRes.json()) as {
        fileId?: string;
        filePath?: string;
        url?: string;
        message?: string;
      };

      if (!ikRes.ok || !ikData.url || !ikData.fileId) {
        return NextResponse.json(
          { error: ikData.message || 'ImageKit rejected the video upload.' },
          { status: 502 },
        );
      }

      return NextResponse.json({
        id: videoId,
        storage: 'imagekit',
        imagekit_file_id: ikData.fileId,
        imagekit_path: ikData.filePath || catalogPath,
        video_url: ikData.url,
        size: fileEntry.size,
      });
    } catch {
      return NextResponse.json(
        { error: 'Could not reach ImageKit to upload the video.' },
        { status: 502 },
      );
    }
  }

  // Otherwise persist the uploaded video on the local server with HTTP Range streaming.
  const uploadDir = getUploadDir();
  const storedFilename = `${safeSlug}-${uniqueSuffix}${ext}`;
  const targetPath = path.join(uploadDir, storedFilename);

  try {
    await mkdir(uploadDir, { recursive: true });
    const nodeReadable = Readable.fromWeb(
      fileEntry.stream() as unknown as NodeReadableStream,
    );
    await pipeline(nodeReadable, createWriteStream(targetPath));

    return NextResponse.json({
      id: videoId,
      storage: 'local',
      imagekit_file_id: `local_${uniqueSuffix}`,
      imagekit_path: catalogPath,
      video_url: `/api/videos/${storedFilename}`,
      size: fileEntry.size,
    });
  } catch {
    await unlink(targetPath).catch(() => {});
    return NextResponse.json(
      { error: 'Failed to save the video file on the server.' },
      { status: 500 },
    );
  }
}
