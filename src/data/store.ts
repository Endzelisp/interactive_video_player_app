import { INITIAL_SEED, type SeedPayload } from './seed';
import type {
  ActivityBundle,
  ActivityCheckpointRow,
  ActivityRow,
  CheckpointQuestionRow,
  CheckpointWithQuestions,
  VideoRow,
} from '../types/database';
import { generateId, slugify } from '../utils/media';

const STORAGE_KEY = 'linguaframe_mvp_db_v1';

// En esta fase de prototipo local, los archivos de video locales seleccionados
// en /admin/videos se mantienen como objectURL de sesión para reproducirse en <video>
// sin guardar URLs expiradas en localStorage.
const sessionBlobUrls = new Map<string, string>();

export function registerSessionVideoUrl(videoId: string, objectUrl: string): void {
  const existing = sessionBlobUrls.get(videoId);
  if (existing && existing !== objectUrl) {
    URL.revokeObjectURL(existing);
  }
  sessionBlobUrls.set(videoId, objectUrl);
}

export function getPlayableVideoUrl(video: VideoRow): string | null {
  const sessionUrl = sessionBlobUrls.get(video.id);
  if (sessionUrl) return sessionUrl;
  return video.video_url;
}

export function hasSessionBlobVideo(videoId: string): boolean {
  return sessionBlobUrls.has(videoId);
}

function cloneSeed(): SeedPayload {
  return {
    videos: INITIAL_SEED.videos.map((v) => ({ ...v })),
    activities: INITIAL_SEED.activities.map((a) => ({ ...a })),
    checkpoints: INITIAL_SEED.checkpoints.map((c) => ({ ...c })),
    questions: INITIAL_SEED.questions.map((q) => ({
      ...q,
      options_json: q.options_json.map((o) => ({ ...o })),
      correct_answer_json:
        'optionIds' in q.correct_answer_json
          ? { optionIds: [...q.correct_answer_json.optionIds] }
          : { optionId: q.correct_answer_json.optionId },
    })),
  };
}

export function loadDatabase(): SeedPayload {
  if (typeof window === 'undefined') return cloneSeed();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneSeed();
    const parsed = JSON.parse(raw) as Partial<SeedPayload>;
    if (
      !Array.isArray(parsed.videos) ||
      !Array.isArray(parsed.activities) ||
      !Array.isArray(parsed.checkpoints) ||
      !Array.isArray(parsed.questions)
    ) {
      return cloneSeed();
    }
    return parsed as SeedPayload;
  } catch {
    return cloneSeed();
  }
}

export function saveDatabase(db: SeedPayload): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

export function resetDatabaseToSeed(): SeedPayload {
  const fresh = cloneSeed();
  saveDatabase(fresh);
  return fresh;
}

export function buildActivityBundle(
  db: SeedPayload,
  activity: ActivityRow,
): ActivityBundle | null {
  const video = db.videos.find((v) => v.id === activity.video_id);
  if (!video) return null;

  const checkpoints: CheckpointWithQuestions[] = db.checkpoints
    .filter((c) => c.activity_id === activity.id)
    .sort((a, b) => a.timestamp_seconds - b.timestamp_seconds || a.order_index - b.order_index)
    .map((cp) => ({
      ...cp,
      questions: db.questions.filter((q) => q.checkpoint_id === cp.id),
    }));

  return { activity, video, checkpoints };
}

export function getVideoUsageCount(db: SeedPayload, videoId: string): number {
  return db.activities.filter((a) => a.video_id === videoId).length;
}

export function getActivityCheckpointCount(db: SeedPayload, activityId: string): number {
  return db.checkpoints.filter((c) => c.activity_id === activityId).length;
}

export function getActivityQuestionCount(db: SeedPayload, activityId: string): number {
  const cpIds = new Set(
    db.checkpoints.filter((c) => c.activity_id === activityId).map((c) => c.id),
  );
  return db.questions.filter((q) => cpIds.has(q.checkpoint_id)).length;
}

