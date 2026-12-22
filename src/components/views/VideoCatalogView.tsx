'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Film,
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
import { DurationLabel } from '@/components/ui/DurationLabel';
import {
  generateId,
  getImageKitThumbnailUrl,
  isDemoPlaceholderUrl,
  readLocalVideoDuration,
  resolveVideoThumbnailUrl,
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

  const modalPanelRef = useRef<HTMLDivElement | null>(null);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [videoToDelete, setVideoToDelete] = useState<{
    id: string;
    title: string;
    videoUrl: string;
    usageCount: number;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteModalError, setDeleteModalError] = useState<string | null>(null);
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>({});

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

  useEffect(() => {
    const anyModalOpen = isUploadModalOpen || Boolean(videoToDelete);
    if (!anyModalOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (isUploadModalOpen && !isUploading) {
        setIsUploadModalOpen(false);
        setError(null);
      } else if (videoToDelete && !isDeleting) {
        setVideoToDelete(null);
        setDeleteModalError(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isUploadModalOpen, isUploading, videoToDelete, isDeleting]);

  const openUploadModal = () => {
    setError(null);
    setFeedback(null);
    setIsUploadModalOpen(true);
  };

  const closeUploadModal = () => {
    if (isUploading) return;
    setIsUploadModalOpen(false);
    setError(null);
  };

  const openDeleteModal = (video: {
    id: string;
    title: string;
    videoUrl: string;
    usageCount: number;
  }) => {
    setDeleteError(null);
    setDeleteModalError(null);
    setVideoToDelete(video);
  };

  const closeDeleteModal = () => {
    if (isDeleting) return;
    setVideoToDelete(null);
    setDeleteModalError(null);
  };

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
          thumbnail_url: getImageKitThumbnailUrl(payload.url, parsedDuration),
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
        setIsUploadModalOpen(false);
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
      setIsUploadModalOpen(false);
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

  const handleConfirmDelete = async () => {
    if (!videoToDelete || isDeleting) return;
    setDeleteError(null);
    setDeleteModalError(null);
    setIsDeleting(true);
    try {
      const result = await deleteVideo(videoToDelete.id);
      if (!result.ok) {
        setDeleteModalError(result.error);
        return;
      }
      if (videoToDelete.videoUrl.startsWith('/api/videos/')) {
        void fetch(videoToDelete.videoUrl, { method: 'DELETE' }).catch(() => {});
      }
      setVideoToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const dropzoneStateClass = isUploading
    ? 'border-app-accent/60 bg-app-accent/[0.06]'
    : isDragging
      ? 'border-app-accent bg-app-accent/10'
      : isPreparing
        ? 'border-app-accent/50 bg-app-accent/[0.05]'
        : selectedFile
          ? 'border-emerald-500/40 bg-emerald-500/[0.06] hover:border-app-accent/60'
          : 'border-app-line/[0.18] bg-app-bg hover:border-app-accent/60 hover:bg-app-accent/[0.04]';

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-10 sm:px-8">
      <div className="mb-6">
        <Link
          href="/admin"
          className="inline-flex min-h-[36px] items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-ink/60 transition-colors hover:text-app-heading whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to teacher panel
        </Link>
      </div>

      <header className="mb-8 flex flex-col justify-between gap-4 border-b border-app-line/[0.08] pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-app-heading">
            Video library
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-app-ink/60">
            {isLoading
              ? 'Loading your video library...'
              : db.videos.length > 0
                ? 'Here are all the videos you have uploaded so far.'
                : 'Start uploading some videos to create activities.'}
          </p>
        </div>

        <button
          type="button"
          onClick={openUploadModal}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-[4px] bg-app-accent px-5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-app-accent-ink transition-all hover:-translate-y-px hover:bg-app-accent-hover whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add new video
        </button>
      </header>

      <section className="w-full">
        {feedback && (
          <div
            className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs text-[color:var(--theme-status-ok)]"
            role="status"
          >
            <div className="flex items-start gap-2.5">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{feedback}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {dbError && (
          <div
            className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs text-[color:var(--theme-status-danger)]"
            role="alert"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{dbError}</span>
          </div>
        )}

        {deleteError && (
          <div
            className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-[color:var(--theme-status-warn)]"
            role="alert"
          >
            <span>{deleteError}</span>
            <button
              type="button"
              onClick={() => setDeleteError(null)}
              className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="flex flex-col divide-y divide-app-line/[0.08] overflow-hidden rounded-xl border border-app-line/[0.08] bg-app-surface">
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 p-12 font-mono text-xs tracking-[0.05em] text-app-ink/50">
              <Loader2 className="h-4 w-4 animate-spin text-app-accent-text" aria-hidden="true" />
              Loading videos
            </div>
          ) : db.videos.length === 0 ? (
            <div className="p-12 text-center font-mono text-xs leading-relaxed tracking-[0.04em] text-app-ink/50">
              No videos in your library yet. Click Add new video to upload your first MP4, WebM, or MOV video.
            </div>
          ) : (
            db.videos.map((video) => {
              const usage = getVideoUsageCount(db, video.id);
              const localActive = hasSessionBlobVideo(video.id);
              const resolvedThumb = resolveVideoThumbnailUrl(
                video.thumbnail_url,
                video.video_url,
                video.duration_seconds,
              );
              const showThumbImg = Boolean(resolvedThumb) && !failedThumbIds[video.id];
              const isLocalPlayable =
                localActive ||
                (Boolean(video.video_url) &&
                  video.video_url.startsWith('/api/videos/') &&
                  !isDemoPlaceholderUrl(video.video_url));

              return (
                <article
                  key={video.id}
                  className="flex flex-col gap-4 p-4 transition-colors hover:bg-app-line/[0.025] sm:flex-row sm:items-center sm:p-5"
                >
                  <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-app-line/[0.1] bg-app-surface-2 sm:w-48 sm:shrink-0">
                    {showThumbImg ? (
                      <img
                        src={resolvedThumb!}
                        alt={video.title}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedThumbIds((prev) => ({ ...prev, [video.id]: true }))
                        }
                        className="h-full w-full object-cover"
                      />
                    ) : isLocalPlayable ? (
                      <video
                        src={`${video.video_url}#t=1`}
                        muted
                        playsInline
                        preload="metadata"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-app-surface-2 to-app-bg px-3 text-center text-app-ink/45">
                        <Film className="h-5 w-5 text-app-accent-text/75" aria-hidden="true" />
                        <span className="font-mono text-[10px] uppercase tracking-[0.12em]">
                          Video preview
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <h2 className="truncate font-display text-base font-semibold text-app-heading">
                      {video.title}
                    </h2>
                    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-[11px] text-app-ink/60">
                      {video.language && (
                        <>
                          <span>{video.language}</span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      {video.level && (
                        <>
                          <span>{video.level}</span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <DurationLabel seconds={video.duration_seconds} />
                      <span aria-hidden="true">·</span>
                      <span>
                        Used in {usage} activit{usage === 1 ? 'y' : 'ies'}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 sm:shrink-0">
                    <Link
                      href={`/admin/activities/new?videoId=${video.id}`}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[4px] border border-app-line/[0.14] bg-app-bg px-3 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-app-accent-text transition-colors hover:border-app-accent/60 hover:bg-app-accent/10 whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Use in activity
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        openDeleteModal({
                          id: video.id,
                          title: video.title,
                          videoUrl: video.video_url,
                          usageCount: usage,
                        })
                      }
                      className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-[4px] border border-app-line/[0.12] bg-app-bg text-app-ink/55 transition-colors hover:border-red-500/40 hover:text-[color:var(--theme-status-danger)]"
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

      {isUploadModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="upload-video-modal-title"
          onClick={closeUploadModal}
        >
          <div
            ref={modalPanelRef}
            className="w-full max-w-lg rounded-xl border border-app-line/[0.12] bg-app-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between gap-4 border-b border-app-line/[0.08] pb-4">
              <h2
                id="upload-video-modal-title"
                className="font-display text-lg font-bold tracking-[-0.02em] text-app-heading"
              >
                Add new video
              </h2>
              <button
                type="button"
                onClick={closeUploadModal}
                disabled={isUploading}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-app-line/[0.12] bg-app-bg text-app-ink/60 transition-colors hover:border-app-line/30 hover:text-app-heading disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmitUpload} className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-ink/70">
                  Video file (MP4, WebM, or MOV)
                </span>
                <label
                  htmlFor="video-file-input"
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={`relative flex cursor-pointer flex-col items-center justify-center gap-3 overflow-hidden rounded-lg border border-dashed px-4 py-6 text-center transition-colors ${dropzoneStateClass}`}
                >
                  {isUploading && selectedFile ? (
                    <div className="flex w-full flex-col items-center gap-3 py-1">
                      <div className="flex items-center gap-2 text-sm font-semibold text-app-heading">
                        <Loader2 className="h-4 w-4 animate-spin text-app-accent-text" aria-hidden="true" />
                        <span>
                          {uploadProgress < 100
                            ? `Uploading video... ${uploadProgress}%`
                            : 'Finishing upload...'}
                        </span>
                      </div>
                      <p className="max-w-full truncate font-mono text-xs text-app-ink/55">
                        {selectedFile.name} · {formatFileSize(selectedFile.size)}
                      </p>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-app-line/15">
                        <div
                          className="h-full rounded-full bg-app-accent transition-[width] duration-200 ease-out"
                          style={{ width: `${Math.max(4, uploadProgress)}%` }}
                        />
                      </div>
                    </div>
                  ) : isPreparing && selectedFile ? (
                    <div className="flex w-full flex-col items-center gap-3 py-1">
                      <div className="flex items-center gap-2 text-sm font-semibold text-app-heading">
                        <Loader2 className="h-4 w-4 animate-spin text-app-accent-text" aria-hidden="true" />
                        <span>Loading video... {prepProgress}%</span>
                      </div>
                      <p className="max-w-full truncate font-mono text-xs text-app-ink/55">
                        {selectedFile.name} · {formatFileSize(selectedFile.size)}
                      </p>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-app-line/15">
                        <div
                          className="h-full rounded-full bg-app-accent transition-[width] duration-150 ease-out"
                          style={{ width: `${prepProgress}%` }}
                        />
                      </div>
                    </div>
                  ) : selectedFile ? (
                    <div className="flex w-full items-center gap-3 text-left">
                      <div className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-md border border-app-line/[0.12] bg-app-surface-2">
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
                        <p className="truncate text-sm font-semibold text-app-heading">
                          {selectedFile.name}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] font-medium text-[color:var(--theme-status-ok)]">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            Ready
                            {detectedDuration ? (
                              <>
                                {' · '}
                                <DurationLabel seconds={detectedDuration} />
                              </>
                            ) : null}
                            {' · '}
                            {formatFileSize(selectedFile.size)}
                          </span>
                        </p>
                        <span className="mt-1 inline-block font-mono text-[11px] uppercase tracking-[0.06em] text-app-accent-text underline underline-offset-2">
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
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] border border-app-line/[0.12] bg-app-surface text-app-ink/60 transition-colors hover:border-red-500/40 hover:text-[color:var(--theme-status-danger)]"
                        aria-label="Remove selected video"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <Upload className="h-5 w-5 text-app-accent-text" aria-hidden="true" />
                      <p className="text-sm font-medium text-app-heading">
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
                  className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-ink/70"
                >
                  Catalog title <span className="text-app-accent-text" aria-hidden="true">*</span>
                </label>
                <input
                  id="video-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={isUploading}
                  placeholder="e.g. Short interview at a local market"
                  className="min-h-[42px] rounded-[4px] border border-app-line/[0.14] bg-app-bg px-3 text-sm text-app-ink placeholder:text-app-ink/35 focus:border-app-accent focus:outline-none focus:ring-2 focus:ring-app-accent/20 disabled:opacity-60"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="video-level"
                  className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-ink/70"
                >
                  Level <span className="text-app-accent-text" aria-hidden="true">*</span>
                </label>
                <select
                  id="video-level"
                  required
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  disabled={isUploading}
                  className={`min-h-[42px] rounded-[4px] border border-app-line/[0.14] bg-app-bg px-3 text-sm focus:border-app-accent focus:outline-none focus:ring-2 focus:ring-app-accent/20 disabled:opacity-60 ${
                    level ? 'text-app-ink' : 'text-app-ink/45'
                  }`}
                >
                  <option value="" disabled className="bg-app-surface text-app-ink/50">
                    Select level
                  </option>
                  {CEFR_LEVELS.map((cefr) => (
                    <option key={cefr} value={cefr} className="bg-app-surface text-app-ink">
                      {cefr}
                    </option>
                  ))}
                </select>
              </div>

              {error && (
                <div
                  className="flex items-start gap-2.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-[color:var(--theme-status-danger)]"
                  role="alert"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isUploading || isPreparing}
                className="mt-1 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[4px] bg-app-accent px-5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-app-accent-ink transition-colors hover:bg-app-accent-hover disabled:cursor-not-allowed disabled:opacity-70"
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
          </div>
        </div>
      )}
      {videoToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-video-modal-title"
          onClick={closeDeleteModal}
        >
          <div
            className="w-full max-w-md rounded-xl border border-app-line/[0.12] bg-app-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-4 border-b border-app-line/[0.08] pb-3.5">
              <h2
                id="delete-video-modal-title"
                className="font-display text-lg font-bold tracking-[-0.02em] text-app-heading"
              >
                Delete video?
              </h2>
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={isDeleting}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-app-line/[0.12] bg-app-bg text-app-ink/60 transition-colors hover:border-app-line/30 hover:text-app-heading disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-sm leading-relaxed text-app-ink/75">
              Are you sure you want to remove{' '}
              <span className="font-semibold text-app-heading">&ldquo;{videoToDelete.title}&rdquo;</span>{' '}
              from your video library?
            </p>

            {videoToDelete.usageCount > 0 && (
              <div
                className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-[color:var(--theme-status-warn)]"
                role="note"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  This video is currently used in {videoToDelete.usageCount} activit
                  {videoToDelete.usageCount === 1 ? 'y' : 'ies'}. Reassign or delete those activities first if deletion is blocked.
                </span>
              </div>
            )}

            {deleteModalError && (
              <div
                className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-[color:var(--theme-status-danger)]"
                role="alert"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{deleteModalError}</span>
              </div>
            )}

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={isDeleting}
                className="inline-flex min-h-[40px] items-center justify-center rounded-[4px] border border-app-line/[0.14] bg-app-bg px-4 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-ink transition-colors hover:border-app-line/30 hover:bg-app-line/[0.05] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={isDeleting}
                className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-[4px] bg-red-600 px-4 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-white transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                {isDeleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
