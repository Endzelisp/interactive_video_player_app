'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useDatabase } from '@/components/providers/DatabaseProvider';
import { buildActivityBundle } from '@/data/store';
import {
  QUESTION_TYPE_LABELS,
  TRUE_FALSE_OPTIONS,
  type CheckpointQuestionRow,
  type CheckpointWithQuestions,
  type QuestionOption,
  type QuestionType,
} from '@/types/database';
import { formatDurationLabel } from '@/components/ui/DurationLabel';
import { formatTimestamp, generateId } from '@/utils/media';
import { InteractiveVideoPlayer } from '@/components/player/InteractiveVideoPlayer';
import { MarkdownImportModal } from '@/components/modals/MarkdownImportModal';
import type { ImportedCheckpointDraft } from '@/utils/markdownImport';

interface DraftQuestion extends Omit<CheckpointQuestionRow, 'checkpoint_id'> {}

interface DraftCheckpoint {
  id: string;
  timestamp_seconds: number;
  questions: DraftQuestion[];
}

const LANGUAGE_OPTIONS = ['English', 'Russian', 'Spanish'] as const;
const LEVEL_OPTIONS = ['A1', 'A1+', 'A2', 'A2+', 'B1', 'B1+', 'B2', 'B2+', 'C1'] as const;

function normalizeLanguage(value?: string | null): string {
  if (value && (LANGUAGE_OPTIONS as readonly string[]).includes(value)) {
    return value;
  }
  return LANGUAGE_OPTIONS[0];
}

function normalizeLevel(value?: string | null): string {
  if (value && (LEVEL_OPTIONS as readonly string[]).includes(value)) {
    return value;
  }
  return 'B1';
}

interface ActivityBuilderViewProps {
  activityId?: string;
  preselectedVideoId?: string;
}

function createEmptyQuestion(type: QuestionType = 'single_choice'): DraftQuestion {
  if (type === 'true_false') {
    return {
      id: generateId('q'),
      question_type: 'true_false',
      prompt: '',
      options_json: TRUE_FALSE_OPTIONS.map((o) => ({ ...o })),
      correct_answer_json: { optionId: 'true' },
      explanation: '',
    };
  }
  const optA: QuestionOption = { id: generateId('opt'), label: 'Option 1' };
  const optB: QuestionOption = { id: generateId('opt'), label: 'Option 2' };
  return {
    id: generateId('q'),
    question_type: type,
    prompt: '',
    options_json: [optA, optB],
    correct_answer_json:
      type === 'multiple_choice' ? { optionIds: [optA.id] } : { optionId: optA.id },
    explanation: '',
  };
}

