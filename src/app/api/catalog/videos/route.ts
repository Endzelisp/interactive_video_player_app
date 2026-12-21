import { NextResponse } from 'next/server';
import {
  getSupabaseServerClient,
  supabaseNotConfiguredResponse,
} from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface CreateVideoBody {
  title?: unknown;
  imagekit_file_id?: unknown;
  imagekit_path?: unknown;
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

  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const imagekitFileId =
    typeof body.imagekit_file_id === 'string' ? body.imagekit_file_id.trim() : '';
  const imagekitPath =
    typeof body.imagekit_path === 'string' ? body.imagekit_path.trim() : '';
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
  if (!imagekitFileId || !imagekitPath) {
    return NextResponse.json(
      { error: 'ImageKit file metadata is required.' },
      { status: 400 },
    );
  }
  if (!videoUrl.startsWith('https://ik.imagekit.io/')) {
    return NextResponse.json(
      {
        error:
          'Only ImageKit HTTPS URLs (https://ik.imagekit.io/...) can be saved to Supabase.',
      },
      { status: 400 },
    );
  }
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return NextResponse.json(
      { error: 'Video duration must be greater than zero.' },
      { status: 400 },
    );
  }
  if (thumbnailUrl) {
    try {
      const parsed = new URL(thumbnailUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return NextResponse.json(
          { error: 'Thumbnail URL must use HTTP or HTTPS.' },
          { status: 400 },
        );
      }
    } catch {
      return NextResponse.json(
        { error: 'Invalid thumbnail URL.' },
        { status: 400 },
      );
    }
  }

  const { data, error } = await supabase
    .from('videos')
    .insert({
      title,
      imagekit_file_id: imagekitFileId,
      imagekit_path: imagekitPath,
      video_url: videoUrl,
      duration_seconds: Math.round(durationSeconds * 100) / 100,
      thumbnail_url: thumbnailUrl,
      language,
      level,
    })
    .select(
      'id, title, imagekit_file_id, imagekit_path, video_url, duration_seconds, thumbnail_url, language, level, created_at',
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
