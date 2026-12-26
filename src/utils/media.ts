export function formatTimestamp(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatTimestampPrecise(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  const wholeSecs = Math.floor(rem);
  return `${String(mins).padStart(2, '0')}:${String(wholeSecs).padStart(2, '0')}`;
}

export const SHORT_ID_LENGTH = 6;
export const SHORT_ID_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
export const SHORT_ID_REGEX = /^[a-z0-9]{6}$/;

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72)
    .replace(/-+$/g, '');
}

export function extractShortId(rawParam: string): string | null {
  const normalized = rawParam.trim().toLowerCase();
  if (!normalized) return null;
  if (SHORT_ID_REGEX.test(normalized)) {
    return normalized;
  }
  const lastDash = normalized.lastIndexOf('-');
  if (lastDash === -1) return null;
  const candidate = normalized.slice(lastDash + 1);
  return SHORT_ID_REGEX.test(candidate) ? candidate : null;
}

export function buildActivitySlug(title: string, shortId: string): string {
  const normalizedId = shortId.trim().toLowerCase();
  const base = slugify(title) || 'activity';
  return `${base}-${normalizedId}`;
}

export function generateShortId(): string {
  const alphabetLen = SHORT_ID_ALPHABET.length;
  // Largest multiple of alphabetLen <= 256 to avoid modulo bias.
  const maxValidByte = 256 - (256 % alphabetLen);
  const buffer = new Uint8Array(16);
  let result = '';

  while (result.length < SHORT_ID_LENGTH) {
    globalThis.crypto.getRandomValues(buffer);
    for (let i = 0; i < buffer.length && result.length < SHORT_ID_LENGTH; i += 1) {
      const byte = buffer[i];
      if (byte < maxValidByte) {
        result += SHORT_ID_ALPHABET[byte % alphabetLen];
      }
    }
  }

  return result;
}

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

const BLOCKED_VIDEO_HOSTS = [
  'youtube.com',
  'www.youtube.com',
  'youtu.be',
  'm.youtube.com',
  'vimeo.com',
  'player.vimeo.com',
  'dailymotion.com',
  'tiktok.com',
];

export interface StorageUrlValidationResult {
  valid: boolean;
  error?: string;
  normalizedUrl?: string;
}

export function validateYandexStorageUrl(rawUrl: string): StorageUrlValidationResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Please enter a valid Yandex Cloud storage URL.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'The URL format is not valid.' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, error: 'The video URL must use HTTPS.' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (BLOCKED_VIDEO_HOSTS.some((h) => hostname === h || hostname.endsWith(`.${h}`))) {
    return {
      valid: false,
      error:
        'YouTube, Vimeo, and other external video embeds are not supported right now. Please use Yandex Cloud Object Storage videos only.',
    };
  }

  const isPathStyle = hostname === 'storage.yandexcloud.net';
  const isVirtualHost = hostname.endsWith('.storage.yandexcloud.net');
  if (!isPathStyle && !isVirtualHost) {
    return {
      valid: false,
      error:
        'The URL must come from Yandex Cloud Object Storage (https://storage.yandexcloud.net/...).',
    };
  }

  return {
    valid: true,
    normalizedUrl: parsed.toString(),
  };
}

export function isDemoPlaceholderUrl(videoUrl: string): boolean {
  return videoUrl.includes('storage.yandexcloud.net/demo-placeholder/');
}

export function resolveVideoThumbnailUrl(
  thumbnailUrl: string | null | undefined,
  _videoUrl?: string | null | undefined,
  _durationSeconds?: number | null,
): string | null {
  if (thumbnailUrl && thumbnailUrl.trim()) return thumbnailUrl.trim();
  return null;
}

export function readLocalVideoDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const probe = document.createElement('video');
    probe.preload = 'metadata';

    const cleanup = (duration: number) => {
      URL.revokeObjectURL(objectUrl);
      probe.remove();
      resolve(Number.isFinite(duration) && duration > 0 ? Math.round(duration * 10) / 10 : 60);
    };

    probe.onloadedmetadata = () => cleanup(probe.duration);
    probe.onerror = () => cleanup(60);
    probe.src = objectUrl;
  });
}

export function captureVideoThumbnailBlob(
  file: File,
  offsetSeconds = 2,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve(null);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';

    let settled = false;
    const finish = (blob: Blob | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      URL.revokeObjectURL(objectUrl);
      video.pause();
      video.removeAttribute('src');
      video.load();
      video.remove();
      resolve(blob);
    };

    const timeoutId = window.setTimeout(() => finish(null), 8000);

    video.onerror = () => finish(null);

    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
      const targetTime =
        duration > 2.5 ? Math.min(offsetSeconds, duration - 0.5) : Math.max(0, duration * 0.25);
      try {
        video.currentTime = targetTime;
      } catch {
        finish(null);
      }
    };

    video.onseeked = () => {
      try {
        const srcW = video.videoWidth;
        const srcH = video.videoHeight;
        if (!srcW || !srcH) {
          finish(null);
          return;
        }
        const maxWidth = 640;
        const scale = srcW > maxWidth ? maxWidth / srcW : 1;
        const width = Math.max(1, Math.round(srcW * scale));
        const height = Math.max(1, Math.round(srcH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(null);
          return;
        }
        ctx.drawImage(video, 0, 0, width, height);
        canvas.toBlob(
          (blob) => finish(blob),
          'image/jpeg',
          0.82,
        );
      } catch {
        finish(null);
      }
    };

    video.src = objectUrl;
  });
}

export function validateQuestionAnswer(
  questionType: 'true_false' | 'single_choice' | 'multiple_choice',
  selectedIds: string[],
  correctAnswer: { optionId: string } | { optionIds: string[] },
): boolean {
  if (questionType === 'true_false' || questionType === 'single_choice') {
    const expected = 'optionId' in correctAnswer ? correctAnswer.optionId : '';
    return selectedIds.length === 1 && selectedIds[0] === expected;
  }

  const expectedIds = 'optionIds' in correctAnswer ? correctAnswer.optionIds : [];
  if (selectedIds.length !== expectedIds.length) return false;
  const expectedSet = new Set(expectedIds);
  return selectedIds.every((id) => expectedSet.has(id));
}
