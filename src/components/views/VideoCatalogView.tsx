'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useDatabase } from '@/components/providers/DatabaseProvider';
import {
  getVideoUsageCount,
  hasSessionBlobVideo,
} from '@/data/store';
import {
  formatTimestamp,
  generateId,
  isDemoPlaceholderUrl,
  readLocalVideoDuration,
  slugify,
} from '@/utils/media';

const CEFR_LEVELS = [
  'A1',
  'A1+',
  'A2',
  'A2+',
  'B1',
  'B1+',
  'B2',
  'B2+',
  'C1',
] as const;

const ACCEPTED_VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|ogg|ogv)$/i;

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface UploadResponsePayload {
  id?: string;
  storage?: 'imagekit' | 'local';
  imagekit_file_id?: string;
  imagekit_path?: string;
  video_url?: string;
  error?: string;
}

interface ImageKitAuthPayload {
  token?: string;
  expire?: number;
  signature?: string;
  publicKey?: string;
  urlEndpoint?: string;
  error?: string;
}

interface ImageKitDirectUploadResponse {
  fileId?: string;
  filePath?: string;
  url?: string;
  message?: string;
}

function sendFormDataWithProgress<T>(
  url: string,
  formData: FormData,
  onProgress: (pct: number) => void,
): Promise<{ status: number; payload: T | null; rawText: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      let payload: T | null = null;
      try {
        payload = JSON.parse(xhr.responseText || '{}') as T;
      } catch {
        payload = null;
      }
      resolve({ status: xhr.status, payload, rawText: xhr.responseText || '' });
    };

    xhr.onerror = () => {
      reject(new Error('network_error'));
    };

    xhr.send(formData);
  });
}

