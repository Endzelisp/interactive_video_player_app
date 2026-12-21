'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Link as LinkIcon,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useDatabase } from '@/components/providers/DatabaseProvider';
import {
  getVideoUsageCount,
  hasSessionBlobVideo,
  registerSessionVideoUrl,
} from '@/data/store';
import {
  formatTimestamp,
  generateId,
  readLocalVideoDuration,
  slugify,
  validateImageKitUrl,
} from '@/utils/media';

export function VideoCatalogView() {
  const { db, addVideo, deleteVideo } = useDatabase();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<'upload' | 'url'>('upload');

  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState('English');
  const [level, setLevel] = useState('B1');
  const [durationInput, setDurationInput] = useState('60');
  const [imagekitUrl, setImagekitUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [detectedDuration, setDetectedDuration] = useState<number | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleFileChange = async (file: File | null) => {
    setError(null);
    setFeedback(null);
    if (!file) {
      setSelectedFile(null);
      setDetectedDuration(null);
      return;
    }
    if (!file.type.startsWith('video/')) {
      setError('Please select a valid video file (MP4, WebM, or MOV).');
      return;
    }
    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '));
    }
    const duration = await readLocalVideoDuration(file);
    setDetectedDuration(duration);
    setDurationInput(String(Math.round(duration)));
  };

  const handleSubmitUpload = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    if (!title.trim()) {
      setError('Please enter a title for the video in the catalog.');
      return;
    }
    if (!selectedFile) {
      setError('Please choose a video file before saving.');
      return;
    }

    const id = generateId('vid');
    const safeSlug = slugify(title) || id;
    const ext = selectedFile.name.split('.').pop()?.toLowerCase() || 'mp4';
    const path = `/videos/${slugify(language) || 'english'}/${safeSlug}.${ext}`;
    const objectUrl = URL.createObjectURL(selectedFile);
    registerSessionVideoUrl(id, objectUrl);

    const parsedDuration = Math.max(
      1,
      detectedDuration || Number.parseFloat(durationInput) || 60,
    );

    addVideo({
      id,
      title: title.trim(),
      imagekit_file_id: `ik_pending_${id}`,
      imagekit_path: path,
      video_url: `https://ik.imagekit.io/your-endpoint${path}`,
      duration_seconds: parsedDuration,
      thumbnail_url: null,
      language: language.trim() || null,
      level: level.trim() || null,
    });

    setTitle('');
    setSelectedFile(null);
    setDetectedDuration(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setFeedback(
      'Video added to the library. You can play it inside the builder during this session and reuse it across multiple activities.',
    );
  };

  const handleSubmitUrl = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    if (!title.trim()) {
      setError('Please enter a descriptive title for the video.');
      return;
    }
    const check = validateImageKitUrl(imagekitUrl);
    if (!check.valid || !check.normalizedUrl || !check.extractedPath) {
      setError(check.error || 'Invalid ImageKit URL.');
      return;
    }

    const parsedDuration = Math.max(1, Number.parseFloat(durationInput) || 60);
    addVideo({
      title: title.trim(),
      imagekit_file_id: `ik_${generateId('file')}`,
      imagekit_path: check.extractedPath,
      video_url: check.normalizedUrl,
      duration_seconds: parsedDuration,
      thumbnail_url: null,
      language: language.trim() || null,
      level: level.trim() || null,
    });

    setTitle('');
    setImagekitUrl('');
    setFeedback('ImageKit video registered in the reusable library.');
  };

  const handleDelete = (videoId: string) => {
    setDeleteError(null);
    const result = deleteVideo(videoId);
    if (!result.ok) {
      setDeleteError(result.reason);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <div className="mb-6">
        <Link
          href="/admin"
          className="inline-flex min-h-[36px] items-center gap-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-950 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to teacher panel
        </Link>
      </div>

      <header className="mb-8 border-b border-slate-200 pb-6">
        <p className="text-xs font-medium text-teal-800">
          Reusable library · ImageKit source only
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-slate-950">
          Video library
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
          Upload a video once and reuse it across multiple activities with different levels or pauses. In production, uploads are signed server-side via <span className="font-mono text-slate-800">/api/imagekit/auth</span>.
        </p>
      </header>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div
            className="mb-5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1"
            role="tablist"
            aria-label="Method to add video"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'upload'}
              onClick={() => {
                setMode('upload');
                setError(null);
              }}
              className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'upload'
                  ? 'bg-white text-slate-950 shadow-sm'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Upload file
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'url'}
              onClick={() => {
                setMode('url');
                setError(null);
              }}
              className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'url'
                  ? 'bg-white text-slate-950 shadow-sm'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <LinkIcon className="h-3.5 w-3.5" aria-hidden="true" />
              ImageKit URL
            </button>
          </div>

          <form
            onSubmit={mode === 'upload' ? handleSubmitUpload : handleSubmitUrl}
            className="flex flex-col gap-4"
          >
            {mode === 'upload' ? (
              <div className="flex flex-col gap-2">
                <label className="text-xs font-semibold text-slate-700">
                  Video file (MP4, WebM, or MOV)
                </label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center transition-colors hover:border-teal-600 hover:bg-teal-50/30"
                >
                  <Upload className="h-5 w-5 text-teal-700" aria-hidden="true" />
                  <p className="text-sm font-medium text-slate-900">
                    {selectedFile ? selectedFile.name : 'Choose a video from your computer'}
                  </p>
                  <p className="text-xs text-slate-500">
                    {selectedFile && detectedDuration
                      ? `Detected duration: ${formatTimestamp(detectedDuration)}`
                      : 'Direct browser preview (simulates ImageKit signed upload)'}
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    className="hidden"
                    onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                  />
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="ik-url"
                  className="text-xs font-semibold text-slate-700"
                >
                  Public ImageKit URL
                </label>
                <input
                  id="ik-url"
                  type="url"
                  value={imagekitUrl}
                  onChange={(e) => {
                    setImagekitUrl(e.target.value);
                    setError(null);
                  }}
                  placeholder="https://ik.imagekit.io/your_id/videos/lesson.mp4"
                  className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
                <p className="text-xs text-slate-500">
                  YouTube, Vimeo, and other external embeds are not accepted.
                </p>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="video-title"
                className="text-xs font-semibold text-slate-700"
              >
                Catalog title
              </label>
              <input
                id="video-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Short interview at a local market"
                className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="video-lang"
                  className="text-xs font-semibold text-slate-700"
                >
                  Subject
                </label>
                <input
                  id="video-lang"
                  type="text"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="video-level"
                  className="text-xs font-semibold text-slate-700"
                >
                  Level
                </label>
                <input
                  id="video-level"
                  type="text"
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="video-duration"
                  className="text-xs font-semibold text-slate-700"
                >
                  Seconds
                </label>
                <input
                  id="video-duration"
                  type="number"
                  min={1}
                  value={durationInput}
                  onChange={(e) => setDurationInput(e.target.value)}
                  className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
              </div>
            </div>

            {error && (
              <div
                className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900"
                role="alert"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {feedback && (
              <div
                className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900"
                role="status"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                <span>{feedback}</span>
              </div>
            )}

            <button
              type="submit"
              className="mt-1 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
            >
              Save to library
            </button>
          </form>
        </section>

        <section className="lg:col-span-7">
          {deleteError && (
            <div
              className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950"
              role="alert"
            >
              <span>{deleteError}</span>
              <button
                type="button"
                onClick={() => setDeleteError(null)}
                className="font-semibold underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          <div className="flex flex-col divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {db.videos.map((video) => {
              const usage = getVideoUsageCount(db, video.id);
              const localActive = hasSessionBlobVideo(video.id);

              return (
                <article
                  key={video.id}
                  className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center"
                >
                  <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-slate-900 sm:w-44 sm:shrink-0">
                    {video.thumbnail_url ? (
                      <img
                        src={video.thumbnail_url}
                        alt={video.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 to-teal-950 px-3 text-center text-xs text-white/90">
                        {localActive ? 'Local video ready' : 'ImageKit Video'}
                      </div>
                    )}
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <h2 className="truncate text-base font-semibold text-slate-950">
                      {video.title}
                    </h2>
                    <p className="truncate font-mono text-xs text-slate-500">
                      {video.imagekit_path}
                    </p>
                    <p className="text-xs tabular-nums text-slate-600">
                      {[
                        video.language,
                        video.level,
                        formatTimestamp(video.duration_seconds),
                        `Used in ${usage} activit${usage === 1 ? 'y' : 'ies'}`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 sm:shrink-0">
                    <Link
                      href={`/admin/activities/new?videoId=${video.id}`}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-50 whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Use in activity
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(video.id)}
                      className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 transition-colors hover:border-red-300 hover:text-red-700"
                      aria-label={`Delete ${video.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
