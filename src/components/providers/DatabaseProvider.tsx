'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { SeedPayload } from '@/data/seed';
import type { UpsertActivityPayload } from '@/data/store';
import type {
  ActivityCheckpointRow,
  ActivityRow,
  CheckpointQuestionRow,
  VideoRow,
} from '@/types/database';

const EMPTY_DB: SeedPayload = {
  videos: [],
  activities: [],
  checkpoints: [],
  questions: [],
};

export type MutationResult<T extends object = object> =
  | ({ ok: true } & T)
  | { ok: false; error: string };

interface DatabaseContextValue {
  db: SeedPayload;
  isLoading: boolean;
  dbError: string | null;
  refresh: () => Promise<void>;
  saveActivity: (
    payload: UpsertActivityPayload,
  ) => Promise<MutationResult<{ activity: ActivityRow }>>;
  togglePublished: (activityId: string) => Promise<MutationResult>;
  deleteActivity: (activityId: string) => Promise<MutationResult>;
  addVideo: (
    video: Omit<VideoRow, 'id' | 'created_at'>,
  ) => Promise<MutationResult<{ video: VideoRow }>>;
  deleteVideo: (videoId: string) => Promise<MutationResult>;
}

const DatabaseContext = createContext<DatabaseContextValue | null>(null);