export function VideoCatalogView() {
  const { db, isLoading, dbError, addVideo, deleteVideo } = useDatabase();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const prepIntervalRef = useRef<number | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const prepTokenRef = useRef(0);

  const [title, setTitle] = useState('');
  const [level, setLevel] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [detectedDuration, setDetectedDuration] = useState<number | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [prepProgress, setPrepProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const clearPrepTimer = () => {
    if (prepIntervalRef.current !== null) {
      window.clearInterval(prepIntervalRef.current);
      prepIntervalRef.current = null;
    }
  };

  useEffect(() => {
    previewUrlRef.current = previewUrl;
  }, [previewUrl]);

  useEffect(() => {
    return () => {
      clearPrepTimer();
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const clearSelectedFile = () => {
    prepTokenRef.current += 1;
    clearPrepTimer();
    setSelectedFile(null);
    setDetectedDuration(null);
    setIsPreparing(false);
    setPrepProgress(0);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileChange = async (file: File | null) => {
    setError(null);
    setFeedback(null);

    if (!file) {
      clearSelectedFile();
      return;
    }

    const isVideoMime = file.type.startsWith('video/');
    const isVideoExt = ACCEPTED_VIDEO_EXT_RE.test(file.name);
    if (!isVideoMime && !isVideoExt) {
      setError('Please select a valid video file (MP4, WebM, or MOV).');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const token = prepTokenRef.current + 1;
    prepTokenRef.current = token;
    clearPrepTimer();

    const nextPreviewUrl = URL.createObjectURL(file);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return nextPreviewUrl;
    });

    setSelectedFile(file);
    setDetectedDuration(null);
    setIsPreparing(true);
    setPrepProgress(18);

    prepIntervalRef.current = window.setInterval(() => {
      setPrepProgress((prev) => (prev < 88 ? prev + 12 : prev));
    }, 110);

    const [duration] = await Promise.all([
      readLocalVideoDuration(file),
      new Promise((resolve) => window.setTimeout(resolve, 650)),
    ]);

    if (prepTokenRef.current !== token) return;

    clearPrepTimer();
    setDetectedDuration(duration);
    setPrepProgress(100);
    window.setTimeout(() => {
      if (prepTokenRef.current === token) {
        setIsPreparing(false);
      }
    }, 180);
  };

  const handleDragOver = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isUploading && !isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (isUploading) return;
    const file = e.dataTransfer.files?.[0] || null;
    void handleFileChange(file);
  };

  const handleSubmitUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    if (!selectedFile) {
      setError('Please choose a video file before saving.');
      return;
    }
    if (isPreparing) {
      setError('Please wait a moment while the video preview finishes loading.');
      return;
    }
    if (!title.trim()) {
      setError('Please enter a catalog title before saving.');
      return;
    }
    if (!level) {
      setError('Please select a CEFR level before saving.');
      return;
    }

    setIsUploading(true);
    setUploadProgress(4);
    try {
      const duration =
        detectedDuration ?? (await readLocalVideoDuration(selectedFile));
      const parsedDuration = Math.max(1, duration || 60);

      const authRes = await fetch('/api/imagekit/auth', { cache: 'no-store' });

      if (authRes.ok) {
        const auth = (await authRes.json()) as ImageKitAuthPayload;
        if (!auth.token || !auth.expire || !auth.signature || !auth.publicKey) {
          setError('ImageKit returned incomplete upload credentials.');
          return;
        }

        const videoId = generateId('vid');
        const safeSlug = slugify(title) || 'lesson-video';
        const namePart = selectedFile.name.split('.').pop()?.toLowerCase() || 'mp4';
        const fileName = `${safeSlug}-${videoId.slice(-8)}.${namePart}`;

        const ikForm = new FormData();
        ikForm.append('file', selectedFile);
        ikForm.append('fileName', fileName);
        ikForm.append('publicKey', auth.publicKey);
        ikForm.append('signature', auth.signature);
        ikForm.append('expire', String(auth.expire));
        ikForm.append('token', auth.token);
        ikForm.append('folder', '/videos/english');
        ikForm.append('useUniqueFileName', 'true');

        const { status, payload } =
          await sendFormDataWithProgress<ImageKitDirectUploadResponse>(
            'https://upload.imagekit.io/api/v1/files/upload',
            ikForm,
            (pct) => setUploadProgress(pct),
          );

        if (
          status < 200 ||
          status >= 300 ||
          !payload?.fileId ||
          !payload?.url
        ) {
          setError(
            payload?.message ||
              `ImageKit upload failed (HTTP ${status}). Please try again.`,
          );
          return;
        }

        const saved = await addVideo({
          title: title.trim(),
          imagekit_file_id: payload.fileId,
          imagekit_path: payload.filePath || `/videos/english/${fileName}`,
          video_url: payload.url,
          duration_seconds: parsedDuration,
          thumbnail_url: null,
          language: 'English',
          level,
        });

        if (!saved.ok) {
          setError(
            `Video reached ImageKit, but could not be saved in Supabase: ${saved.error}`,
          );
          return;
        }

        setTitle('');
        setLevel('');
        clearSelectedFile();
        setFeedback('Video uploaded to ImageKit and saved to your Supabase library.');
        return;
      }

      if (authRes.status !== 503) {
        const authErr = (await authRes.json().catch(() => ({}))) as ImageKitAuthPayload;
        setError(
          authErr.error ||
            `Could not authorize video upload (HTTP ${authRes.status}).`,
        );
        return;
      }

      // Fallback to local server storage only when ImageKit is not configured (HTTP 503).
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('title', title.trim());

      const { status, payload } =
        await sendFormDataWithProgress<UploadResponsePayload>(
          '/api/videos/upload',
          formData,
          (pct) => setUploadProgress(pct),
        );

      if (
        status < 200 ||
        status >= 300 ||
        !payload?.id ||
        !payload?.video_url ||
        !payload?.imagekit_path ||
        !payload?.imagekit_file_id
      ) {
        setError(
          payload?.error ||
            `Upload failed (HTTP ${status}). Please try a smaller file or configure ImageKit.`,
        );
        return;
      }

      const saved = await addVideo({
        title: title.trim(),
        imagekit_file_id: payload.imagekit_file_id,
        imagekit_path: payload.imagekit_path,
        video_url: payload.video_url,
        duration_seconds: parsedDuration,
        thumbnail_url: null,
        language: 'English',
        level,
      });

      if (!saved.ok) {
        setError(saved.error);
        return;
      }

      setTitle('');
      setLevel('');
      clearSelectedFile();
      setFeedback(
        'Video uploaded and ready to use across activities and shareable links.',
      );
    } catch {
      setError('Network error while uploading the video. Please try again.');
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleDelete = async (videoId: string, videoUrl: string) => {
    setDeleteError(null);
    const result = await deleteVideo(videoId);
    if (!result.ok) {
      setDeleteError(result.error);
      return;
    }
    if (videoUrl.startsWith('/api/videos/')) {
      void fetch(videoUrl, { method: 'DELETE' }).catch(() => {});
    }
  };

  const dropzoneStateClass = isUploading
    ? 'border-teal-400 bg-teal-50/40'
    : isDragging
      ? 'border-teal-700 bg-teal-50'
      : isPreparing
        ? 'border-teal-400 bg-teal-50/35'
        : selectedFile
          ? 'border-emerald-300 bg-emerald-50/35 hover:border-teal-600'
          : 'border-slate-300 bg-slate-50 hover:border-teal-600 hover:bg-teal-50/30';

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
          <form onSubmit={handleSubmitUpload} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-slate-700">
                Video file (MP4, WebM, or MOV)
              </span>
              <label
                htmlFor="video-file-input"
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`relative flex cursor-pointer flex-col items-center justify-center gap-3 overflow-hidden rounded-lg border border-dashed px-4 py-5 text-center transition-colors ${dropzoneStateClass}`}
              >
                {isUploading && selectedFile ? (
                  <div className="flex w-full flex-col items-center gap-3 py-1">
                    <div className="flex items-center gap-2 text-sm font-semibold text-teal-900">
                      <Loader2 className="h-4 w-4 animate-spin text-teal-700" aria-hidden="true" />
                      <span>
                        {uploadProgress < 100
                          ? `Uploading video... ${uploadProgress}%`
                          : 'Finishing upload...'}
                      </span>
                    </div>
                    <p className="max-w-full truncate text-xs text-slate-600">
                      {selectedFile.name} · {formatFileSize(selectedFile.size)}
                    </p>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-teal-100">
                      <div
                        className="h-full rounded-full bg-teal-700 transition-[width] duration-200 ease-out"
                        style={{ width: `${Math.max(4, uploadProgress)}%` }}
                      />
                    </div>
                  </div>
                ) : isPreparing && selectedFile ? (
                  <div className="flex w-full flex-col items-center gap-3 py-1">
                    <div className="flex items-center gap-2 text-sm font-semibold text-teal-900">
                      <Loader2 className="h-4 w-4 animate-spin text-teal-700" aria-hidden="true" />
                      <span>Loading video... {prepProgress}%</span>
                    </div>
                    <p className="max-w-full truncate text-xs text-slate-600">
                      {selectedFile.name} · {formatFileSize(selectedFile.size)}
                    </p>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-teal-100">
                      <div
                        className="h-full rounded-full bg-teal-600 transition-[width] duration-150 ease-out"
                        style={{ width: `${prepProgress}%` }}
                      />
                    </div>
                  </div>
                ) : selectedFile ? (
                  <div className="flex w-full items-center gap-3 text-left">
                    <div className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-md border border-slate-200 bg-slate-900">
                      {previewUrl && (
                        <video
                          src={`${previewUrl}#t=0.5`}
                          muted
                          playsInline
                          preload="metadata"
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {selectedFile.name}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          Ready
                          {detectedDuration
                            ? ` · ${formatTimestamp(detectedDuration)}`
                            : ''}
                          {' · '}
                          {formatFileSize(selectedFile.size)}
                        </span>
                      </p>
                      <span className="mt-1 inline-block text-xs font-medium text-teal-800 underline underline-offset-2">
                        Change video
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        clearSelectedFile();
                      }}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 transition-colors hover:border-red-300 hover:text-red-700"
                      aria-label="Remove selected video"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <>
                    <Upload className="h-5 w-5 text-teal-700" aria-hidden="true" />
                    <p className="text-sm font-medium text-slate-900">
                      Choose a video from your computer
                    </p>
                  </>
                )}

                <input
                  id="video-file-input"
                  ref={fileInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/*"
                  className="sr-only"
                  disabled={isUploading}
                  onChange={(e) => {
                    void handleFileChange(e.target.files?.[0] || null);
                  }}
                />
              </label>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="video-title"
                className="text-xs font-semibold text-slate-700"
              >
                Catalog title <span className="text-red-600" aria-hidden="true">*</span>
              </label>
              <input
                id="video-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={isUploading}
                placeholder="e.g. Short interview at a local market"
                className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 disabled:opacity-60"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="video-level"
                className="text-xs font-semibold text-slate-700"
              >
                Level <span className="text-red-600" aria-hidden="true">*</span>
              </label>
              <select
                id="video-level"
                required
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                disabled={isUploading}
                className={`min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 disabled:opacity-60 ${
                  level ? 'text-slate-900' : 'text-slate-400'
                }`}
              >
                <option value="" disabled>
                  Select level
                </option>
                {CEFR_LEVELS.map((cefr) => (
                  <option key={cefr} value={cefr} className="text-slate-900">
                    {cefr}
                  </option>
                ))}
              </select>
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
              disabled={isUploading || isPreparing}
              className="mt-1 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {(isUploading || isPreparing) && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              {isUploading
                ? uploadProgress < 100
                  ? `Uploading ${uploadProgress}%...`
                  : 'Finishing upload...'
                : isPreparing
                  ? 'Loading video...'
                  : 'Save to library'}
            </button>
          </form>
        </section>

        <section className="lg:col-span-7">
          {dbError && (
            <div
              className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900"
              role="alert"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
              <span>{dbError}</span>
            </div>
          )}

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
            {isLoading ? (
              <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-teal-700" aria-hidden="true" />
                Loading videos from Supabase...
              </div>
            ) : db.videos.length === 0 ? (
              <div className="p-12 text-center text-sm text-slate-500">
                No videos in your library yet. Upload your first MP4, WebM, or MOV video on the left to get started.
              </div>
            ) : (
              db.videos.map((video) => {
                const usage = getVideoUsageCount(db, video.id);
                const localActive = hasSessionBlobVideo(video.id);
                const isRealPlayable =
                  localActive ||
                  (Boolean(video.video_url) && !isDemoPlaceholderUrl(video.video_url));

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
                      ) : isRealPlayable ? (
                        <video
                          src={video.video_url}
                          muted
                          playsInline
                          preload="metadata"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 to-teal-950 px-3 text-center text-xs text-white/90">
                          ImageKit Video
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
                        onClick={() => void handleDelete(video.id, video.video_url)}
                        className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 transition-colors hover:border-red-300 hover:text-red-700"
                        aria-label={`Delete ${video.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
