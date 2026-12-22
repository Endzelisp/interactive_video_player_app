import { formatTimestamp } from '@/utils/media';

function getDurationParts(seconds: number) {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return {
    safe,
    minutes: Math.floor(safe / 60),
    remainingSeconds: safe % 60,
  };
}

/** ISO 8601 duration string for semantic <time dateTime="..."> attributes. */
function toIsoDuration(seconds: number): string {
  const { minutes, remainingSeconds } = getDurationParts(seconds);
  return `PT${minutes}M${remainingSeconds}S`;
}

/** Screen-reader friendly duration label (e.g. "4 minutes 56 seconds"). */
function toAccessibleDuration(seconds: number): string {
  const { minutes, remainingSeconds } = getDurationParts(seconds);
  const parts: string[] = [];
  if (minutes > 0 || remainingSeconds === 0) {
    parts.push(`${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`);
  }
  if (remainingSeconds > 0) {
    parts.push(`${remainingSeconds} ${remainingSeconds === 1 ? 'second' : 'seconds'}`);
  }
  return parts.join(' ');
}

/** Plain-text duration label for native controls like <option> elements. */
export function formatDurationLabel(seconds: number): string {
  const { safe } = getDurationParts(seconds);
  return `${formatTimestamp(safe)} min`;
}

interface DurationLabelProps {
  seconds: number;
  className?: string;
}

/**
 * Reusable semantic duration display shared across catalog cards, headers, and
 * teacher views so every duration renders with the same format and accessible markup.
 */
export function DurationLabel({ seconds, className }: DurationLabelProps) {
  const { safe } = getDurationParts(seconds);

  return (
    <time
      dateTime={toIsoDuration(safe)}
      aria-label={toAccessibleDuration(safe)}
      className={className ? `tabular-nums whitespace-nowrap ${className}` : 'tabular-nums whitespace-nowrap'}
    >
      {formatTimestamp(safe)} <span className="normal-case">min</span>
    </time>
  );
}
