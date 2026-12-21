'use client';

import Link from 'next/link';
import { ArrowRight, Play } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useDatabase } from '@/components/providers/DatabaseProvider';
import {
  getActivityCheckpointCount,
  getActivityQuestionCount,
} from '@/data/store';
import { formatTimestamp } from '@/utils/media';

export function PublicCatalogView() {
  const { db, isLoading } = useDatabase();
  const [selectedLevel, setSelectedLevel] = useState<string>('All levels');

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
    const set = new Set<string>(['A1']);
    publishedBundles.forEach(({ activity, video }) => {
      const lvl = activity.level || video.level;
      if (lvl) set.add(lvl);
    });
    return ['All levels', ...Array.from(set).sort()];
  }, [publishedBundles]);

  const visibleBundles =
    selectedLevel === 'All levels'
      ? publishedBundles
      : publishedBundles.filter(
          (b) => (b.activity.level || b.video.level) === selectedLevel,
        );

  const featured = publishedBundles[0];

  return (
    <main className="mx-auto w-full max-w-[1400px] px-6 py-12 lg:px-16 lg:py-14">
      <section
        className={`grid grid-cols-1 items-center gap-10 border-b border-white/[0.08] pb-14 lg:gap-16 ${
          featured ? 'lg:grid-cols-[1.2fr_1fr]' : ''
        }`}
      >
        <div className="flex flex-col">
          <h1 className="mb-6 max-w-4xl font-sans text-[clamp(1.85rem,2.8vw,2.9rem)] font-bold leading-[1.12] tracking-[-0.03em] text-white">
            Turn &quot;Я бы хотел говорить по-английски&quot; into your next great conversation. Connect face-to-face with a dedicated tutor who gets your goals.
          </h1>
          <p className="max-w-[38rem] self-end text-right text-[1.05rem] leading-[1.6] text-[#F4F4F6]/65">
            Open any published activity to practice listening comprehension with questions built right into the video
          </p>
          {featured && (
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href={`/activity/${featured.activity.slug}`}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[4px] bg-[#FF5C35] px-6 py-3 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#141416] transition-all hover:-translate-y-px hover:bg-[#ff7552] whitespace-nowrap shrink-0"
              >
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                Try featured activity
              </Link>
            </div>
          )}
        </div>

        {featured && (
          <div>
            <Link
              href={`/activity/${featured.activity.slug}`}
              className="group relative block min-h-[280px] w-full overflow-hidden rounded-[12px] border border-white/[0.08] bg-[#1E1E22] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF5C35]"
            >
              {featured.video.thumbnail_url ? (
                <img
                  src={featured.video.thumbnail_url}
                  alt={featured.activity.title}
                  fetchPriority="high"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="h-full min-h-[280px] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              ) : (
                <video
                  src={featured.video.video_url}
                  muted
                  playsInline
                  preload="metadata"
                  className="h-full min-h-[280px] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              )}
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#141416]/95 via-[#141416]/40 to-transparent"
                aria-hidden="true"
              />
              <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 p-6 text-white">
                <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#FF5C35]">
                  {[
                    featured.activity.language || featured.video.language,
                    featured.activity.level || featured.video.level,
                    formatTimestamp(featured.video.duration_seconds),
                    `${featured.checkpointCount} pause${featured.checkpointCount === 1 ? '' : 's'}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <h2 className="font-display text-2xl font-semibold leading-snug tracking-[-0.02em]">
                  {featured.activity.title}
                </h2>
              </div>
            </Link>
          </div>
        )}
      </section>

      <section className="pt-14">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-[1.75rem] font-semibold tracking-[-0.02em] text-white">
              Available activities
            </h2>
            <p className="mt-1.5 text-[0.9rem] text-[#F4F4F6]/50">
              Every public link opens directly in the interactive player with no student login required.
            </p>
          </div>

          {levels.length > 2 && (
            <div
              className="flex flex-wrap items-center gap-1 rounded-[6px] border border-white/[0.08] bg-[#1E1E22] p-1"
              role="tablist"
              aria-label="Filter by CEFR level"
            >
              {levels.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  role="tab"
                  aria-selected={selectedLevel === lvl}
                  onClick={() => setSelectedLevel(lvl)}
                  className={`rounded-[4px] px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.06em] transition-colors whitespace-nowrap shrink-0 ${
                    selectedLevel === lvl
                      ? 'bg-[#FF5C35] font-bold text-[#141416]'
                      : 'text-[#F4F4F6]/60 hover:text-white'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="rounded-[12px] border border-white/[0.08] bg-[#1E1E22] p-16 text-center font-mono text-[0.85rem] tracking-[0.05em] text-[#F4F4F6]/40">
            Loading activities...
          </div>
        ) : visibleBundles.length === 0 ? (
          <div className="rounded-[12px] border border-white/[0.08] bg-[#1E1E22] p-16 text-center font-mono text-[0.85rem] tracking-[0.05em] text-[#F4F4F6]/40">
            {publishedBundles.length === 0
              ? 'No published activities yet. Upload a video and create your first lesson from the teacher panel.'
              : 'No published activities match this level.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {visibleBundles.map(({ activity, video, checkpointCount, questionCount }) => (
              <article
                key={activity.id}
                className="group flex flex-col overflow-hidden rounded-[12px] border border-white/[0.08] bg-[#1E1E22] transition-colors hover:border-[#FF5C35]/50"
              >
                <Link
                  href={`/activity/${activity.slug}`}
                  className="relative aspect-[4/3] w-full overflow-hidden bg-[#141416] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF5C35]"
                >
                  {video.thumbnail_url ? (
                    <img
                      src={video.thumbnail_url}
                      alt={activity.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <video
                      src={video.video_url}
                      muted
                      playsInline
                      preload="metadata"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  )}
                </Link>

                <div className="flex flex-1 flex-col gap-3 p-5">
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[#F4F4F6]/50">
                    <span>{activity.language || video.language || 'English'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#FF5C35]">
                      {activity.level || video.level || 'All levels'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {formatTimestamp(video.duration_seconds)}
                    </span>
                  </div>

                  <h3 className="font-display text-lg font-semibold leading-snug tracking-[-0.02em] text-white">
                    {activity.title}
                  </h3>

                  {activity.description && (
                    <p className="line-clamp-2 text-sm leading-relaxed text-[#F4F4F6]/60">
                      {activity.description}
                    </p>
                  )}

                  <div className="mt-auto flex items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
                    <span className="font-mono text-[11px] tabular-nums text-[#F4F4F6]/45">
                      {checkpointCount} pause{checkpointCount === 1 ? '' : 's'} · {questionCount}{' '}
                      q.
                    </span>
                    <Link
                      href={`/activity/${activity.slug}`}
                      className="inline-flex min-h-[36px] items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#FF5C35] transition-colors hover:text-[#ff7552] whitespace-nowrap shrink-0"
                    >
                      Practice
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
