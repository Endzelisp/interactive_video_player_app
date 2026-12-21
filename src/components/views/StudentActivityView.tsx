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
      <main className="mx-auto max-w-3xl px-6 py-20 text-center font-mono text-xs tracking-[0.05em] text-[#F4F4F6]/50">
        Loading activity...
      </main>
    );
  }

  if (!bundle) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-20 text-center">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.15em] text-[#FF5C35]">
          [ Not Found ]
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-[-0.03em] text-white">
          Activity not found
        </h1>
        <p className="mt-3 text-sm text-[#F4F4F6]/60">
          The link <span className="font-mono text-[#F4F4F6]">/activity/{slug}</span> does not match any available activity.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[40px] items-center rounded-[4px] bg-[#FF5C35] px-5 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#141416] transition-colors hover:bg-[#ff7552]"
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
    <main className="mx-auto w-full max-w-6xl px-6 py-8 sm:px-8 sm:py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex min-h-[36px] items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#F4F4F6]/55 transition-colors hover:text-white whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Activity catalog
        </Link>

        <Link
          href={`/admin/activities/${activity.id}/edit`}
          className="inline-flex min-h-[36px] items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#F4F4F6]/55 transition-colors hover:text-[#FF5C35] whitespace-nowrap shrink-0"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          Edit in teacher panel
        </Link>
      </div>

      {/* Activity header */}
      <header className="mb-6 flex flex-col gap-2 border-b border-white/[0.08] pb-6">
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.1em] text-[#F4F4F6]/50">
          <span className="text-[#FF5C35] font-bold">{activity.language || video.language || 'English'}</span>
          <span aria-hidden="true">·</span>
          <span>{activity.level || video.level || 'Open practice'}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {formatTimestamp(video.duration_seconds)}
          </span>
          {!activity.is_published && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-bold text-amber-400">Draft preview</span>
            </>
          )}
        </div>
        <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-white sm:text-4xl">
          {activity.title}
        </h1>
        {activity.description && (
          <p className="max-w-3xl text-sm leading-relaxed text-[#F4F4F6]/65 sm:text-base">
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

        <aside className="rounded-xl border border-white/[0.08] bg-[#1E1E22] p-5 lg:col-span-4">
          <div className="mb-4 flex items-baseline justify-between gap-3 border-b border-white/[0.08] pb-3">
            <h2 className="font-display text-sm font-semibold text-white">
              Interactive pauses
            </h2>
            <span className="font-mono text-xs tabular-nums text-[#FF5C35]">
              {completedCount} / {totalCheckpoints} done
            </span>
          </div>

          {checkpoints.length === 0 ? (
            <p className="font-mono text-xs text-[#F4F4F6]/45">
              This activity has no pauses configured yet.
            </p>
          ) : (
            <ol className="flex flex-col divide-y divide-white/[0.06]">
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
                      className="flex w-full items-start gap-3 rounded-md px-2 py-3 text-left transition-colors hover:bg-white/[0.04] focus-visible:outline-2 focus-visible:outline-[#FF5C35]"
                    >
                      {done ? (
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          className="mt-0.5 h-4 w-4 shrink-0 text-white/25"
                          aria-hidden="true"
                        />
                      )}
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                          <span className="font-bold tabular-nums text-[#FF5C35]">
                            {formatTimestamp(cp.timestamp_seconds)}
                          </span>
                          <span className={done ? 'text-emerald-400' : 'text-[#F4F4F6]/40'}>
                            {done ? 'Completed' : 'Pending'}
                          </span>
                        </div>
                        <p className="line-clamp-2 text-sm font-medium text-white">
                          {cp.questions[0]?.prompt || `Pause ${idx + 1}`}
                        </p>
                        <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#F4F4F6]/45">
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
