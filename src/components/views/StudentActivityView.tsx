'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, Circle, Pencil } from 'lucide-react';
import { useDatabase } from '@/components/providers/DatabaseProvider';
import { buildActivityBundle } from '@/data/store';
import { QUESTION_TYPE_LABELS } from '@/types/database';
import { formatTimestamp } from '@/utils/media';
import { InteractiveVideoPlayer } from '@/components/player/InteractiveVideoPlayer';

interface StudentActivityViewProps {
  slug: string;
}

export function StudentActivityView({ slug }: StudentActivityViewProps) {
  const { db, isLoading } = useDatabase();

  const bundle = useMemo(() => {
    const activity = db.activities.find((a) => a.slug === slug);
    if (!activity) return null;
    return buildActivityBundle(db, activity);
  }, [db, slug]);

  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [seekRequest, setSeekRequest] = useState<{
    id: number;
    seconds: number;
    openOverlay?: boolean;
  } | null>(null);

  if (isLoading && !bundle) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-20 text-center text-sm text-slate-600">
        Loading activity...
      </main>
    );
  }

  if (!bundle) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold text-slate-950">
          Activity not found
        </h1>
        <p className="mt-3 text-sm text-slate-600">
          The link <span className="font-mono text-slate-800">/activity/{slug}</span> does not match any available activity.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[40px] items-center rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            Back to catalog
          </Link>
        </div>
      </main>
    );
  }

  const { activity, video, checkpoints } = bundle;
  const completedCount = completedIds.length;
  const totalCheckpoints = checkpoints.length;

  const handleCompleted = (checkpointId: string) => {
    setCompletedIds((prev) => (prev.includes(checkpointId) ? prev : [...prev, checkpointId]));
  };

  return (
    <main className="mx-auto max-w-6xl px-6 py-8 sm:py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex min-h-[36px] items-center gap-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-950 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Activity catalog
        </Link>

        <Link
          href={`/admin/activities/${activity.id}/edit`}
          className="inline-flex min-h-[36px] items-center gap-2 text-xs font-medium text-slate-600 transition-colors hover:text-teal-800 whitespace-nowrap shrink-0"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          Edit in teacher panel
        </Link>
      </div>

      {/* Activity header */}
      <header className="mb-6 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>{activity.language || video.language || 'English'}</span>
          <span aria-hidden="true">·</span>
          <span>{activity.level || video.level || 'Open practice'}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {formatTimestamp(video.duration_seconds)}
          </span>
          {!activity.is_published && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-amber-800">Draft preview</span>
            </>
          )}
        </div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
          {activity.title}
        </h1>
        {activity.description && (
          <p className="max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base">
            {activity.description}
          </p>
        )}
      </header>

      {/* 2-zone layout */}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        <section className="lg:col-span-8">
          <InteractiveVideoPlayer
            video={video}
            checkpoints={checkpoints}
            mode="student"
            externalSeekRequest={seekRequest}
            completedIds={completedIds}
            onCheckpointCompleted={handleCompleted}
            onResetProgress={() => setCompletedIds([])}
          />
        </section>

        <aside className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <div className="mb-4 flex items-baseline justify-between gap-3 border-b border-slate-100 pb-3">
            <h2 className="text-sm font-semibold text-slate-950">
              Interactive pauses
            </h2>
            <span className="font-mono text-xs tabular-nums text-slate-500">
              {completedCount} / {totalCheckpoints} done
            </span>
          </div>

          {checkpoints.length === 0 ? (
            <p className="text-sm text-slate-500">
              This activity has no pauses configured yet.
            </p>
          ) : (
            <ol className="flex flex-col divide-y divide-slate-100">
              {checkpoints.map((cp, idx) => {
                const done = completedIds.includes(cp.id);
                const firstType = cp.questions[0]?.question_type;
                return (
                  <li key={cp.id}>
                    <button
                      type="button"
                      onClick={() =>
                        setSeekRequest({
                          id: Date.now() + idx,
                          seconds: cp.timestamp_seconds,
                          openOverlay: true,
                        })
                      }
                      className="flex w-full items-start gap-3 py-3 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-teal-700"
                    >
                      {done ? (
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          className="mt-0.5 h-4 w-4 shrink-0 text-slate-300"
                          aria-hidden="true"
                        />
                      )}
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-medium tabular-nums text-teal-800">
                            {formatTimestamp(cp.timestamp_seconds)}
                          </span>
                          <span className="text-slate-500">
                            {done ? 'Completed' : 'Pending'}
                          </span>
                        </div>
                        <p className="line-clamp-2 text-sm font-medium text-slate-900">
                          {cp.questions[0]?.prompt || `Pause ${idx + 1}`}
                        </p>
                        <p className="text-xs text-slate-500">
                          {firstType ? QUESTION_TYPE_LABELS[firstType] : 'No question'}
                          {cp.questions.length > 1
                            ? ` · ${cp.questions.length} questions`
                            : ''}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </aside>
      </div>
    </main>
  );
}
