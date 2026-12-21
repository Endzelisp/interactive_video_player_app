import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  getSupabaseServerClient,
  isUuid,
  supabaseNotConfiguredResponse,
} from '@/lib/supabase/server';
import { slugify } from '@/utils/media';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const VALID_QUESTION_TYPES = new Set([
  'true_false',
  'single_choice',
  'multiple_choice',
]);

interface IncomingOption {
  id?: unknown;
  label?: unknown;
}

interface IncomingQuestion {
  id?: unknown;
  question_type?: unknown;
  prompt?: unknown;
  options_json?: unknown;
  correct_answer_json?: unknown;
  explanation?: unknown;
}

interface IncomingCheckpoint {
  id?: unknown;
  timestamp_seconds?: unknown;
  questions?: unknown;
}

interface UpsertActivityBody {
  id?: unknown;
  title?: unknown;
  slug?: unknown;
  video_id?: unknown;
  description?: unknown;
  language?: unknown;
  level?: unknown;
  is_published?: unknown;
  checkpoints?: unknown;
}

async function resolveUniqueSlug(
  supabase: NonNullable<ReturnType<typeof getSupabaseServerClient>>,
  desired: string,
  excludeId?: string,
): Promise<string> {
  const base = slugify(desired) || `activity-${Date.now().toString(36)}`;
  const { data } = await supabase
    .from('activities')
    .select('id, slug')
    .like('slug', `${base}%`);

  const taken = new Set(
    (data ?? [])
      .filter((row) => !excludeId || row.id !== excludeId)
      .map((row) => row.slug),
  );

  if (!taken.has(base)) return base;
  let counter = 2;
  while (taken.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

export async function POST(request: Request) {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(supabaseNotConfiguredResponse(), { status: 503 });
  }

  let body: UpsertActivityBody;
  try {
    body = (await request.json()) as UpsertActivityBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const existingId = isUuid(body.id) ? body.id : undefined;
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const requestedSlug = typeof body.slug === 'string' ? body.slug.trim() : '';
  const videoId = typeof body.video_id === 'string' ? body.video_id.trim() : '';
  const description =
    typeof body.description === 'string' && body.description.trim()
      ? body.description.trim()
      : null;
  const language =
    typeof body.language === 'string' && body.language.trim()
      ? body.language.trim()
      : null;
  const level =
    typeof body.level === 'string' && body.level.trim()
      ? body.level.trim()
      : null;
  const isPublished = Boolean(body.is_published);
  const rawCheckpoints = Array.isArray(body.checkpoints)
    ? (body.checkpoints as IncomingCheckpoint[])
    : [];

  if (!title) {
    return NextResponse.json(
      { error: 'Activity title is required.' },
      { status: 400 },
    );
  }
  if (!isUuid(videoId)) {
    return NextResponse.json(
      { error: 'Please select a valid video from your Supabase library.' },
      { status: 400 },
    );
  }
  if (rawCheckpoints.length === 0) {
    return NextResponse.json(
      { error: 'Add at least one interactive pause before saving.' },
      { status: 400 },
    );
  }

  // Validate checkpoints & questions before mutating DB.
  const seenTimestamps = new Set<number>();
  const normalizedCheckpoints: Array<{
    id: string;
    timestamp_seconds: number;
    questions: Array<{
      id: string;
      question_type: 'true_false' | 'single_choice' | 'multiple_choice';
      prompt: string;
      options_json: Array<{ id: string; label: string }>;
      correct_answer_json: { optionId: string } | { optionIds: string[] };
      explanation: string | null;
    }>;
  }> = [];

  for (const cp of rawCheckpoints) {
    const ts = Math.max(0, Math.round(Number(cp.timestamp_seconds) * 100) / 100);
    if (!Number.isFinite(ts)) {
      return NextResponse.json(
        { error: 'Each pause must have a valid timestamp in seconds.' },
        { status: 400 },
      );
    }
    if (seenTimestamps.has(ts)) {
      return NextResponse.json(
        {
          error: `Two pauses share the exact same timestamp (${ts}s). Adjust one of them before saving.`,
        },
        { status: 400 },
      );
    }
    seenTimestamps.add(ts);

    const rawQuestions = Array.isArray(cp.questions)
      ? (cp.questions as IncomingQuestion[])
      : [];
    if (rawQuestions.length === 0) {
      return NextResponse.json(
        { error: `Pause at ${ts}s must include at least one question.` },
        { status: 400 },
      );
    }

    const parsedQuestions: (typeof normalizedCheckpoints)[number]['questions'] = [];
    for (const q of rawQuestions) {
      const qType =
        typeof q.question_type === 'string' && VALID_QUESTION_TYPES.has(q.question_type)
          ? (q.question_type as 'true_false' | 'single_choice' | 'multiple_choice')
          : null;
      const prompt = typeof q.prompt === 'string' ? q.prompt.trim() : '';
      if (!qType || !prompt) {
        return NextResponse.json(
          { error: `Every question at ${ts}s needs a valid type and prompt.` },
          { status: 400 },
        );
      }

      const rawOptions = Array.isArray(q.options_json)
        ? (q.options_json as IncomingOption[])
        : [];
      const options = rawOptions
        .map((opt) => ({
          id: typeof opt.id === 'string' && opt.id.trim() ? opt.id.trim() : crypto.randomUUID().slice(0, 8),
          label: typeof opt.label === 'string' ? opt.label.trim() : '',
        }))
        .filter((opt) => opt.label.length > 0);

      if (options.length < 2) {
        return NextResponse.json(
          { error: `Every question at ${ts}s must have at least two filled options.` },
          { status: 400 },
        );
      }

      const correctObj = q.correct_answer_json;
      let correctAnswer: { optionId: string } | { optionIds: string[] } | null = null;
      if (qType === 'multiple_choice') {
        const ids =
          correctObj &&
          typeof correctObj === 'object' &&
          'optionIds' in correctObj &&
          Array.isArray((correctObj as { optionIds: unknown }).optionIds)
            ? (correctObj as { optionIds: unknown[] }).optionIds.filter(
                (v): v is string => typeof v === 'string',
              )
            : [];
        if (ids.length === 0) {
          return NextResponse.json(
            {
              error: `Select at least one correct answer for the multiple-choice question at ${ts}s.`,
            },
            { status: 400 },
          );
        }
        correctAnswer = { optionIds: ids };
      } else {
        const optId =
          correctObj &&
          typeof correctObj === 'object' &&
          'optionId' in correctObj &&
          typeof (correctObj as { optionId: unknown }).optionId === 'string'
            ? (correctObj as { optionId: string }).optionId
            : '';
        if (!optId) {
          return NextResponse.json(
            { error: `Select a correct answer for the question at ${ts}s.` },
            { status: 400 },
          );
        }
        correctAnswer = { optionId: optId };
      }

      parsedQuestions.push({
        id: isUuid(q.id) ? q.id : crypto.randomUUID(),
        question_type: qType,
        prompt,
        options_json: options,
        correct_answer_json: correctAnswer,
        explanation:
          typeof q.explanation === 'string' && q.explanation.trim()
            ? q.explanation.trim()
            : null,
      });
    }

    normalizedCheckpoints.push({
      id: isUuid(cp.id) ? cp.id : crypto.randomUUID(),
      timestamp_seconds: ts,
      questions: parsedQuestions,
    });
  }

  normalizedCheckpoints.sort(
    (a, b) => a.timestamp_seconds - b.timestamp_seconds,
  );

  const uniqueSlug = await resolveUniqueSlug(
    supabase,
    requestedSlug || title,
    existingId,
  );

  let savedActivity;
  if (existingId) {
    const { data, error } = await supabase
      .from('activities')
      .update({
        title,
        slug: uniqueSlug,
        video_id: videoId,
        description,
        language,
        level,
        is_published: isPublished,
      })
      .eq('id', existingId)
      .select(
        'id, slug, video_id, title, is_published, description, language, level, created_at',
      )
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || 'Could not update activity in Supabase.' },
        { status: 500 },
      );
    }
    savedActivity = data;

    // Delete old checkpoints (cascades to checkpoint_questions).
    const { error: delError } = await supabase
      .from('activity_checkpoints')
      .delete()
      .eq('activity_id', savedActivity.id);

    if (delError) {
      return NextResponse.json(
        { error: delError.message || 'Could not refresh activity pauses.' },
        { status: 500 },
      );
    }
  } else {
    const { data, error } = await supabase
      .from('activities')
      .insert({
        title,
        slug: uniqueSlug,
        video_id: videoId,
        description,
        language,
        level,
        is_published: isPublished,
      })
      .select(
        'id, slug, video_id, title, is_published, description, language, level, created_at',
      )
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || 'Could not create activity in Supabase.' },
        { status: 500 },
      );
    }
    savedActivity = data;
  }

  const checkpointRows = normalizedCheckpoints.map((cp, index) => ({
    id: cp.id,
    activity_id: savedActivity.id,
    timestamp_seconds: cp.timestamp_seconds,
    order_index: index,
  }));

  const { error: cpError } = await supabase
    .from('activity_checkpoints')
    .insert(checkpointRows);

  if (cpError) {
    return NextResponse.json(
      { error: cpError.message || 'Could not save pauses to Supabase.' },
      { status: 500 },
    );
  }

  const questionRows = normalizedCheckpoints.flatMap((cp) =>
    cp.questions.map((q) => ({
      id: q.id,
      checkpoint_id: cp.id,
      question_type: q.question_type,
      prompt: q.prompt,
      options_json: q.options_json,
      correct_answer_json: q.correct_answer_json,
      explanation: q.explanation,
    })),
  );

  const { error: qError } = await supabase
    .from('checkpoint_questions')
    .insert(questionRows);

  if (qError) {
    return NextResponse.json(
      { error: qError.message || 'Could not save questions to Supabase.' },
      { status: 500 },
    );
  }

  return NextResponse.json({
    activity: savedActivity,
    checkpoints: checkpointRows,
    questions: questionRows,
  });
}
