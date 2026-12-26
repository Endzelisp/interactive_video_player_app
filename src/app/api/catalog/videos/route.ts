import { NextResponse } from 'next/server';
import {
  getYandexStorageConfig,
  isAllowedYandexObjectUrl,
  isSafeObjectKey,
} from '@/lib/storage/yandex';
import {
  getSupabaseServerClient,
  supabaseNotConfiguredResponse,
} from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface CreateVideoBody {
  title?: unknown;
  storage_provider?: unknown;
  bucket_name?: unknown;
  object_key?: unknown;
  thumbnail_key?: unknown;
  video_url?: unknown;
  duration_seconds?: unknown;
  thumbnail_url?: unknown;
  language?: unknown;
  level?: unknown;
}

export async function POST(request: Request) {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(supabaseNotConfiguredResponse(), { status: 503 });
  }

  let body: CreateVideoBody;
  try {
    body = (await request.json()) as CreateVideoBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const storageConfig = getYandexStorageConfig();
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const bucketName =
    typeof body.bucket_name === 'string' && body.bucket_name.trim()
      ? body.bucket_name.trim()
      : storageConfig?.bucket || '';
  const objectKey =
    typeof body.object_key === 'string' ? body.object_key.trim() : '';
  const thumbnailKey =
    typeof body.thumbnail_key === 'string' && body.thumbnail_key.trim()
      ? body.thumbnail_key.trim()
      : null;
  const videoUrl =
    typeof body.video_url === 'string' ? body.video_url.trim() : '';
  const durationSeconds = Number(body.duration_seconds);
  const thumbnailUrl =
    typeof body.thumbnail_url === 'string' && body.thumbnail_url.trim()
      ? body.thumbnail_url.trim()
      : null;
  const language =
    typeof body.language === 'string' && body.language.trim()
      ? body.language.trim()
      : 'English';
  const level =
    typeof body.level === 'string' && body.level.trim()
      ? body.level.trim()
      : null;

  if (!title) {
    return NextResponse.json(
      { error: 'Video title is required.' },
      { status: 400 },
    );
  }
  if (!bucketName || !objectKey || !isSafeObjectKey(objectKey)) {
    return NextResponse.json(
      { error: 'Valid Yandex Cloud object metadata is required.' },
      { status: 400 },
    );
  }
  if (thumbnailKey && !isSafeObjectKey(thumbnailKey)) {
    return NextResponse.json(
      { error: 'Invalid thumbnail object key.' },
      { status: 400 },
    );
  }

  const expectedBucket = storageConfig?.bucket || bucketName;
  if (!isAllowedYandexObjectUrl(videoUrl, expectedBucket)) {
    return NextResponse.json(
      {
        error:
          'Only HTTPS URLs from your configured Yandex Cloud Object Storage bucket can be saved.',
      },
      { status: 400 },
    );
  }
  if (thumbnailUrl && !isAllowedYandexObjectUrl(thumbnailUrl, expectedBucket)) {
    return NextResponse.json(
      { error: 'Thumbnail URL must belong to your Yandex Cloud bucket.' },
      { status: 400 },
    );
  }
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return NextResponse.json(
      { error: 'Video duration must be greater than zero.' },
      { status: 400 },
    );
  }

  const { data, error } = await supabase
    .from('videos')
    .insert({
      title,
      storage_provider: 'yandex',
      bucket_name: expectedBucket,
      object_key: objectKey,
      thumbnail_key: thumbnailKey,
      video_url: videoUrl,
      duration_seconds: Math.round(durationSeconds * 100) / 100,
      thumbnail_url: thumbnailUrl,
      language,
      level,
    })
    .select(
      'id, title, storage_provider, bucket_name, object_key, thumbnail_key, video_url, duration_seconds, thumbnail_url, language, level, created_at',
    )
    .single();

  if (error || !data) {
    const status = error?.code === '23505' ? 409 : 500;
    return NextResponse.json(
      {
        error:
          error?.code === '23505'
            ? 'This video already exists in the catalog.'
            : error?.message || 'Could not save video to Supabase.',
      },
      { status },
    );
  }

  return NextResponse.json(
    {
      video: {
        ...data,
        duration_seconds: Number(data.duration_seconds),
      },
    },
    { status: 201 },
  );
}
