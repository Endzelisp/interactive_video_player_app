import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { CheckpointWithQuestions, VideoRow } from '../../types/database';
import { getPlayableVideoUrl, hasSessionBlobVideo } from '../../data/store';
import { formatTimestamp, isDemoPlaceholderUrl } from '../../utils/media';
import { CheckpointOverlay } from './CheckpointOverlay';

interface InteractiveVideoPlayerProps {
  video: VideoRow;
  checkpoints: CheckpointWithQuestions[];
  mode?: 'student' | 'builder';
  /** Se llama en cada cambio de segundo para sincronizar el builder docente */
  onTimeUpdate?: (seconds: number) => void;
  /** Permite abrir un checkpoint desde fuera (p. ej. lista lateral o vista previa en builder) */
  externalSeekRequest?: { id: number; seconds: number; openOverlay?: boolean } | null;
  /** En modo builder, no pausa automáticamente durante la edición si está desactivado */
  autoPauseEnabled?: boolean;
  /** Notifica cuando el estudiante completa un checkpoint */
  onCheckpointCompleted?: (checkpointId: string) => void;
  completedIds?: string[];
  onResetProgress?: () => void;
}

const SPEED_OPTIONS = [0.75, 1, 1.25];

export function InteractiveVideoPlayer({
  video,
  checkpoints,
  mode = 'student',
  onTimeUpdate,
  externalSeekRequest,
  autoPauseEnabled = true,
  onCheckpointCompleted,
  completedIds = [],
  onResetProgress,
}: InteractiveVideoPlayerProps) {
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const prevTimeRef = useRef<number>(0);
  const completedRef = useRef<Set<string>>(new Set(completedIds));
  const dismissedRef = useRef<Set<string>>(new Set());

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(Math.max(1, video.duration_seconds || 60));
  const [speedIndex, setSpeedIndex] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [activeCheckpoint, setActiveCheckpoint] = useState<CheckpointWithQuestions | null>(null);
  const [videoFailed, setVideoFailed] = useState(false);

  const playableUrl = useMemo(() => getPlayableVideoUrl(video), [video]);
  const isBlob = hasSessionBlobVideo(video.id);
  const useHtml5Video = Boolean(
    playableUrl && (isBlob || !isDemoPlaceholderUrl(playableUrl)) && !videoFailed,
  );

  const sortedCheckpoints = useMemo(
    () =>
      [...checkpoints].sort(
        (a, b) => a.timestamp_seconds - b.timestamp_seconds || a.order_index - b.order_index,
      ),
    [checkpoints],
  );

  const playbackRate = SPEED_OPTIONS[speedIndex];

  useEffect(() => {
    completedRef.current = new Set(completedIds);
  }, [completedIds]);

  // Reiniciar estado al cambiar de video
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(Math.max(1, video.duration_seconds || 60));
    setActiveCheckpoint(null);
    setVideoFailed(false);
    prevTimeRef.current = 0;
    dismissedRef.current.clear();
  }, [video.id, video.duration_seconds]);

  // Aplicar velocidad al <video> HTML5
  useEffect(() => {
    if (videoElRef.current) {
      videoElRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, useHtml5Video]);

  const pauseAll = useCallback(() => {
    setIsPlaying(false);
    if (videoElRef.current && !videoElRef.current.paused) {
      videoElRef.current.pause();
    }
  }, []);

  const playAll = useCallback(() => {
    if (activeCheckpoint) return;
    if (currentTime >= duration - 0.1) {
      prevTimeRef.current = 0;
      setCurrentTime(0);
      if (videoElRef.current) videoElRef.current.currentTime = 0;
    }
    setIsPlaying(true);
    if (videoElRef.current) {
      videoElRef.current.play().catch(() => {
        setIsPlaying(false);
      });
    }
  }, [activeCheckpoint, currentTime, duration]);

  const seekTo = useCallback(
    (targetSeconds: number, openCheckpoint?: CheckpointWithQuestions | null) => {
      const clamped = Math.max(0, Math.min(duration, Math.round(targetSeconds * 10) / 10));
      setCurrentTime(clamped);
      prevTimeRef.current = clamped;
      onTimeUpdate?.(clamped);

      if (videoElRef.current) {
        try {
          videoElRef.current.currentTime = clamped;
        } catch {
          // Ignorar si el video aún no cargó metadatos
        }
      }

      if (openCheckpoint) {
        pauseAll();
        setActiveCheckpoint(openCheckpoint);
      } else {
        setActiveCheckpoint(null);
      }
    },
    [duration, onTimeUpdate, pauseAll],
  );

  // Atender solicitudes externas de salto (lista lateral / vista previa)
  useEffect(() => {
    if (!externalSeekRequest) return;
    const match = externalSeekRequest.openOverlay
      ? sortedCheckpoints.find(
          (cp) => Math.abs(cp.timestamp_seconds - externalSeekRequest.seconds) < 0.25,
        ) || null
      : null;
    seekTo(externalSeekRequest.seconds, match);
  }, [externalSeekRequest, seekTo, sortedCheckpoints]);

  // Evaluación central de cruce de checkpoint (prevención de bucles de pausa)
  const checkThreshold = useCallback(
    (prev: number, next: number) => {
      if (!autoPauseEnabled || mode === 'builder') return false;
      if (next <= prev) return false;

      const hit = sortedCheckpoints.find(
        (cp) =>
          !completedRef.current.has(cp.id) &&
          !dismissedRef.current.has(cp.id) &&
          prev < cp.timestamp_seconds &&
          next >= cp.timestamp_seconds,
      );

      if (hit) {
        pauseAll();
        setCurrentTime(hit.timestamp_seconds);
        prevTimeRef.current = hit.timestamp_seconds;
        onTimeUpdate?.(hit.timestamp_seconds);
        if (videoElRef.current) {
          videoElRef.current.currentTime = hit.timestamp_seconds;
        }
        setActiveCheckpoint(hit);
        return true;
      }
      return false;
    },
    [autoPauseEnabled, mode, onTimeUpdate, pauseAll, sortedCheckpoints],
  );

  // Temporizador para el modo escena guiada (cuando se usa un video de muestra local)
  useEffect(() => {
    if (useHtml5Video || !isPlaying || activeCheckpoint) return;

    let lastStamp = performance.now();
    const interval = window.setInterval(() => {
      const now = performance.now();
      const delta = ((now - lastStamp) / 1000) * playbackRate;
      lastStamp = now;

      setCurrentTime((prev) => {
        const next = Math.min(duration, prev + delta);
        const stopped = checkThreshold(prev, next);
        if (stopped) return prev;

        prevTimeRef.current = next;
        onTimeUpdate?.(next);
        if (next >= duration) {
          setIsPlaying(false);
          return duration;
        }
        return next;
      });
    }, 80);

    return () => window.clearInterval(interval);
  }, [activeCheckpoint, checkThreshold, duration, isPlaying, onTimeUpdate, playbackRate, useHtml5Video]);

  const handleHtml5TimeUpdate = () => {
    const el = videoElRef.current;
    if (!el) return;
    const next = el.currentTime;
    const prev = prevTimeRef.current;

    if (checkThreshold(prev, next)) return;

    prevTimeRef.current = next;
    setCurrentTime(next);
    onTimeUpdate?.(next);
  };

  const handleContinueFromOverlay = () => {
    if (!activeCheckpoint) return;
    const cp = activeCheckpoint;
    completedRef.current.add(cp.id);
    dismissedRef.current.add(cp.id);
    onCheckpointCompleted?.(cp.id);

    setActiveCheckpoint(null);
    // Avanzar levemente más allá del segundo de pausa para evitar re-disparo en bucle
    const resumeTime = Math.min(duration, cp.timestamp_seconds + 0.35);
    setCurrentTime(resumeTime);
    prevTimeRef.current = resumeTime;
    onTimeUpdate?.(resumeTime);

    if (videoElRef.current) {
      videoElRef.current.currentTime = resumeTime;
      if (mode === 'student') {
        videoElRef.current.play().catch(() => setIsPlaying(false));
        setIsPlaying(true);
      }
    } else if (mode === 'student' && resumeTime < duration) {
      setIsPlaying(true);
    }
  };

  const handleScrub = (clientX: number) => {
    const bar = progressBarRef.current;
    if (!bar) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    seekTo(ratio * duration, null);
  };

  const handleReset = () => {
    dismissedRef.current.clear();
    completedRef.current.clear();
    onResetProgress?.();
    seekTo(0, null);
    pauseAll();
  };

  const progressPct = Math.max(0, Math.min(100, (currentTime / duration) * 100));
  const stepSeconds = mode === 'builder' ? 1 : 5;

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
      {/* Área visual 16:9 */}
      <div className="relative aspect-video w-full overflow-hidden bg-slate-950">
        {useHtml5Video ? (
          <video
            ref={videoElRef}
            src={playableUrl || undefined}
            poster={video.thumbnail_url || undefined}
            muted={isMuted}
            playsInline
            preload="metadata"
            onLoadedMetadata={(e) => {
              const realDuration = e.currentTarget.duration;
              if (Number.isFinite(realDuration) && realDuration > 0) {
                setDuration(realDuration);
              }
            }}
            onTimeUpdate={handleHtml5TimeUpdate}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
            onError={() => setVideoFailed(true)}
            className="h-full w-full object-contain bg-black"
          />
        ) : (
          <div
            className="relative h-full w-full cursor-pointer select-none overflow-hidden bg-slate-900"
            onClick={() => (isPlaying ? pauseAll() : playAll())}
          >
            {video.thumbnail_url ? (
              <img
                src={video.thumbnail_url}
                alt={video.title}
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover ${
                  isPlaying ? 'scene-playing' : 'scene-paused'
                }`}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 via-slate-900 to-teal-950 px-6 text-center text-white">
                <p className="font-display text-2xl">{video.title}</p>
              </div>
            )}
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/15 to-transparent"
              aria-hidden="true"
            />
            {!isPlaying && !activeCheckpoint && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/95 text-slate-950 shadow-xl transition-transform">
                  <Play className="ml-1 h-7 w-7 fill-current" aria-hidden="true" />
                </span>
              </div>
            )}
            <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex items-end justify-between gap-4 text-white">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white/95">{video.title}</p>
                <p className="truncate text-xs text-white/75">
                  {videoFailed
                    ? 'No se pudo cargar el archivo remoto; reproduciendo escena de referencia.'
                    : 'Escena interactiva de referencia · sube un MP4 en /admin/videos para probar el stream directo.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Máscara interactiva con backdrop-blur al llegar a un checkpoint */}
        {activeCheckpoint && (
          <CheckpointOverlay
            checkpoint={activeCheckpoint}
            onContinue={handleContinueFromOverlay}
            onCloseWithoutComplete={
              mode === 'builder' ? () => setActiveCheckpoint(null) : undefined
            }
          />
        )}
      </div>

      {/* Barra de controles y línea de tiempo con marcadores */}
      <div className="flex flex-col gap-3 border-t border-slate-200 bg-white px-4 py-3.5">
        <div
          ref={progressBarRef}
          role="slider"
          aria-label="Línea de tiempo del video"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(currentTime)}
          tabIndex={0}
          onClick={(e) => handleScrub(e.clientX)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') seekTo(currentTime + 2, null);
            if (e.key === 'ArrowLeft') seekTo(currentTime - 2, null);
          }}
          className="relative flex h-6 cursor-pointer items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          <div className="h-1.5 w-full rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-teal-700 transition-[width] duration-75"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Cabezal */}
          <span
            className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-teal-700 shadow"
            style={{ left: `${progressPct}%` }}
            aria-hidden="true"
          />

          {/* Marcadores de checkpoint */}
          {sortedCheckpoints.map((cp, idx) => {
            const leftPct = Math.max(0, Math.min(100, (cp.timestamp_seconds / duration) * 100));
            const done = completedIds.includes(cp.id);
            return (
              <button
                key={cp.id}
                type="button"
                title={`Pausa ${idx + 1} · ${formatTimestamp(cp.timestamp_seconds)}`}
                aria-label={`Ir a pausa ${idx + 1} en ${formatTimestamp(cp.timestamp_seconds)}`}
                onClick={(e) => {
                  e.stopPropagation();
                  seekTo(cp.timestamp_seconds, cp);
                }}
                className={`absolute top-1/2 z-10 flex h-5 w-3 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-sm border transition-transform hover:scale-110 ${
                  done
                    ? 'border-emerald-700 bg-emerald-600'
                    : 'border-amber-700 bg-amber-500'
                }`}
                style={{ left: `${leftPct}%` }}
              >
                {done && <CheckCircle2 className="sr-only" />}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => (isPlaying ? pauseAll() : playAll())}
              disabled={Boolean(activeCheckpoint)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white transition-colors hover:bg-slate-800 disabled:bg-slate-300 disabled:text-slate-600"
              aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
            >
              {isPlaying ? (
                <Pause className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Play className="ml-0.5 h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => seekTo(currentTime - stepSeconds, null)}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              aria-label={`Retroceder ${stepSeconds} segundos`}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              -{stepSeconds}s
            </button>

            <button
              type="button"
              onClick={() => seekTo(currentTime + stepSeconds, null)}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              aria-label={`Avanzar ${stepSeconds} segundos`}
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              +{stepSeconds}s
            </button>

            <span className="ml-2 font-mono text-xs font-medium tabular-nums text-slate-700 whitespace-nowrap">
              {formatTimestamp(currentTime)} <span className="text-slate-400">/</span>{' '}
              {formatTimestamp(duration)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {useHtml5Video && (
              <button
                type="button"
                onClick={() => setIsMuted((m) => !m)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50"
                aria-label={isMuted ? 'Activar sonido' : 'Silenciar'}
              >
                {isMuted ? (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setSpeedIndex((i) => (i + 1) % SPEED_OPTIONS.length)}
              className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs font-medium tabular-nums text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              aria-label="Cambiar velocidad de reproducción"
            >
              {playbackRate}×
            </button>

            {mode === 'student' && onResetProgress && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                Reiniciar
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