export function ActivityBuilderView({
  activityId,
  preselectedVideoId,
}: ActivityBuilderViewProps) {
  const { db, isLoading, dbError, saveActivity } = useDatabase();

  const existingBundle = useMemo(() => {
    if (!activityId) return null;
    const found = db.activities.find((a) => a.id === activityId);
    if (!found) return null;
    return buildActivityBundle(db, found);
  }, [activityId, db]);

  const initialVideoId =
    existingBundle?.video.id ||
    (preselectedVideoId && db.videos.some((v) => v.id === preselectedVideoId)
      ? preselectedVideoId
      : db.videos[0]?.id || '');

  const [initializedFor, setInitializedFor] = useState<string>(activityId || 'new');
  const [title, setTitle] = useState(existingBundle?.activity.title || '');
  const [description, setDescription] = useState(
    existingBundle?.activity.description || '',
  );
  const [language, setLanguage] = useState(() =>
    normalizeLanguage(
      existingBundle?.activity.language ||
        db.videos.find((v) => v.id === initialVideoId)?.language,
    ),
  );
  const [level, setLevel] = useState(() =>
    normalizeLevel(
      existingBundle?.activity.level ||
        db.videos.find((v) => v.id === initialVideoId)?.level,
    ),
  );
  const [videoId, setVideoId] = useState(initialVideoId);
  const [isPublished, setIsPublished] = useState(
    existingBundle ? existingBundle.activity.is_published : true,
  );

  const [checkpoints, setCheckpoints] = useState<DraftCheckpoint[]>(() => {
    if (existingBundle) {
      return existingBundle.checkpoints.map((cp) => ({
        id: cp.id,
        timestamp_seconds: cp.timestamp_seconds,
        questions: cp.questions.map((q) => ({
          id: q.id,
          question_type: q.question_type,
          prompt: q.prompt,
          options_json: q.options_json.map((o) => ({ ...o })),
          correct_answer_json:
            'optionIds' in q.correct_answer_json
              ? { optionIds: [...q.correct_answer_json.optionIds] }
              : { optionId: q.correct_answer_json.optionId },
          explanation: q.explanation || '',
        })),
      }));
    }
    return [];
  });

  const [selectedCheckpointId, setSelectedCheckpointId] = useState<string | null>(
    existingBundle?.checkpoints[0]?.id || null,
  );
  const [selectedQuestionIdx, setSelectedQuestionIdx] = useState(0);
  const [currentPlayhead, setCurrentPlayhead] = useState(0);
  const [seekRequest, setSeekRequest] = useState<{
    id: number;
    seconds: number;
    openOverlay?: boolean;
  } | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [savedSlug, setSavedSlug] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  // Sync default video once Supabase catalog finishes loading for new activities
  useEffect(() => {
    if (activityId || videoId || db.videos.length === 0) return;
    const preferred =
      preselectedVideoId && db.videos.some((v) => v.id === preselectedVideoId)
        ? db.videos.find((v) => v.id === preselectedVideoId)
        : db.videos[0];
    if (preferred) {
      setVideoId(preferred.id);
      if (preferred.language) setLanguage(normalizeLanguage(preferred.language));
      if (preferred.level) setLevel(normalizeLevel(preferred.level));
    }
  }, [activityId, db.videos, preselectedVideoId, videoId]);

  // Sync when Supabase catalog finishes loading an existing activity
  useEffect(() => {
    if (activityId && existingBundle && initializedFor !== `hydrated-${activityId}`) {
      setTitle(existingBundle.activity.title);
      setDescription(existingBundle.activity.description || '');
      setLanguage(normalizeLanguage(existingBundle.activity.language));
      setLevel(normalizeLevel(existingBundle.activity.level));
      setVideoId(existingBundle.video.id);
      setIsPublished(existingBundle.activity.is_published);
      setCheckpoints(
        existingBundle.checkpoints.map((cp) => ({
          id: cp.id,
          timestamp_seconds: cp.timestamp_seconds,
          questions: cp.questions.map((q) => ({
            id: q.id,
            question_type: q.question_type,
            prompt: q.prompt,
            options_json: q.options_json.map((o) => ({ ...o })),
            correct_answer_json:
              'optionIds' in q.correct_answer_json
                ? { optionIds: [...q.correct_answer_json.optionIds] }
                : { optionId: q.correct_answer_json.optionId },
            explanation: q.explanation || '',
          })),
        })),
      );
      setSelectedCheckpointId(existingBundle.checkpoints[0]?.id || null);
      setInitializedFor(`hydrated-${activityId}`);
    }
  }, [activityId, existingBundle, initializedFor]);

  const selectedVideo = db.videos.find((v) => v.id === videoId) || null;

  const selectedCheckpoint =
    checkpoints.find((cp) => cp.id === selectedCheckpointId) || null;
  const activeQuestion =
    selectedCheckpoint?.questions[selectedQuestionIdx] ||
    selectedCheckpoint?.questions[0] ||
    null;

  const previewCheckpoints: CheckpointWithQuestions[] = useMemo(
    () =>
      checkpoints
        .toSorted((a, b) => a.timestamp_seconds - b.timestamp_seconds)
        .map((cp, idx) => ({
          id: cp.id,
          activity_id: activityId || 'draft',
          timestamp_seconds: cp.timestamp_seconds,
          order_index: idx,
          questions: cp.questions.map((q) => ({
            ...q,
            checkpoint_id: cp.id,
          })),
        })),
    [activityId, checkpoints],
  );

  const handleAddCheckpointAtCurrent = () => {
    setError(null);
    const rounded = Math.round(currentPlayhead);
    const existing = checkpoints.find(
      (cp) => Math.abs(cp.timestamp_seconds - rounded) < 0.5,
    );
    if (existing) {
      setSelectedCheckpointId(existing.id);
      setSelectedQuestionIdx(0);
      setError(
        `A pause already exists at ${formatTimestamp(existing.timestamp_seconds)}. You can add another question inside it.`,
      );
      return;
    }

    const newCp: DraftCheckpoint = {
      id: generateId('cp'),
      timestamp_seconds: rounded,
      questions: [createEmptyQuestion('single_choice')],
    };

    setCheckpoints((prev) =>
      [...prev, newCp].sort((a, b) => a.timestamp_seconds - b.timestamp_seconds),
    );
    setSelectedCheckpointId(newCp.id);
    setSelectedQuestionIdx(0);
  };

  const handleDeleteCheckpoint = (cpId: string) => {
    const remaining = checkpoints.filter((cp) => cp.id !== cpId);
    setCheckpoints(remaining);
    if (selectedCheckpointId === cpId) {
      setSelectedCheckpointId(remaining[0]?.id || null);
      setSelectedQuestionIdx(0);
    }
  };

  const handleTimestampChange = (cpId: string, rawSeconds: string) => {
    const maxSec = selectedVideo?.duration_seconds || 3600;
    const value = Math.max(0, Math.min(maxSec, Number.parseFloat(rawSeconds) || 0));
    setCheckpoints((prev) =>
      prev
        .map((cp) => (cp.id === cpId ? { ...cp, timestamp_seconds: value } : cp))
        .sort((a, b) => a.timestamp_seconds - b.timestamp_seconds),
    );
  };

  const updateActiveQuestion = (updater: (q: DraftQuestion) => DraftQuestion) => {
    if (!selectedCheckpoint || !activeQuestion) return;
    setCheckpoints((prev) =>
      prev.map((cp) =>
        cp.id === selectedCheckpoint.id
          ? {
              ...cp,
              questions: cp.questions.map((q) =>
                q.id === activeQuestion.id ? updater(q) : q,
              ),
            }
          : cp,
      ),
    );
  };

  const handleChangeQuestionType = (nextType: QuestionType) => {
    updateActiveQuestion((q) => {
      if (nextType === 'true_false') {
        return {
          ...q,
          question_type: 'true_false',
          options_json: TRUE_FALSE_OPTIONS.map((o) => ({ ...o })),
          correct_answer_json: { optionId: 'true' },
        };
      }
      const nextOptions =
        q.question_type === 'true_false' || q.options_json.length < 2
          ? [
              { id: generateId('opt'), label: 'Option 1' },
              { id: generateId('opt'), label: 'Option 2' },
            ]
          : q.options_json;
      return {
        ...q,
        question_type: nextType,
        options_json: nextOptions,
        correct_answer_json:
          nextType === 'multiple_choice'
            ? { optionIds: [nextOptions[0].id] }
            : { optionId: nextOptions[0].id },
      };
    });
  };

  const handleAddOption = () => {
    updateActiveQuestion((q) => ({
      ...q,
      options_json: [
        ...q.options_json,
        { id: generateId('opt'), label: `Option ${q.options_json.length + 1}` },
      ],
    }));
  };

  const handleRemoveOption = (optionId: string) => {
    updateActiveQuestion((q) => {
      if (q.options_json.length <= 2) return q;
      const nextOptions = q.options_json.filter((o) => o.id !== optionId);
      if (q.question_type === 'multiple_choice') {
        const currentIds =
          'optionIds' in q.correct_answer_json ? q.correct_answer_json.optionIds : [];
        const filteredIds = currentIds.filter((id) => id !== optionId);
        return {
          ...q,
          options_json: nextOptions,
          correct_answer_json: {
            optionIds: filteredIds.length > 0 ? filteredIds : [nextOptions[0].id],
          },
        };
      }
      const currentId =
        'optionId' in q.correct_answer_json ? q.correct_answer_json.optionId : '';
      return {
        ...q,
        options_json: nextOptions,
        correct_answer_json: {
          optionId: currentId === optionId ? nextOptions[0].id : currentId,
        },
      };
    });
  };

  const handleAddQuestionToCheckpoint = () => {
    if (!selectedCheckpoint) return;
    const newQ = createEmptyQuestion('single_choice');
    const nextIdx = selectedCheckpoint.questions.length;
    setCheckpoints((prev) =>
      prev.map((cp) =>
        cp.id === selectedCheckpoint.id
          ? { ...cp, questions: [...cp.questions, newQ] }
          : cp,
      ),
    );
    setSelectedQuestionIdx(nextIdx);
  };

  const handleDeleteActiveQuestion = () => {
    if (!selectedCheckpoint || selectedCheckpoint.questions.length <= 1 || !activeQuestion) {
      return;
    }
    setCheckpoints((prev) =>
      prev.map((cp) =>
        cp.id === selectedCheckpoint.id
          ? {
              ...cp,
              questions: cp.questions.filter((q) => q.id !== activeQuestion.id),
            }
          : cp,
      ),
    );
    setSelectedQuestionIdx(0);
  };

  const handleImportCheckpoints = (
    imported: ImportedCheckpointDraft[],
    mode: 'merge' | 'replace',
    importedQuestionCount: number,
  ) => {
    setError(null);
    setSavedSlug(null);

    if (mode === 'replace' || checkpoints.length === 0) {
      setCheckpoints(imported);
    } else {
      const merged = checkpoints.map((cp) => ({
        ...cp,
        questions: [...cp.questions],
      }));
      for (const nextCp of imported) {
        const match = merged.find(
          (existing) =>
            Math.abs(existing.timestamp_seconds - nextCp.timestamp_seconds) < 0.01,
        );
        if (match) {
          match.questions.push(...nextCp.questions);
        } else {
          merged.push(nextCp);
        }
      }
      merged.sort((a, b) => a.timestamp_seconds - b.timestamp_seconds);
      setCheckpoints(merged);
    }

    if (imported[0]) {
      setSelectedCheckpointId(imported[0].id);
      setSelectedQuestionIdx(0);
    }

    const actionWord = mode === 'replace' || checkpoints.length === 0 ? 'Loaded' : 'Added';
    setImportNotice(
      `${actionWord} ${importedQuestionCount} question${importedQuestionCount === 1 ? '' : 's'} across ${imported.length} pause${imported.length === 1 ? '' : 's'}. Review them on the timeline and click Save activity when ready.`,
    );
  };

  const handleSave = async () => {
    setError(null);
    setSavedSlug(null);
    setImportNotice(null);

    if (!title.trim()) {
      setError('Please enter a title for this activity.');
      return;
    }
    if (!selectedVideo) {
      setError('Please choose a video from the reusable ImageKit library.');
      return;
    }
    if (checkpoints.length === 0) {
      setError('Add at least one pause on the video timeline.');
      return;
    }

    for (const cp of checkpoints) {
      for (const q of cp.questions) {
        if (!q.prompt.trim()) {
          setSelectedCheckpointId(cp.id);
          setError(
            `Please enter the question prompt for the pause at ${formatTimestamp(cp.timestamp_seconds)}.`,
          );
          return;
        }
        if (q.question_type !== 'true_false') {
          if (q.options_json.some((o) => !o.label.trim())) {
            setSelectedCheckpointId(cp.id);
            setError(
              `All options must have text for the pause at ${formatTimestamp(cp.timestamp_seconds)}.`,
            );
            return;
          }
          if (
            q.question_type === 'multiple_choice' &&
            (!('optionIds' in q.correct_answer_json) ||
              q.correct_answer_json.optionIds.length === 0)
          ) {
            setSelectedCheckpointId(cp.id);
            setError(
              `Select at least one correct answer for the pause at ${formatTimestamp(cp.timestamp_seconds)}.`,
            );
            return;
          }
        }
      }
    }

    setIsSaving(true);
    try {
      const result = await saveActivity({
        id: existingBundle?.activity.id,
        title,
        video_id: selectedVideo.id,
        description: description || null,
        language: language || null,
        level: level || null,
        is_published: isPublished,
        checkpoints,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      setSavedSlug(result.activity.slug);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopySavedLink = async () => {
    if (!savedSlug) return;
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/activity/${savedSlug}`,
      );
    } catch {
      // Ignore if clipboard is unavailable
    }
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  if (activityId && isLoading && !existingBundle) {
    return (
      <main className="mx-auto flex max-w-3xl items-center justify-center gap-2 px-6 py-24 font-mono text-xs tracking-[0.05em] text-app-ink/50">
        <Loader2 className="h-4 w-4 animate-spin text-app-accent-text" aria-hidden="true" />
        Loading activity from Supabase...
      </main>
    );
  }

  if (activityId && !existingBundle) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-20 text-center">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.15em] text-app-accent-text">
          [ Not Found ]
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-[-0.03em] text-app-heading">
          Activity not found
        </h1>
        {dbError && (
          <p className="mt-3 text-sm text-[color:var(--theme-status-danger)]">{dbError}</p>
        )}
        <Link
          href="/admin"
          className="mt-6 inline-flex min-h-[40px] items-center rounded-[4px] bg-app-accent px-5 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-app-accent-ink transition-colors hover:bg-app-accent-hover"
        >
          Back to teacher panel
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-6 py-8 sm:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-app-line/[0.08] pb-5">
        <div className="flex flex-col gap-1.5">
          <Link
            href="/admin"
            className="inline-flex w-fit items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-ink/60 transition-colors hover:text-app-heading"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Teacher Panel
          </Link>
          <h1 className="font-display text-2xl font-bold tracking-[-0.03em] text-app-heading sm:text-3xl">
            {existingBundle ? 'Edit activity' : 'New interactive activity'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {savedSlug && (
            <Link
              href={`/activity/${savedSlug}`}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-[4px] border border-app-line/[0.14] bg-app-surface px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-ink transition-colors hover:border-app-line/30 hover:bg-app-line/[0.05] whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Open student view
            </Link>
          )}
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={isSaving}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-[4px] bg-app-accent px-5 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-app-accent-ink transition-colors hover:bg-app-accent-hover disabled:cursor-not-allowed disabled:opacity-70 whitespace-nowrap shrink-0"
          >
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {isSaving ? 'Saving...' : 'Save activity'}
          </button>
        </div>
      </div>

      {(error || dbError) && (
        <div
          className="mb-6 flex items-start gap-2.5 rounded-lg border border-red-500/35 bg-red-500/10 px-4 py-3 text-sm text-[color:var(--theme-status-danger)]"
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error || dbError}</span>
        </div>
      )}

      {savedSlug && (
        <div
          className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-[color:var(--theme-status-ok)]"
          role="status"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Activity saved. Public link:{' '}
              <span className="font-mono text-xs font-medium text-app-heading">
                /activity/{savedSlug}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopySavedLink}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[4px] border border-emerald-500/40 bg-app-bg px-3 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[color:var(--theme-status-ok)] transition-colors hover:bg-emerald-500/15 whitespace-nowrap shrink-0"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy link
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {importNotice && (
        <div
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-app-accent/35 bg-app-accent/10 px-4 py-3 text-sm text-app-heading"
          role="status"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-app-accent-text" aria-hidden="true" />
            <span>{importNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setImportNotice(null)}
            className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-app-accent-text underline decoration-dotted underline-offset-4 hover:opacity-80 whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        <section className="flex flex-col gap-5 lg:col-span-7">
          <div className="flex flex-col gap-3 rounded-xl border border-app-line/[0.08] bg-app-surface p-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-1 flex-col gap-1.5">
              <label
                htmlFor="video-select"
                className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-ink/70"
              >
                Source video from library
              </label>
              <select
                id="video-select"
                value={videoId}
                onChange={(e) => {
                  setVideoId(e.target.value);
                  const chosen = db.videos.find((v) => v.id === e.target.value);
                  if (chosen) {
                    if (!language && chosen.language) {
                      setLanguage(normalizeLanguage(chosen.language));
                    }
                    if (!level && chosen.level) {
                      setLevel(normalizeLevel(chosen.level));
                    }
                  }
                }}
                className="min-h-[42px] rounded-[4px] border border-app-line/[0.14] bg-app-bg px-3 text-sm text-app-ink focus:border-app-accent focus:outline-none focus:ring-2 focus:ring-app-accent/20"
              >
                {db.videos.map((v) => (
                  <option key={v.id} value={v.id} className="bg-app-surface text-app-ink">
                    {v.title} ({formatDurationLabel(v.duration_seconds)})
                  </option>
                ))}
              </select>
            </div>
            <Link
              href="/admin/videos"
              className="inline-flex min-h-[42px] items-center justify-center rounded-[4px] border border-app-line/[0.14] bg-app-bg px-4 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-app-ink transition-colors hover:border-app-line/30 hover:bg-app-line/[0.05] whitespace-nowrap shrink-0"
            >
              Upload new video
            </Link>
          </div>

          {selectedVideo ? (
            <>
              <InteractiveVideoPlayer
                video={selectedVideo}
                checkpoints={previewCheckpoints}
                mode="builder"
                autoPauseEnabled={false}
                onTimeUpdate={setCurrentPlayhead}
                externalSeekRequest={seekRequest}
              />

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-app-line/[0.08] bg-app-surface px-4 py-3">
                <p className="text-xs text-app-ink/60">
                  Pause on the exact second or import questions from a Markdown file.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsImportOpen(true)}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-[4px] border border-app-line/[0.14] bg-app-bg px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-app-ink transition-colors hover:border-app-line/30 hover:text-app-heading whitespace-nowrap shrink-0"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    Import Markdown
                  </button>
                  <button
                    type="button"
                    onClick={handleAddCheckpointAtCurrent}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-[4px] bg-app-accent px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-accent-ink transition-colors hover:bg-app-accent-hover whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add pause at{' '}
                    <span className="tabular-nums">
                      {formatTimestamp(currentPlayhead)}
                    </span>
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-app-line/[0.18] bg-app-surface p-10 text-center font-mono text-xs leading-relaxed text-app-ink/55">
              <p>
                No videos in your library yet. Visit the{' '}
                <Link
                  href="/admin/videos"
                  className="font-bold text-app-accent-text underline underline-offset-4"
                >
                  video library
                </Link>{' '}
                to upload your first video.
              </p>
              <button
                type="button"
                onClick={() => setIsImportOpen(true)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-[4px] border border-app-line/[0.14] bg-app-bg px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-app-ink transition-colors hover:border-app-line/30 hover:text-app-heading whitespace-nowrap shrink-0"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Import Markdown
              </button>
            </div>
          )}

          <div className="rounded-xl border border-app-line/[0.08] bg-app-surface p-5">
            <div className="mb-3 flex items-baseline justify-between gap-3 border-b border-app-line/[0.08] pb-3">
              <h2 className="font-display text-sm font-semibold text-app-heading">
                Saved pauses
              </h2>
              <span className="font-mono text-xs font-bold tabular-nums text-app-accent-text">
                {checkpoints.length}
              </span>
            </div>

            {checkpoints.length === 0 ? (
              <p className="py-4 font-mono text-xs text-app-ink/50">
                No pauses yet. Play the video and click &ldquo;Add pause&rdquo; at the exact second you want.
              </p>
            ) : (
              <ul className="flex flex-col divide-y divide-app-line/[0.08]">
                {checkpoints.map((cp, idx) => {
                  const isSelected = cp.id === selectedCheckpointId;
                  return (
                    <li
                      key={cp.id}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-lg px-3 py-2.5 transition-colors ${
                        isSelected ? 'bg-app-accent/10' : 'hover:bg-app-line/[0.04]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCheckpointId(cp.id);
                          setSelectedQuestionIdx(0);
                        }}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <span className="font-mono text-xs font-bold tabular-nums text-app-accent-text shrink-0">
                          {formatTimestamp(cp.timestamp_seconds)}
                        </span>
                        <span className="truncate text-sm font-medium text-app-heading">
                          {cp.questions[0]?.prompt.trim() || `Pause ${idx + 1} (no prompt yet)`}
                        </span>
                        <span className="hidden font-mono text-[11px] text-app-ink/50 sm:inline whitespace-nowrap shrink-0">
                          {cp.questions.length} q.
                        </span>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="number"
                          min={0}
                          max={Math.round(selectedVideo?.duration_seconds || 3600)}
                          value={Math.round(cp.timestamp_seconds)}
                          onChange={(e) => handleTimestampChange(cp.id, e.target.value)}
                          aria-label={`Timestamp in seconds for pause ${idx + 1}`}
                          className="h-8 w-16 rounded-[4px] border border-app-line/[0.14] bg-app-bg px-2 font-mono text-xs tabular-nums text-app-ink focus:border-app-accent focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCheckpointId(cp.id);
                            setSeekRequest({
                              id: Date.now(),
                              seconds: cp.timestamp_seconds,
                              openOverlay: true,
                            });
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-[4px] border border-app-line/[0.12] bg-app-bg px-2.5 text-xs font-medium text-app-ink/80 transition-colors hover:border-app-line/30 hover:text-app-heading whitespace-nowrap"
                          title="Preview blurred overlay"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCheckpoint(cp.id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-app-line/[0.12] bg-app-bg text-app-ink/55 transition-colors hover:border-red-500/40 hover:text-[color:var(--theme-status-danger)]"
                          aria-label={`Delete pause ${idx + 1}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        <aside className="flex flex-col gap-6 lg:col-span-5">
          <section className="flex flex-col gap-4 rounded-xl border border-app-line/[0.08] bg-app-surface p-5">
            <h2 className="border-b border-app-line/[0.08] pb-2.5 font-display text-sm font-semibold text-app-heading">
              Activity details
            </h2>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="act-title" className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-ink/70">
                Title
              </label>
              <input
                id="act-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Making Polite Requests at a Café"
                className="min-h-[42px] rounded-[4px] border border-app-line/[0.14] bg-app-bg px-3 text-sm text-app-ink placeholder:text-app-ink/35 focus:border-app-accent focus:outline-none focus:ring-2 focus:ring-app-accent/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="act-lang" className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-ink/70">
                  Language
                </label>
                <select
                  id="act-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="min-h-[40px] rounded-[4px] border border-app-line/[0.14] bg-app-bg px-3 text-sm text-app-ink focus:border-app-accent focus:outline-none focus:ring-2 focus:ring-app-accent/20"
                >
                  {LANGUAGE_OPTIONS.map((option) => (
                    <option key={option} value={option} className="bg-app-surface text-app-ink">
                      {option}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="act-level" className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-ink/70">
                  Level
                </label>
                <select
                  id="act-level"
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  className="min-h-[40px] rounded-[4px] border border-app-line/[0.14] bg-app-bg px-3 text-sm text-app-ink focus:border-app-accent focus:outline-none focus:ring-2 focus:ring-app-accent/20"
                >
                  {LEVEL_OPTIONS.map((option) => (
                    <option key={option} value={option} className="bg-app-surface text-app-ink">
                      {option}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="act-desc" className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-ink/70">
                Short summary or instructions
              </label>
              <textarea
                id="act-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What students will practice during the video."
                className="rounded-[4px] border border-app-line/[0.14] bg-app-bg px-3 py-2 text-sm text-app-ink placeholder:text-app-ink/35 focus:border-app-accent focus:outline-none"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-app-ink/80">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="h-4 w-4 rounded border-app-line/25 bg-app-bg accent-app-accent"
              />
              Publish in the public catalog and allow direct link access
            </label>
          </section>

          <section className="flex flex-col gap-4 rounded-xl border border-app-line/[0.08] bg-app-surface p-5">
            <div className="flex items-center justify-between gap-2 border-b border-app-line/[0.08] pb-2.5">
              <h2 className="font-display text-sm font-semibold text-app-heading">
                {selectedCheckpoint
                  ? `Question · Pause ${formatTimestamp(selectedCheckpoint.timestamp_seconds)}`
                  : 'Question editor'}
              </h2>
              {selectedCheckpoint && (
                <button
                  type="button"
                  onClick={handleAddQuestionToCheckpoint}
                  className="inline-flex items-center gap-1 font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-app-accent-text hover:opacity-75 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add question
                </button>
              )}
            </div>

            {!selectedCheckpoint || !activeQuestion ? (
              <p className="py-4 font-mono text-xs text-app-ink/50">
                Select a pause from the list or add a new one from the player.
              </p>
            ) : (
              <div className="flex flex-col gap-4">
                {selectedCheckpoint.questions.length > 1 && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1 rounded-[4px] border border-app-line/[0.1] bg-app-bg p-1">
                      {selectedCheckpoint.questions.map((q, idx) => (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setSelectedQuestionIdx(idx)}
                          className={`rounded-[3px] px-2.5 py-1 font-mono text-[11px] font-bold transition-colors ${
                            idx === selectedQuestionIdx
                              ? 'bg-app-accent text-app-accent-ink'
                              : 'text-app-ink/60 hover:text-app-heading'
                          }`}
                        >
                          Q{idx + 1}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={handleDeleteActiveQuestion}
                      className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[color:var(--theme-status-danger)] hover:underline"
                    >
                      Remove question
                    </button>
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-ink/70">
                    Question type
                  </span>
                  <div className="grid grid-cols-3 gap-1 rounded-[4px] border border-app-line/[0.1] bg-app-bg p-1">
                    {(['true_false', 'single_choice', 'multiple_choice'] as QuestionType[]).map(
                      (type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => handleChangeQuestionType(type)}
                          className={`rounded-[3px] px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                            activeQuestion.question_type === type
                              ? 'bg-app-accent text-app-accent-ink'
                              : 'text-app-ink/60 hover:text-app-heading'
                          }`}
                        >
                          {QUESTION_TYPE_LABELS[type]}
                        </button>
                      ),
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="q-prompt"
                    className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-ink/70"
                  >
                    Prompt
                  </label>
                  <textarea
                    id="q-prompt"
                    rows={2}
                    value={activeQuestion.prompt}
                    onChange={(e) =>
                      updateActiveQuestion((q) => ({ ...q, prompt: e.target.value }))
                    }
                    placeholder="Write the question students will see when the video pauses."
                    className="rounded-[4px] border border-app-line/[0.14] bg-app-bg px-3 py-2 text-sm text-app-ink placeholder:text-app-ink/35 focus:border-app-accent focus:outline-none"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-ink/70">
                      {activeQuestion.question_type === 'multiple_choice'
                        ? 'Options (check all correct)'
                        : 'Options (mark the correct one)'}
                    </span>
                    {activeQuestion.question_type !== 'true_false' && (
                      <button
                        type="button"
                        onClick={handleAddOption}
                        className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-app-accent-text hover:underline"
                      >
                        + Add option
                      </button>
                    )}
                  </div>

                  <div className="flex flex-col gap-2">
                    {activeQuestion.options_json.map((option) => {
                      const isChecked =
                        activeQuestion.question_type === 'multiple_choice'
                          ? 'optionIds' in activeQuestion.correct_answer_json &&
                            activeQuestion.correct_answer_json.optionIds.includes(option.id)
                          : 'optionId' in activeQuestion.correct_answer_json &&
                            activeQuestion.correct_answer_json.optionId === option.id;

                      const toggleCorrect = () => {
                        updateActiveQuestion((q) => {
                          if (q.question_type === 'multiple_choice') {
                            const prevIds =
                              'optionIds' in q.correct_answer_json
                                ? q.correct_answer_json.optionIds
                                : [];
                            const nextIds = prevIds.includes(option.id)
                              ? prevIds.filter((id) => id !== option.id)
                              : [...prevIds, option.id];
                            return { ...q, correct_answer_json: { optionIds: nextIds } };
                          }
                          return { ...q, correct_answer_json: { optionId: option.id } };
                        });
                      };

                      return (
                        <div key={option.id} className="flex items-center gap-2">
                          <input
                            type={
                              activeQuestion.question_type === 'multiple_choice'
                                ? 'checkbox'
                                : 'radio'
                            }
                            name={`correct-${activeQuestion.id}`}
                            checked={isChecked}
                            onChange={toggleCorrect}
                            aria-label={`Mark "${option.label}" as correct`}
                            className="h-4 w-4 shrink-0 accent-app-accent"
                          />
                          <input
                            type="text"
                            value={option.label}
                            disabled={activeQuestion.question_type === 'true_false'}
                            onChange={(e) =>
                              updateActiveQuestion((q) => ({
                                ...q,
                                options_json: q.options_json.map((o) =>
                                  o.id === option.id
                                    ? { ...o, label: e.target.value }
                                    : o,
                                ),
                              }))
                            }
                            className="min-h-[38px] flex-1 rounded-[4px] border border-app-line/[0.14] bg-app-bg px-3 text-sm text-app-ink disabled:bg-app-line/[0.04] disabled:text-app-ink/60 focus:border-app-accent focus:outline-none"
                          />
                          {activeQuestion.question_type !== 'true_false' &&
                            activeQuestion.options_json.length > 2 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveOption(option.id)}
                                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] text-app-ink/50 transition-colors hover:bg-red-500/10 hover:text-[color:var(--theme-status-danger)]"
                                aria-label="Remove option"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="q-explanation"
                    className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-ink/70"
                  >
                    Student explanation (optional)
                  </label>
                  <textarea
                    id="q-explanation"
                    rows={2}
                    value={activeQuestion.explanation || ''}
                    onChange={(e) =>
                      updateActiveQuestion((q) => ({
                        ...q,
                        explanation: e.target.value,
                      }))
                    }
                    placeholder="Short feedback shown after checking the answer."
                    className="rounded-[4px] border border-app-line/[0.14] bg-app-bg px-3 py-2 text-sm text-app-ink placeholder:text-app-ink/35 focus:border-app-accent focus:outline-none"
                  />
                </div>
              </div>
            )}
          </section>
        </aside>
      </div>

      <MarkdownImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        existingCheckpointCount={checkpoints.length}
        videoTitle={selectedVideo?.title}
        videoDurationSeconds={selectedVideo?.duration_seconds}
        onImport={handleImportCheckpoints}
      />
    </main>
  );
}
