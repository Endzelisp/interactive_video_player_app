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

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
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

export interface ImageKitValidationResult {
  valid: boolean;
  error?: string;
  normalizedUrl?: string;
  extractedPath?: string;
}

export function validateImageKitUrl(rawUrl: string): ImageKitValidationResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Please enter a valid ImageKit URL.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'The URL format is not valid.' };
  }

  const hostname = parsed.hostname.toLowerCase();

  if (BLOCKED_VIDEO_HOSTS.some((h) => hostname === h || hostname.endsWith(`.${h}`))) {
    return {
      valid: false,
      error:
        'YouTube, Vimeo, and other external video embeds are not supported right now. Please use ImageKit-hosted videos only.',
    };
  }

  if (hostname !== 'ik.imagekit.io') {
    return {
      valid: false,
      error:
        'The URL must come from your ImageKit domain (https://ik.imagekit.io/...).',
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      error: 'The ImageKit URL must use HTTPS.',
    };
  }

  const pathParts = parsed.pathname.split('/').filter(Boolean);
  if (pathParts.length < 2) {
    return {
      valid: false,
      error: 'The URL must include your ImageKit ID and the video file path.',
    };
  }

  const extractedPath = `/${pathParts.slice(1).join('/')}`;
  return {
    valid: true,
    normalizedUrl: parsed.toString(),
    extractedPath,
  };
}

export function isDemoPlaceholderUrl(videoUrl: string): boolean {
  return videoUrl.startsWith('https://ik.imagekit.io/linguaframe-demo/');
}

export function getImageKitThumbnailUrl(
  videoUrl: string | null | undefined,
  durationSeconds?: number | null,
): string | null {
  if (!videoUrl) return null;
  const trimmed = videoUrl.trim();
  if (!trimmed || isDemoPlaceholderUrl(trimmed)) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' || parsed.hostname.toLowerCase() !== 'ik.imagekit.io') {
    return null;
  }

  const cleanPath = parsed.pathname.replace(/\/+$/, '');
  if (!cleanPath || cleanPath === '/') return null;

  const offsetSeconds =
    typeof durationSeconds === 'number' && Number.isFinite(durationSeconds) && durationSeconds <= 2
      ? 0
      : 2;

  const basePath = cleanPath.endsWith('/ik-thumbnail.jpg')
    ? cleanPath
    : `${cleanPath}/ik-thumbnail.jpg`;

  return `${parsed.origin}${basePath}?tr=so-${offsetSeconds},w-640`;
}

export function resolveVideoThumbnailUrl(
  thumbnailUrl: string | null | undefined,
  videoUrl: string | null | undefined,
  durationSeconds?: number | null,
): string | null {
  if (thumbnailUrl && thumbnailUrl.trim()) return thumbnailUrl.trim();
  return getImageKitThumbnailUrl(videoUrl, durationSeconds);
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
