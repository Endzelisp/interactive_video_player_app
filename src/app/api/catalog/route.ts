import { NextResponse } from 'next/server';
import {
  getSupabaseServerClient,
  supabaseNotConfiguredResponse,
} from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(supabaseNotConfiguredResponse(), { status: 503 });
  }

  const [videosRes, activitiesRes, checkpointsRes, questionsRes] =
    await Promise.all([
      supabase
        .from('videos')
        .select(
          'id, title, storage_provider, bucket_name, object_key, thumbnail_key, video_url, duration_seconds, thumbnail_url, language, level, created_at',
        )
        .order('created_at', { ascending: false }),
      supabase
        .from('activities')
        .select(
          'id, short_id, slug, video_id, title, is_published, description, language, level, created_at',
        )
        .order('created_at', { ascending: false }),
      supabase
        .from('activity_checkpoints')
        .select('id, activity_id, timestamp_seconds, order_index')
        .order('timestamp_seconds', { ascending: true })
        .order('order_index', { ascending: true }),
      supabase
        .from('checkpoint_questions')
        .select(
          'id, checkpoint_id, question_type, prompt, options_json, correct_answer_json, explanation',
        ),
    ]);

  const firstError =
    videosRes.error ||
    activitiesRes.error ||
    checkpointsRes.error ||
    questionsRes.error;

  if (firstError) {
    return NextResponse.json(
      { error: firstError.message || 'Failed to read catalog from Supabase.' },
      { status: 500 },
    );
  }

  return NextResponse.json({
    source: 'supabase',
    videos: (videosRes.data ?? []).map((v) => ({
      ...v,
      duration_seconds: Number(v.duration_seconds),
    })),
    activities: activitiesRes.data ?? [],
    checkpoints: (checkpointsRes.data ?? []).map((c) => ({
      ...c,
      timestamp_seconds: Number(c.timestamp_seconds),
      order_index: Number(c.order_index),
    })),
    questions: questionsRes.data ?? [],
  });
}
