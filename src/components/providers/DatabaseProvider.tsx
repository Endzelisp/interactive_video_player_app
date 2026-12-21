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
import { INITIAL_SEED, type SeedPayload } from '@/data/seed';
import {
  addVideoToCatalog,
  deleteActivityById,
  deleteVideoFromCatalog,
  loadDatabase,
  resetDatabaseToSeed,
  toggleActivityPublished,
  upsertActivity,
  type UpsertActivityPayload,
} from '@/data/store';
import type { ActivityRow, VideoRow } from '@/types/database';

interface DatabaseContextValue {
  db: SeedPayload;
  saveActivity: (payload: UpsertActivityPayload) => ActivityRow;
  togglePublished: (activityId: string) => void;
  deleteActivity: (activityId: string) => void;
  addVideo: (video: Omit<VideoRow, 'id' | 'created_at'> & { id?: string }) => VideoRow;
  deleteVideo: (videoId: string) => { ok: true } | { ok: false; reason: string };
  resetDemoData: () => void;
}

const DatabaseContext = createContext<DatabaseContextValue | null>(null);

export function DatabaseProvider({ children }: { children: ReactNode }) {
  // Start with deterministic seed so SSR and initial client hydration match cleanly
  const [db, setDb] = useState<SeedPayload>(INITIAL_SEED);

  useEffect(() => {
    setDb(loadDatabase());
  }, []);

  const saveActivity = useCallback(
    (payload: UpsertActivityPayload): ActivityRow => {
      const { nextDb, savedActivity } = upsertActivity(db, payload);
      setDb(nextDb);
      return savedActivity;
    },
    [db],
  );

  const togglePublished = useCallback((activityId: string) => {
    setDb((prev) => toggleActivityPublished(prev, activityId));
  }, []);

  const deleteActivity = useCallback((activityId: string) => {
    setDb((prev) => deleteActivityById(prev, activityId));
  }, []);

  const addVideo = useCallback(
    (video: Omit<VideoRow, 'id' | 'created_at'> & { id?: string }): VideoRow => {
      const { nextDb, savedVideo } = addVideoToCatalog(db, video);
      setDb(nextDb);
      return savedVideo;
    },
    [db],
  );

  const deleteVideo = useCallback(
    (videoId: string): { ok: true } | { ok: false; reason: string } => {
      const result = deleteVideoFromCatalog(db, videoId);
      if (!result.ok) return result;
      setDb(result.nextDb);
      return { ok: true };
    },
    [db],
  );

  const resetDemoData = useCallback(() => {
    setDb(resetDatabaseToSeed());
  }, []);

  const value = useMemo<DatabaseContextValue>(
    () => ({
      db,
      saveActivity,
      togglePublished,
      deleteActivity,
      addVideo,
      deleteVideo,
      resetDemoData,
    }),
    [db, saveActivity, togglePublished, deleteActivity, addVideo, deleteVideo, resetDemoData],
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