export function ensureUniqueSlug(
  db: SeedPayload,
  desiredSlug: string,
  excludeActivityId?: string,
): string {
  const base = slugify(desiredSlug) || `actividad-${Date.now().toString(36)}`;
  const taken = new Set(
    db.activities.filter((a) => a.id !== excludeActivityId).map((a) => a.slug),
  );
  if (!taken.has(base)) return base;
  let counter = 2;
  while (taken.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

export interface UpsertActivityPayload {
  id?: string;
  title: string;
  slug: string;
  video_id: string;
  description: string | null;
  language: string | null;
  level: string | null;
  is_published: boolean;
  checkpoints: Array<{
    id: string;
    timestamp_seconds: number;
    questions: Array<Omit<CheckpointQuestionRow, 'checkpoint_id'>>;
  }>;
}

export function upsertActivity(
  db: SeedPayload,
  payload: UpsertActivityPayload,
): { nextDb: SeedPayload; savedActivity: ActivityRow } {
  const now = new Date().toISOString();
  const existingIdx = payload.id
    ? db.activities.findIndex((a) => a.id === payload.id)
    : -1;
  const activityId =
    existingIdx >= 0 ? db.activities[existingIdx].id : payload.id || generateId('act');

  const safeSlug = ensureUniqueSlug(db, payload.slug || payload.title, activityId);

  const savedActivity: ActivityRow = {
    id: activityId,
    slug: safeSlug,
    video_id: payload.video_id,
    title: payload.title.trim(),
    is_published: payload.is_published,
    description: payload.description?.trim() || null,
    language: payload.language?.trim() || null,
    level: payload.level?.trim() || null,
    created_at: existingIdx >= 0 ? db.activities[existingIdx].created_at : now,
  };

  const nextActivities =
    existingIdx >= 0
      ? db.activities.map((a, i) => (i === existingIdx ? savedActivity : a))
      : [savedActivity, ...db.activities];

  // Reemplazo limpio de checkpoints y preguntas asociados (equivale a RPC transaccional en Supabase)
  const oldCheckpointIds = new Set(
    db.checkpoints.filter((c) => c.activity_id === activityId).map((c) => c.id),
  );
  const keptCheckpoints = db.checkpoints.filter((c) => c.activity_id !== activityId);
  const keptQuestions = db.questions.filter((q) => !oldCheckpointIds.has(q.checkpoint_id));

  const sortedInput = [...payload.checkpoints].sort(
    (a, b) => a.timestamp_seconds - b.timestamp_seconds,
  );

  const newCheckpoints: ActivityCheckpointRow[] = [];
  const newQuestions: CheckpointQuestionRow[] = [];

  sortedInput.forEach((cp, index) => {
    const cpId = cp.id || generateId('cp');
    newCheckpoints.push({
      id: cpId,
      activity_id: activityId,
      timestamp_seconds: Math.max(0, Math.round(cp.timestamp_seconds * 10) / 10),
      order_index: index,
    });

    cp.questions.forEach((q) => {
      newQuestions.push({
        id: q.id || generateId('q'),
        checkpoint_id: cpId,
        question_type: q.question_type,
        prompt: q.prompt.trim(),
        options_json: q.options_json.map((o) => ({ id: o.id, label: o.label.trim() })),
        correct_answer_json: q.correct_answer_json,
        explanation: q.explanation?.trim() || null,
      });
    });
  });

  const nextDb: SeedPayload = {
    videos: db.videos,
    activities: nextActivities,
    checkpoints: [...keptCheckpoints, ...newCheckpoints],
    questions: [...keptQuestions, ...newQuestions],
  };

  saveDatabase(nextDb);
  return { nextDb, savedActivity };
}

export function deleteActivityById(db: SeedPayload, activityId: string): SeedPayload {
  const cpIds = new Set(
    db.checkpoints.filter((c) => c.activity_id === activityId).map((c) => c.id),
  );
  const nextDb: SeedPayload = {
    videos: db.videos,
    activities: db.activities.filter((a) => a.id !== activityId),
    checkpoints: db.checkpoints.filter((c) => c.activity_id !== activityId),
    questions: db.questions.filter((q) => !cpIds.has(q.checkpoint_id)),
  };
  saveDatabase(nextDb);
  return nextDb;
}

export function toggleActivityPublished(db: SeedPayload, activityId: string): SeedPayload {
  const nextDb: SeedPayload = {
    ...db,
    activities: db.activities.map((a) =>
      a.id === activityId ? { ...a, is_published: !a.is_published } : a,
    ),
  };
  saveDatabase(nextDb);
  return nextDb;
}

export function addVideoToCatalog(
  db: SeedPayload,
  video: Omit<VideoRow, 'id' | 'created_at'> & { id?: string },
): { nextDb: SeedPayload; savedVideo: VideoRow } {
  const savedVideo: VideoRow = {
    ...video,
    id: video.id || generateId('vid'),
    created_at: new Date().toISOString(),
  };
  const nextDb: SeedPayload = {
    ...db,
    videos: [savedVideo, ...db.videos],
  };
  saveDatabase(nextDb);
  return { nextDb, savedVideo };
}

export function deleteVideoFromCatalog(
  db: SeedPayload,
  videoId: string,
): { ok: true; nextDb: SeedPayload } | { ok: false; reason: string } {
  const usage = getVideoUsageCount(db, videoId);
  if (usage > 0) {
    return {
      ok: false,
      reason: `Este video está vinculado a ${usage} actividad${usage === 1 ? '' : 'es'}. Elimina o reasigna esas actividades primero.`,
    };
  }
  const existingBlob = sessionBlobUrls.get(videoId);
  if (existingBlob) {
    URL.revokeObjectURL(existingBlob);
    sessionBlobUrls.delete(videoId);
  }
  const nextDb: SeedPayload = {
    ...db,
    videos: db.videos.filter((v) => v.id !== videoId),
  };
  saveDatabase(nextDb);
  return { ok: true, nextDb };
}
