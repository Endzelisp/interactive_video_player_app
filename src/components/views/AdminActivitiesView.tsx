'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  Film,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useDatabase } from '@/components/providers/DatabaseProvider';
import {
  getActivityCheckpointCount,
  getActivityQuestionCount,
} from '@/data/store';
import { formatTimestamp } from '@/utils/media';

export function AdminActivitiesView() {
  const { db, isLoading, dbError, togglePublished, deleteActivity } = useDatabase();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'published' | 'draft'>('all');

  const filtered = db.activities.filter((a) => {
    if (filter === 'published') return a.is_published;
    if (filter === 'draft') return !a.is_published;
    return true;
  });

  const publishedCount = db.activities.filter((a) => a.is_published).length;

  const handleCopyLink = async (activityId: string, slug: string) => {
    const shareUrl = `${window.location.origin}/activity/${slug}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // Ignore if clipboard API is unavailable inside sandbox iframe
    }
    setCopiedId(activityId);
    window.setTimeout(() => {
      setCopiedId((curr) => (curr === activityId ? null : curr));
    }, 2000);
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-10 sm:px-8">
      <header className="mb-8 flex flex-col justify-between gap-4 border-b border-app-line/[0.08] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.15em] text-app-accent-text">
            [ Teacher Panel · Open access during design phase ]
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-[-0.03em] text-app-heading">
            Interactive activities
          </h1>
          <p className="mt-1.5 font-mono text-xs text-app-ink/55">
            {db.activities.length} activit{db.activities.length === 1 ? 'y' : 'ies'} ·{' '}
            {publishedCount} published ·{' '}
            {db.videos.length} video{db.videos.length === 1 ? '' : 's'} in catalog
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/admin/videos"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-[4px] border border-app-line/[0.14] bg-app-surface px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-ink transition-colors hover:border-app-line/30 hover:bg-app-line/[0.05] whitespace-nowrap shrink-0"
          >
            <Film className="h-3.5 w-3.5 text-app-ink/65" aria-hidden="true" />
            Video library
          </Link>
          <Link
            href="/admin/activities/new"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-[4px] bg-app-accent px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-app-accent-ink transition-colors hover:bg-app-accent-hover whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New activity
          </Link>
        </div>
      </header>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div
          className="inline-flex items-center gap-1 rounded-[4px] border border-app-line/[0.1] bg-app-surface p-1"
          role="tablist"
          aria-label="Filter activities"
        >
          {[
            { id: 'all', label: 'All' },
            { id: 'published', label: 'Published' },
            { id: 'draft', label: 'Drafts' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id as 'all' | 'published' | 'draft')}
              className={`rounded-[3px] px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-app-accent text-app-accent-ink'
                  : 'text-app-ink/60 hover:text-app-heading'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {(dbError || actionError) && (
        <div
          className="mb-5 flex items-start justify-between gap-3 rounded-lg border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs text-[color:var(--theme-status-danger)]"
          role="alert"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{actionError || dbError}</span>
          </div>
          {actionError && (
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] underline shrink-0"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-app-line/[0.08] bg-app-surface">
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 p-12 font-mono text-xs tracking-[0.05em] text-app-ink/50">
            <Loader2 className="h-4 w-4 animate-spin text-app-accent-text" aria-hidden="true" />
            Loading activities
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center font-mono text-xs leading-relaxed tracking-[0.04em] text-app-ink/50">
            {db.activities.length === 0
              ? 'No activities yet. Upload a video in the Video library and click New activity to create your first lesson.'
              : 'No activities match this filter.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-app-line/[0.08] bg-app-bg/60 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-app-ink/50">
                  <th className="px-5 py-3.5">Activity &amp; shareable route</th>
                  <th className="px-5 py-3.5">Source video (ImageKit)</th>
                  <th className="px-5 py-3.5">Pauses</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-app-line/[0.08]">
                {filtered.map((activity) => {
                  const video = db.videos.find((v) => v.id === activity.video_id);
                  const cpCount = getActivityCheckpointCount(db, activity.id);
                  const qCount = getActivityQuestionCount(db, activity.id);
                  const isCopied = copiedId === activity.id;
                  const confirming = confirmDeleteId === activity.id;

                  return (
                    <tr key={activity.id} className="align-middle transition-colors hover:bg-app-line/[0.03]">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-app-heading">{activity.title}</p>
                        <p className="mt-0.5 font-mono text-xs text-app-ink/50">
                          /activity/{activity.slug}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <p className="font-medium text-app-ink/85">
                          {video ? video.title : 'Deleted video'}
                        </p>
                        {video && (
                          <p className="mt-0.5 font-mono text-xs tabular-nums text-app-ink/50">
                            {formatTimestamp(video.duration_seconds)}
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-4 font-mono text-xs tabular-nums text-app-ink/70">
                        {cpCount} · {qCount} q.
                      </td>

                      <td className="px-5 py-4">
                        <button
                          type="button"
                          onClick={async () => {
                            setActionError(null);
                            const res = await togglePublished(activity.id);
                            if (!res.ok) setActionError(res.error);
                          }}
                          className={`font-mono text-[11px] font-bold uppercase tracking-[0.08em] underline decoration-dotted underline-offset-4 transition-colors whitespace-nowrap ${
                            activity.is_published
                              ? 'text-[color:var(--theme-status-ok)] hover:opacity-80'
                              : 'text-app-ink/55 hover:text-app-heading'
                          }`}
                        >
                          {activity.is_published ? 'Published' : 'Draft'}
                        </button>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopyLink(activity.id, activity.slug)}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[4px] border border-app-line/[0.12] bg-app-bg px-2.5 text-xs font-medium text-app-ink/80 transition-colors hover:border-app-line/30 hover:text-app-heading whitespace-nowrap shrink-0"
                          >
                            {isCopied ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-[color:var(--theme-status-ok)]" aria-hidden="true" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                Copy link
                              </>
                            )}
                          </button>

                          <Link
                            href={`/activity/${activity.slug}`}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[4px] border border-app-line/[0.12] bg-app-bg px-2.5 text-xs font-medium text-app-ink/80 transition-colors hover:border-app-line/30 hover:text-app-heading whitespace-nowrap shrink-0"
                            title="Open student view"
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            Open
                          </Link>

                          <Link
                            href={`/admin/activities/${activity.id}/edit`}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[4px] border border-app-line/[0.12] bg-app-bg px-2.5 text-xs font-medium text-app-ink/80 transition-colors hover:border-app-accent/60 hover:text-app-accent-text whitespace-nowrap shrink-0"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </Link>

                          {confirming ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  setActionError(null);
                                  const res = await deleteActivity(activity.id);
                                  if (!res.ok) setActionError(res.error);
                                  setConfirmDeleteId(null);
                                }}
                                className="inline-flex min-h-[34px] items-center rounded-[4px] bg-red-600 px-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-white hover:bg-red-500 whitespace-nowrap shrink-0"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="inline-flex min-h-[34px] items-center rounded-[4px] px-2 text-xs font-medium text-app-ink/60 hover:text-app-heading whitespace-nowrap shrink-0"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(activity.id)}
                              className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-[4px] border border-app-line/[0.12] bg-app-bg text-app-ink/55 transition-colors hover:border-red-500/40 hover:text-[color:var(--theme-status-danger)]"
                              aria-label={`Delete ${activity.title}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
