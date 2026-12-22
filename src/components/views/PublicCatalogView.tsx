'use client';

import Link from 'next/link';
import { ArrowRight, Film } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useDatabase } from '@/components/providers/DatabaseProvider';
import {
  getActivityCheckpointCount,
  getActivityQuestionCount,
} from '@/data/store';
import { formatTimestamp, resolveVideoThumbnailUrl } from '@/utils/media';

const CEFR_ORDER = ['A1', 'A1+', 'A2', 'A2+', 'B1', 'B1+', 'B2', 'B2+', 'C1', 'C2'];

export function PublicCatalogView() {
  const { db, isLoading } = useDatabase();
  const [selectedLevel, setSelectedLevel] = useState<string>('All levels');
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>({});

  const publishedBundles = useMemo(() => {
    return db.activities
      .filter((a) => a.is_published)
      .map((activity) => {
        const video = db.videos.find((v) => v.id === activity.video_id);
        return video
          ? {
              activity,
              video,
              checkpointCount: getActivityCheckpointCount(db, activity.id),
              questionCount: getActivityQuestionCount(db, activity.id),
            }
          : null;
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, [db]);

  const levels = useMemo(() => {
    const set = new Set<string>();
    publishedBundles.forEach(({ activity, video }) => {
      const lvl = (activity.level || video.level)?.trim();
      if (lvl) set.add(lvl);
    });
    const sorted = Array.from(set).toSorted((a, b) => {
      const idxA = CEFR_ORDER.indexOf(a);
      const idxB = CEFR_ORDER.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });
    return ['All levels', ...sorted];
  }, [publishedBundles]);

  const activeLevel = levels.includes(selectedLevel) ? selectedLevel : 'All levels';

  const visibleBundles =
    activeLevel === 'All levels'
      ? publishedBundles
      : publishedBundles.filter(
          (b) => (b.activity.level || b.video.level)?.trim() === activeLevel,
        );

  return (
    <main className="mx-auto w-full max-w-[1400px] px-6 py-12 lg:px-16 lg:py-14">
      <section className="grid grid-cols-1 items-center gap-10 border-b border-app-line/[0.08] pb-14 lg:gap-16">
        <div className="flex flex-col">
          <h1 className="mb-6 max-w-4xl font-sans text-[clamp(1.85rem,2.8vw,2.9rem)] font-bold leading-[1.12] tracking-[-0.03em] text-app-heading">
            Turn &quot;Я бы хотел говорить по-английски&quot; into your next great conversation.
          </h1>
          <p className="max-w-[38rem] self-end text-right text-[1.05rem] leading-[1.6] text-app-ink/65">
            Connect face-to-face with a dedicated teacher who gets your goals.
          </p>
        </div>
      </section>

      <section className="pt-14">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-[1.75rem] font-semibold tracking-[-0.02em] text-app-heading">
              Available activities
            </h2>
            <p className="mt-1.5 text-[0.9rem] text-app-ink/55">
              Open any published activity to practice listening comprehension with questions built right into the video
            </p>
          </div>

          {levels.length > 2 && (
            <div
              className="flex flex-wrap items-center gap-1 rounded-[6px] border border-app-line/[0.1] bg-app-surface p-1"
              role="tablist"
              aria-label="Filter by CEFR level"
            >
              {levels.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  role="tab"
                  aria-selected={activeLevel === lvl}
                  onClick={() => setSelectedLevel(lvl)}
                  className={`rounded-[4px] px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.06em] transition-colors whitespace-nowrap shrink-0 ${
                    activeLevel === lvl
                      ? 'bg-app-accent font-bold text-app-accent-ink'
                      : 'text-app-ink/60 hover:text-app-heading'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="rounded-[12px] border border-app-line/[0.08] bg-app-surface p-16 text-center font-mono text-[0.85rem] tracking-[0.05em] text-app-ink/45">
            Loading activities...
          </div>
        ) : visibleBundles.length === 0 ? (
          <div className="rounded-[12px] border border-app-line/[0.08] bg-app-surface p-16 text-center font-mono text-[0.85rem] tracking-[0.05em] text-app-ink/45">
            {publishedBundles.length === 0
              ? 'No published activities yet. Upload a video and create your first lesson from the teacher panel.'
              : 'No published activities match this level.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {visibleBundles.map(({ activity, video, checkpointCount, questionCount }) => {
              const resolvedThumb = resolveVideoThumbnailUrl(
                video.thumbnail_url,
                video.video_url,
                video.duration_seconds,
              );
              const showThumbImg = Boolean(resolvedThumb) && !failedThumbIds[video.id];

              return (
              <article
                key={activity.id}
                className="group flex flex-col overflow-hidden rounded-[12px] border border-app-line/[0.08] bg-app-surface transition-colors hover:border-app-accent/60"
              >
                <Link
                  href={`/activity/${activity.slug}`}
                  className="relative aspect-[4/3] w-full overflow-hidden bg-app-surface-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent"
                >
                  {showThumbImg ? (
                    <img
                      src={resolvedThumb!}
                      alt={activity.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedThumbIds((prev) => ({ ...prev, [video.id]: true }))
                      }
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-app-surface-2 to-app-bg px-4 text-center text-app-ink/45">
                      <Film className="h-6 w-6 text-app-accent-text/75" aria-hidden="true" />
                      <span className="font-mono text-[10px] uppercase tracking-[0.12em]">
                        Video activity
                      </span>
                    </div>
                  )}
                </Link>

                <div className="flex flex-1 flex-col gap-3 p-5">
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-app-ink/55">
                    <span>{activity.language || video.language || 'English'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-bold text-app-accent-text">
                      {activity.level || video.level || 'All levels'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {formatTimestamp(video.duration_seconds)}
                    </span>
                  </div>

                  <h3 className="font-display text-lg font-semibold leading-snug tracking-[-0.02em] text-app-heading">
                    {activity.title}
                  </h3>

                  {activity.description && (
                    <p className="line-clamp-2 text-sm leading-relaxed text-app-ink/65">
                      {activity.description}
                    </p>
                  )}

                  <div className="mt-auto flex items-center justify-between gap-3 border-t border-app-line/[0.08] pt-4">
                    <span className="font-mono text-[11px] tabular-nums text-app-ink/50">
                      {checkpointCount} pause{checkpointCount === 1 ? '' : 's'} · {questionCount}{' '}
                      q.
                    </span>
                    <Link
                      href={`/activity/${activity.slug}`}
                      className="inline-flex min-h-[36px] items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-accent-text transition-colors hover:opacity-75 whitespace-nowrap shrink-0"
                    >
                      Practice
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