export function DatabaseProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<SeedPayload>(EMPTY_DB);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [dbError, setDbError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setDbError(null);
    try {
      const res = await fetch('/api/catalog', { cache: 'no-store' });
      const data = (await res.json().catch(() => ({}))) as Partial<SeedPayload> & {
        error?: string;
      };
      if (!res.ok) {
        setDbError(data.error || `Failed to load data from Supabase (HTTP ${res.status}).`);
        return;
      }
      setDb({
        videos: Array.isArray(data.videos) ? data.videos : [],
        activities: Array.isArray(data.activities) ? data.activities : [],
        checkpoints: Array.isArray(data.checkpoints) ? data.checkpoints : [],
        questions: Array.isArray(data.questions) ? data.questions : [],
      });
    } catch {
      setDbError('Network error while connecting to Supabase.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const addVideo = useCallback(
    async (
      video: Omit<VideoRow, 'id' | 'created_at'>,
    ): Promise<MutationResult<{ video: VideoRow }>> => {
      try {
        const res = await fetch('/api/catalog/videos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(video),
        });
        const data = (await res.json().catch(() => ({}))) as {
          video?: VideoRow;
          error?: string;
        };
        if (!res.ok || !data.video) {
          return {
            ok: false,
            error: data.error || `Could not save video (HTTP ${res.status}).`,
          };
        }
        const savedVideo = data.video;
        setDb((prev) => ({
          ...prev,
          videos: [savedVideo, ...prev.videos],
        }));
        return { ok: true, video: savedVideo };
      } catch {
        return {
          ok: false,
          error: 'Network error while saving video to Supabase.',
        };
      }
    },
    [],
  );

  const deleteVideo = useCallback(
    async (videoId: string): Promise<MutationResult> => {
      try {
        const res = await fetch(`/api/catalog/videos/${encodeURIComponent(videoId)}`, {
          method: 'DELETE',
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          return {
            ok: false,
            error: data.error || `Could not delete video (HTTP ${res.status}).`,
          };
        }
        setDb((prev) => ({
          ...prev,
          videos: prev.videos.filter((v) => v.id !== videoId),
        }));
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: 'Network error while deleting video from Supabase.',
        };
      }
    },
    [],
  );

  const saveActivity = useCallback(
    async (
      payload: UpsertActivityPayload,
    ): Promise<MutationResult<{ activity: ActivityRow }>> => {
      try {
        const res = await fetch('/api/catalog/activities', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => ({}))) as {
          activity?: ActivityRow;
          checkpoints?: ActivityCheckpointRow[];
          questions?: CheckpointQuestionRow[];
          error?: string;
        };
        if (!res.ok || !data.activity) {
          return {
            ok: false,
            error: data.error || `Could not save activity (HTTP ${res.status}).`,
          };
        }

        const savedActivity = data.activity;
        const newCheckpoints = data.checkpoints ?? [];
        const newQuestions = data.questions ?? [];

        setDb((prev) => {
          const exists = prev.activities.some((a) => a.id === savedActivity.id);
          const nextActivities = exists
            ? prev.activities.map((a) =>
                a.id === savedActivity.id ? savedActivity : a,
              )
            : [savedActivity, ...prev.activities];

          const oldCpIds = new Set(
            prev.checkpoints
              .filter((c) => c.activity_id === savedActivity.id)
              .map((c) => c.id),
          );

          return {
            videos: prev.videos,
            activities: nextActivities,
            checkpoints: [
              ...prev.checkpoints.filter((c) => c.activity_id !== savedActivity.id),
              ...newCheckpoints,
            ].sort(
              (a, b) =>
                a.timestamp_seconds - b.timestamp_seconds ||
                a.order_index - b.order_index,
            ),
            questions: [
              ...prev.questions.filter((q) => !oldCpIds.has(q.checkpoint_id)),
              ...newQuestions,
            ],
          };
        });

        return { ok: true, activity: savedActivity };
      } catch {
        return {
          ok: false,
          error: 'Network error while saving activity to Supabase.',
        };
      }
    },
    [],
  );

  const togglePublished = useCallback(
    async (activityId: string): Promise<MutationResult> => {
      const target = db.activities.find((a) => a.id === activityId);
      if (!target) return { ok: false, error: 'Activity not found.' };
      const nextPublished = !target.is_published;

      try {
        const res = await fetch(
          `/api/catalog/activities/${encodeURIComponent(activityId)}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ is_published: nextPublished }),
          },
        );
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          return {
            ok: false,
            error: data.error || `Could not update status (HTTP ${res.status}).`,
          };
        }
        setDb((prev) => ({
          ...prev,
          activities: prev.activities.map((a) =>
            a.id === activityId ? { ...a, is_published: nextPublished } : a,
          ),
        }));
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: 'Network error while updating activity status.',
        };
      }
    },
    [db.activities],
  );

  const deleteActivity = useCallback(
    async (activityId: string): Promise<MutationResult> => {
      try {
        const res = await fetch(
          `/api/catalog/activities/${encodeURIComponent(activityId)}`,
          { method: 'DELETE' },
        );
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          return {
            ok: false,
            error: data.error || `Could not delete activity (HTTP ${res.status}).`,
          };
        }
        setDb((prev) => {
          const cpIds = new Set(
            prev.checkpoints
              .filter((c) => c.activity_id === activityId)
              .map((c) => c.id),
          );
          return {
            videos: prev.videos,
            activities: prev.activities.filter((a) => a.id !== activityId),
            checkpoints: prev.checkpoints.filter((c) => c.activity_id !== activityId),
            questions: prev.questions.filter((q) => !cpIds.has(q.checkpoint_id)),
          };
        });
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: 'Network error while deleting activity from Supabase.',
        };
      }
    },
    [],
  );

  const value = useMemo<DatabaseContextValue>(
    () => ({
      db,
      isLoading,
      dbError,
      refresh,
      saveActivity,
      togglePublished,
      deleteActivity,
      addVideo,
      deleteVideo,
    }),
    [
      db,
      isLoading,
      dbError,
      refresh,
      saveActivity,
      togglePublished,
      deleteActivity,
      addVideo,
      deleteVideo,
    ],
  );

  return (
    <DatabaseContext.Provider value={value}>{children}</DatabaseContext.Provider>
  );
}

export function useDatabase(): DatabaseContextValue {
  const ctx = useContext(DatabaseContext);
  if (!ctx) {
    throw new Error('useDatabase must be used inside DatabaseProvider');
  }
  return ctx;
}
