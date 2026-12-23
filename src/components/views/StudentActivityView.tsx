'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, Circle, ListChecks, Pencil, PlayCircle } from 'lucide-react';
import { useDatabase } from '@/components/providers/DatabaseProvider';
import { buildActivityBundle } from '@/data/store';
import { DurationLabel } from '@/components/ui/DurationLabel';
import { QUESTION_TYPE_LABELS } from '@/types/database';
import { extractShortId } from '@/utils/media';
import { InteractiveVideoPlayer } from '@/components/player/InteractiveVideoPlayer';

interface StudentActivityViewProps {
  slug: string;
}

export function StudentActivityView({ slug }: StudentActivityViewProps) {
  const { db, isLoading } = useDatabase();

  const bundle = useMemo(() => {
    const shortId = extractShortId(slug);
    if (!shortId) return null;
    const activity = db.activities.find((a) => a.short_id?.toLowerCase() === shortId);
    if (!activity) return null;
    return buildActivityBundle(db, activity);
  }, [db, slug]);

  // Normalize outdated title prefixes or bare short codes silently without reload.
  useEffect(() => {
    if (!bundle || typeof window === 'undefined') return;
    const canonicalSlug = bundle.activity.slug;
    if (canonicalSlug && slug !== canonicalSlug) {
      const nextUrl = `/activity/${encodeURIComponent(canonicalSlug)}${window.location.search}${window.location.hash}`;
      window.history.replaceState(null, '', nextUrl);
    }
  }, [bundle, slug]);

  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [playbackMode, setPlaybackMode] = useState<'interactive' | 'watch_only'>('interactive');
  const [seekRequest, setSeekRequest] = useState<{
    id: number;
    seconds: number;
    openOverlay?: boolean;
  } | null>(null);

  if (isLoading && !bundle) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-20 text-center font-mono text-xs tracking-[0.05em] text-app-ink/50">
        Loading activity...
      </main>
    );
  }

  if (!bundle) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-20 text-center">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.15em] text-app-accent-text">
          [ Not Found ]
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-[-0.03em] text-app-heading">
          Activity not found
        </h1>
        <p className="mt-3 text-sm text-app-ink/60">
          The link <span className="font-mono text-app-heading">/activity/{slug}</span> does not match any available activity.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[40px] items-center rounded-[4px] bg-app-accent px-5 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-app-accent-ink transition-colors hover:bg-app-accent-hover"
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
  const hasCheckpoints = totalCheckpoints > 0;
  const isInteractive = !hasCheckpoints || playbackMode === 'interactive';

  const handleCompleted = (checkpointId: string) => {
    setCompletedIds((prev) => (prev.includes(checkpointId) ? prev : [...prev, checkpointId]));
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8 sm:px-8 sm:py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex min-h-[36px] items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-ink/60 transition-colors hover:text-app-heading whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Activity catalog
        </Link>

        <Link
          href={`/admin/activities/${activity.id}/edit`}
          className="inline-flex min-h-[36px] items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-app-ink/60 transition-colors hover:text-app-accent-text whitespace-nowrap shrink-0"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          Edit in teacher panel
        </Link>
      </div>

      {/* Activity header */}
      <header className="mb-6 flex flex-col gap-2 border-b border-app-line/[0.08] pb-6">
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.1em] text-app-ink/55">
          <span className="font-bold text-app-accent-text">{activity.language || video.language || 'English'}</span>
          <span aria-hidden="true">·</span>
          <span>{activity.level || video.level || 'Open practice'}</span>
          <span aria-hidden="true">·</span>
          <DurationLabel seconds={video.duration_seconds} />
          {!activity.is_published && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-bold text-[color:var(--theme-status-warn)]">Draft preview</span>
            </>
          )}
        </div>
        <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-app-heading sm:text-4xl">
          {activity.title}
        </h1>
        {activity.description && (
          <p className="max-w-3xl text-sm leading-relaxed text-app-ink/65 sm:text-base">
            {activity.description}
          </p>
        )}
      </header>

      {/* Playback mode switch */}
      {hasCheckpoints && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Playback mode"
            className="inline-flex items-center gap-1 rounded-[6px] border border-app-line/[0.1] bg-app-surface p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={playbackMode === 'interactive'}
              onClick={() => setPlaybackMode('interactive')}
              className={`inline-flex min-h-[36px] items-center gap-2 rounded-[4px] px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent ${
                playbackMode === 'interactive'
                  ? 'bg-app-accent text-app-accent-ink'
                  : 'text-app-ink/60 hover:text-app-heading'
              }`}
            >
              <ListChecks className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Interactive
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={playbackMode === 'watch_only'}
              onClick={() => setPlaybackMode('watch_only')}
              className={`inline-flex min-h-[36px] items-center gap-2 rounded-[4px] px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent ${
                playbackMode === 'watch_only'
                  ? 'bg-app-accent text-app-accent-ink'
                  : 'text-app-ink/60 hover:text-app-heading'
              }`}
            >
              <PlayCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Watch only
            </button>
          </div>
        </div>
      )}

      {/* 2-zone layout in Interactive mode, full-width player in Watch only mode */}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        <section className={isInteractive ? 'lg:col-span-8' : 'lg:col-span-12'}>
          <InteractiveVideoPlayer
            video={video}
            checkpoints={checkpoints}
            mode="student"
            autoPauseEnabled={isInteractive}
            showMarkers={isInteractive}
            externalSeekRequest={seekRequest}
            completedIds={completedIds}
            onCheckpointCompleted={handleCompleted}
            onResetProgress={() => setCompletedIds([])}
          />
        </section>

        {isInteractive && (
          <aside className="rounded-xl border border-app-line/[0.08] bg-app-surface p-5 lg:col-span-4">
            <div className="mb-4 flex items-baseline justify-between gap-3 border-b border-app-line/[0.08] pb-3">
              <h2 className="font-display text-sm font-semibold text-app-heading">
                Interactive pauses
              </h2>
              <span className="font-mono text-xs font-bold tabular-nums text-app-accent-text">
                {completedCount} / {totalCheckpoints} done
              </span>
            </div>

            {checkpoints.length === 0 ? (
              <p className="font-mono text-xs text-app-ink/45">
                This activity has no pauses configured yet.
              </p>
            ) : (
              <ol className="flex flex-col divide-y divide-app-line/[0.08]">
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
                        className="flex w-full items-start gap-3 rounded-md px-2 py-3 text-left transition-colors hover:bg-app-line/[0.05] focus-visible:outline-2 focus-visible:outline-app-accent"
                      >
                        {done ? (
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--theme-status-ok)]"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            className="mt-0.5 h-4 w-4 shrink-0 text-app-ink/30"
                            aria-hidden="true"
                          />
                        )}
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                            <span className="font-bold tabular-nums text-app-accent-text">
                              Question {idx + 1}
                            </span>
                            <span className={done ? 'text-[color:var(--theme-status-ok)]' : 'text-app-ink/45'}>
                              {done ? 'Completed' : 'Pending'}
                            </span>
                          </div>
                          <p className="line-clamp-2 text-sm font-medium text-app-heading">
                            {cp.questions[0]?.prompt || `Question ${idx + 1}`}
                          </p>
                          <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-app-ink/50">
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
        )}
      </div>
    </main>
  );
}
