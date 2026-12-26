'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Loader2,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Square,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { CheckpointWithQuestions, VideoRow } from '../../types/database';
import { getPlayableVideoUrl, hasSessionBlobVideo } from '../../data/store';
import {
  formatTimestamp,
  isDemoPlaceholderUrl,
  resolveVideoThumbnailUrl,
} from '../../utils/media';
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
  /** Toggle visibility of pause markers on the timeline */
  showMarkers?: boolean;
  /** Notifica cuando el estudiante completa un checkpoint */
  onCheckpointCompleted?: (checkpointId: string) => void;
  completedIds?: string[];
  onResetProgress?: () => void;
}

const SPEED_OPTIONS = [0.75, 1, 1.25];
const CHECKPOINT_OVERLAY_DELAY_MS = 750;
const VOLUME_DUCK_WINDOW_SECONDS = 1.25;
const VOLUME_DUCK_MIN_FACTOR = 0.25;

interface WebkitFullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface WebkitFullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

interface WebkitFullscreenVideoElement extends HTMLVideoElement {
  webkitEnterFullscreen?: () => void;
}

export function InteractiveVideoPlayer({
  video,
  checkpoints,
  mode = 'student',
  onTimeUpdate,
  externalSeekRequest,
  autoPauseEnabled = true,
  showMarkers = true,
  onCheckpointCompleted,
  completedIds = [],
  onResetProgress,
}: InteractiveVideoPlayerProps) {
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const speedMenuRef = useRef<HTMLDivElement | null>(null);
  const prevTimeRef = useRef<number>(0);
  const prevVolumeRef = useRef<number>(1);
  const completedRef = useRef<Set<string>>(new Set(completedIds));
  const dismissedRef = useRef<Set<string>>(new Set());
  const overlayDelayTimerRef = useRef<number | null>(null);
  const volumeRef = useRef<number>(1);
  const isMutedRef = useRef<boolean>(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(Math.max(1, video.duration_seconds || 60));
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isSpeedMenuOpen, setIsSpeedMenuOpen] = useState(false);
  const [volume, setVolume] = useState<number>(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeCheckpoint, setActiveCheckpoint] = useState<CheckpointWithQuestions | null>(null);
  const [isOverlayVisible, setIsOverlayVisible] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  const playableUrl = useMemo(() => getPlayableVideoUrl(video), [video]);
  const posterUrl = useMemo(
    () => resolveVideoThumbnailUrl(video.thumbnail_url, playableUrl, video.duration_seconds),
    [video.thumbnail_url, playableUrl, video.duration_seconds],
  );
  const isBlob = hasSessionBlobVideo(video.id);
  const useHtml5Video = Boolean(
    playableUrl && (isBlob || !isDemoPlaceholderUrl(playableUrl)) && !videoFailed,
  );

  const sortedCheckpoints = useMemo(
    () =>
      checkpoints.toSorted(
        (a, b) => a.timestamp_seconds - b.timestamp_seconds || a.order_index - b.order_index,
      ),
    [checkpoints],
  );

  useEffect(() => {
    completedRef.current = new Set(completedIds);
  }, [completedIds]);

  // Cerrar menú de velocidad al hacer clic fuera o pulsar Escape
  useEffect(() => {
    if (!isSpeedMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (speedMenuRef.current && !speedMenuRef.current.contains(event.target as Node)) {
        setIsSpeedMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsSpeedMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSpeedMenuOpen]);

  // Sincronizar estado de pantalla completa (incluye salida con Esc o UI del navegador)
  useEffect(() => {
    const syncFullscreen = () => {
      const doc = document as WebkitFullscreenDocument;
      const fsEl = document.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
      setIsFullscreen(Boolean(fsEl && fsEl === playerContainerRef.current));
    };
    syncFullscreen();
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
    };
  }, []);

  const clearOverlayDelayTimer = useCallback(() => {
    if (overlayDelayTimerRef.current !== null) {
      window.clearTimeout(overlayDelayTimerRef.current);
      overlayDelayTimerRef.current = null;
    }
  }, []);

  const restoreVideoVolume = useCallback(() => {
    if (videoElRef.current) {
      videoElRef.current.volume = volumeRef.current;
      videoElRef.current.muted = isMutedRef.current;
    }
  }, []);

  // Clean up pending overlay delay timer on unmount
  useEffect(() => {
    return () => {
      clearOverlayDelayTimer();
    };
  }, [clearOverlayDelayTimer]);

  // Dismiss any open or pending checkpoint without completing it when switching to watch-only mode
  useEffect(() => {
    if (mode !== 'student' || autoPauseEnabled) return;
    clearOverlayDelayTimer();
    setActiveCheckpoint(null);
    setIsOverlayVisible(false);
    restoreVideoVolume();
  }, [autoPauseEnabled, clearOverlayDelayTimer, mode, restoreVideoVolume]);

  // Reiniciar estado al cambiar de video
  useEffect(() => {
    clearOverlayDelayTimer();
    setIsPlaying(false);
    setIsBuffering(false);
    setCurrentTime(0);
    setDuration(Math.max(1, video.duration_seconds || 60));
    setActiveCheckpoint(null);
    setIsOverlayVisible(false);
    setVideoFailed(false);
    setIsSpeedMenuOpen(false);
    prevTimeRef.current = 0;
    dismissedRef.current.clear();
  }, [clearOverlayDelayTimer, video.id, video.duration_seconds]);

  // Aplicar velocidad al <video> HTML5
  useEffect(() => {
    if (videoElRef.current) {
      videoElRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, useHtml5Video]);

  // Aplicar volumen y silencio al <video> HTML5 y mantener refs actualizadas
  useEffect(() => {
    volumeRef.current = volume;
    isMutedRef.current = isMuted;
    if (videoElRef.current) {
      videoElRef.current.volume = volume;
      videoElRef.current.muted = isMuted;
    }
  }, [volume, isMuted, useHtml5Video]);

  // Atenuar ligeramente el volumen al acercarse a un checkpoint para una pausa suave
  useEffect(() => {
    if (!useHtml5Video || !isPlaying || activeCheckpoint || !autoPauseEnabled || mode === 'builder') {
      restoreVideoVolume();
      return;
    }

    let rafId = 0;
    const tick = () => {
      const el = videoElRef.current;
      if (el) {
        if (isMutedRef.current || volumeRef.current <= 0) {
          el.volume = volumeRef.current;
        } else {
          const t = el.currentTime;
          const upcoming = sortedCheckpoints.find(
            (cp) =>
              !completedRef.current.has(cp.id) &&
              !dismissedRef.current.has(cp.id) &&
              cp.timestamp_seconds > t,
          );
          if (upcoming) {
            const remaining = upcoming.timestamp_seconds - t;
            if (remaining <= VOLUME_DUCK_WINDOW_SECONDS) {
              const ratio = Math.max(0, Math.min(1, remaining / VOLUME_DUCK_WINDOW_SECONDS));
              const factor = VOLUME_DUCK_MIN_FACTOR + (1 - VOLUME_DUCK_MIN_FACTOR) * ratio;
              el.volume = Math.max(0, Math.min(1, volumeRef.current * factor));
            } else if (Math.abs(el.volume - volumeRef.current) > 0.005) {
              el.volume = volumeRef.current;
            }
          } else if (Math.abs(el.volume - volumeRef.current) > 0.005) {
            el.volume = volumeRef.current;
          }
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      restoreVideoVolume();
    };
  }, [
    activeCheckpoint,
    autoPauseEnabled,
    isPlaying,
    mode,
    restoreVideoVolume,
    sortedCheckpoints,
    useHtml5Video,
  ]);

  const pauseAll = useCallback(() => {
    setIsPlaying(false);
    setIsBuffering(false);
    if (videoElRef.current && !videoElRef.current.paused) {
      videoElRef.current.pause();
    }
    restoreVideoVolume();
  }, [restoreVideoVolume]);

  const playAll = useCallback(() => {
    if (activeCheckpoint) return;
    if (currentTime >= duration - 0.1) {
      prevTimeRef.current = 0;
      setCurrentTime(0);
      if (videoElRef.current) videoElRef.current.currentTime = 0;
    }
    setIsPlaying(true);
    if (videoElRef.current) {
      if (videoElRef.current.readyState < 3) {
        setIsBuffering(true);
      }
      videoElRef.current.play().catch(() => {
        setIsPlaying(false);
        setIsBuffering(false);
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

      clearOverlayDelayTimer();

      if (openCheckpoint) {
        pauseAll();
        setActiveCheckpoint(openCheckpoint);
        setIsOverlayVisible(true);
      } else {
        setActiveCheckpoint(null);
        setIsOverlayVisible(false);
      }
    },
    [clearOverlayDelayTimer, duration, onTimeUpdate, pauseAll],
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
        clearOverlayDelayTimer();
        pauseAll();
        setCurrentTime(hit.timestamp_seconds);
        prevTimeRef.current = hit.timestamp_seconds;
        onTimeUpdate?.(hit.timestamp_seconds);
        if (videoElRef.current) {
          videoElRef.current.currentTime = hit.timestamp_seconds;
        }
        setActiveCheckpoint(hit);
        setIsOverlayVisible(false);
        overlayDelayTimerRef.current = window.setTimeout(() => {
          overlayDelayTimerRef.current = null;
          setIsOverlayVisible(true);
        }, CHECKPOINT_OVERLAY_DELAY_MS);
        return true;
      }
      return false;
    },
    [autoPauseEnabled, clearOverlayDelayTimer, mode, onTimeUpdate, pauseAll, sortedCheckpoints],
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
    clearOverlayDelayTimer();
    const cp = activeCheckpoint;
    completedRef.current.add(cp.id);
    dismissedRef.current.add(cp.id);
    onCheckpointCompleted?.(cp.id);

    setActiveCheckpoint(null);
    setIsOverlayVisible(false);
    restoreVideoVolume();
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

  const handleStop = () => {
    pauseAll();
    seekTo(0, null);
  };

  const handleVolumeChange = (nextVolume: number) => {
    const clamped = Math.max(0, Math.min(1, nextVolume));
    setVolume(clamped);
    if (clamped > 0) {
      prevVolumeRef.current = clamped;
      if (isMuted) setIsMuted(false);
    } else if (!isMuted) {
      setIsMuted(true);
    }
  };

  const handleToggleMute = () => {
    if (isMuted || volume === 0) {
      const restored = prevVolumeRef.current > 0 ? prevVolumeRef.current : 1;
      setVolume(restored);
      setIsMuted(false);
    } else {
      prevVolumeRef.current = volume;
      setIsMuted(true);
    }
  };

  const handleToggleFullscreen = useCallback(async () => {
    const container = playerContainerRef.current as WebkitFullscreenElement | null;
    if (!container) return;

    const doc = document as WebkitFullscreenDocument;
    const activeFsEl = document.fullscreenElement ?? doc.webkitFullscreenElement ?? null;

    if (activeFsEl) {
      try {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else {
          await doc.webkitExitFullscreen?.();
        }
      } catch {
        // Ignorar si el navegador bloquea la salida programática
      }
      return;
    }

    try {
      if (container.requestFullscreen) {
        await container.requestFullscreen();
        return;
      }
      if (container.webkitRequestFullscreen) {
        await container.webkitRequestFullscreen();
        return;
      }
    } catch {
      // Continuar al fallback de video nativo (p. ej. iOS Safari)
    }

    const videoEl = videoElRef.current as WebkitFullscreenVideoElement | null;
    if (videoEl?.webkitEnterFullscreen) {
      try {
        videoEl.webkitEnterFullscreen();
      } catch {
        // Ignorar si tampoco está disponible
      }
    }
  }, []);

  const progressPct = Math.max(0, Math.min(100, (currentTime / duration) * 100));
  const stepSeconds = mode === 'builder' ? 1 : 5;
  const effectiveVolume = isMuted ? 0 : volume;
  void onResetProgress;

  return (
    <div
      ref={playerContainerRef}
      className={`flex flex-col ${
        isFullscreen
          ? 'h-screen w-screen rounded-none border-0 bg-black'
          : 'rounded-[12px] border border-app-line/[0.1] bg-app-surface'
      }`}
    >
      {/* Área visual 16:9 */}
      <div
        className={`relative w-full overflow-hidden bg-black ${
          isFullscreen ? 'min-h-0 flex-1 rounded-none' : 'aspect-video rounded-t-[11px]'
        }`}
      >
        {useHtml5Video ? (
          <>
            <video
              ref={videoElRef}
              src={playableUrl || undefined}
              poster={posterUrl || undefined}
              muted={isMuted}
              playsInline
              preload="auto"
              onLoadedMetadata={(e) => {
                const realDuration = e.currentTarget.duration;
                if (Number.isFinite(realDuration) && realDuration > 0) {
                  setDuration(realDuration);
                }
              }}
              onCanPlay={() => setIsBuffering(false)}
              onPlaying={() => {
                setIsPlaying(true);
                setIsBuffering(false);
              }}
              onWaiting={() => {
                if (!videoElRef.current?.paused) {
                  setIsBuffering(true);
                }
              }}
              onSeeked={() => setIsBuffering(false)}
              onTimeUpdate={handleHtml5TimeUpdate}
              onPlay={() => setIsPlaying(true)}
              onPause={() => {
                setIsPlaying(false);
                setIsBuffering(false);
              }}
              onEnded={() => {
                setIsPlaying(false);
                setIsBuffering(false);
              }}
              onError={() => {
                setIsBuffering(false);
                setVideoFailed(true);
              }}
              onDoubleClick={handleToggleFullscreen}
              className="h-full w-full bg-black object-contain"
            />
            {isBuffering && !activeCheckpoint && (
              <div
                className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35"
                role="status"
                aria-label="Buffering video"
              >
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-black/65 text-white">
                  <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
                </span>
              </div>
            )}
          </>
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
                    ? 'Could not load remote video file; playing reference scene instead.'
                    : 'Reference scene preview · upload an MP4 in /admin/videos to test direct video playback.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Máscara interactiva con backdrop-blur al llegar a un checkpoint */}
        {activeCheckpoint && isOverlayVisible && (
          <CheckpointOverlay
            checkpoint={activeCheckpoint}
            questionNumber={
              Math.max(
                0,
                sortedCheckpoints.findIndex((cp) => cp.id === activeCheckpoint.id),
              ) + 1
            }
            onContinue={handleContinueFromOverlay}
            isFullscreen={isFullscreen}
            onCloseWithoutComplete={
              mode === 'builder'
                ? () => {
                    clearOverlayDelayTimer();
                    setActiveCheckpoint(null);
                    setIsOverlayVisible(false);
                  }
                : undefined
            }
          />
        )}
      </div>

      {/* Barra de controles y línea de tiempo con marcadores */}
      <div
        className={`flex flex-col gap-3 border-t border-app-line/[0.08] bg-app-surface px-4 py-3.5 ${
          isFullscreen ? 'rounded-none' : 'rounded-b-[11px]'
        }`}
      >
        <div
          ref={progressBarRef}
          role="slider"
          aria-label="Video timeline"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(currentTime)}
          tabIndex={0}
          onClick={(e) => handleScrub(e.clientX)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') seekTo(currentTime + 2, null);
            if (e.key === 'ArrowLeft') seekTo(currentTime - 2, null);
          }}
          className="relative flex h-6 cursor-pointer items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent"
        >
          <div className="h-1.5 w-full rounded-full bg-app-line/15">
            <div
              className="h-full rounded-full bg-app-accent transition-[width] duration-75"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Cabezal */}
          <span
            className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-app-surface bg-app-accent shadow"
            style={{ left: `${progressPct}%` }}
            aria-hidden="true"
          />

          {/* Checkpoint markers */}
          {showMarkers &&
            sortedCheckpoints.map((cp, idx) => {
              const leftPct = Math.max(0, Math.min(100, (cp.timestamp_seconds / duration) * 100));
              const done = completedIds.includes(cp.id);
              return (
                <button
                  key={cp.id}
                  type="button"
                  title={`Pause ${idx + 1} · ${formatTimestamp(cp.timestamp_seconds)}`}
                  aria-label={`Jump to pause ${idx + 1} at ${formatTimestamp(cp.timestamp_seconds)}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    seekTo(cp.timestamp_seconds, cp);
                  }}
                  className={`absolute top-1/2 z-10 flex h-5 w-3 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-sm border transition-transform hover:scale-110 ${
                    done
                      ? 'border-emerald-400 bg-emerald-500'
                      : 'border-amber-300 bg-amber-400'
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
              className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] bg-app-accent text-app-accent-ink transition-colors hover:bg-app-accent-hover disabled:bg-app-line/15 disabled:text-app-ink/35"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={handleStop}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-app-line/[0.12] bg-app-bg text-app-ink/80 transition-colors hover:border-app-line/25 hover:text-app-heading shrink-0"
              aria-label="Stop"
              title="Stop"
            >
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => seekTo(currentTime - stepSeconds, null)}
              className="inline-flex h-9 items-center gap-1 rounded-[4px] border border-app-line/[0.12] bg-app-bg px-2.5 font-mono text-[11px] font-medium text-app-ink/80 transition-colors hover:border-app-line/25 hover:text-app-heading whitespace-nowrap shrink-0"
              aria-label={`Rewind ${stepSeconds} seconds`}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              -{stepSeconds}s
            </button>

            <button
              type="button"
              onClick={() => seekTo(currentTime + stepSeconds, null)}
              className="inline-flex h-9 items-center gap-1 rounded-[4px] border border-app-line/[0.12] bg-app-bg px-2.5 font-mono text-[11px] font-medium text-app-ink/80 transition-colors hover:border-app-line/25 hover:text-app-heading whitespace-nowrap shrink-0"
              aria-label={`Forward ${stepSeconds} seconds`}
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              +{stepSeconds}s
            </button>

            <span className="ml-2 font-mono text-xs font-medium tabular-nums text-app-ink/80 whitespace-nowrap">
              {formatTimestamp(currentTime)} <span className="text-app-ink/40">/</span>{' '}
              {formatTimestamp(duration)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {useHtml5Video && (
              <div className="inline-flex h-9 items-center gap-2 rounded-[4px] border border-app-line/[0.12] bg-app-bg px-2.5">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  className="inline-flex h-6 w-6 items-center justify-center text-app-ink/80 transition-colors hover:text-app-heading shrink-0"
                  aria-label={isMuted || volume === 0 ? 'Unmute' : 'Mute'}
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="h-4 w-4" aria-hidden="true" />
                  ) : volume < 0.5 ? (
                    <Volume1 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={effectiveVolume}
                  onChange={(e) => handleVolumeChange(Number.parseFloat(e.target.value))}
                  aria-label="Volume"
                  className="h-1 w-20 cursor-pointer accent-app-accent"
                />
              </div>
            )}

            <div ref={speedMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setIsSpeedMenuOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={isSpeedMenuOpen}
                aria-label="Playback speed"
                className="inline-flex h-9 min-w-[54px] items-center justify-center rounded-[4px] border border-app-line/[0.12] bg-app-bg px-2.5 font-mono text-xs font-medium tabular-nums text-app-ink/80 transition-colors hover:border-app-line/25 hover:text-app-heading whitespace-nowrap shrink-0"
              >
                {playbackRate}x
              </button>

              {isSpeedMenuOpen && (
                <div
                  role="menu"
                  aria-label="Playback speed options"
                  className="absolute bottom-full right-0 z-40 mb-2 min-w-[104px] overflow-hidden rounded-lg border border-app-line/[0.14] bg-app-surface py-1 shadow-2xl"
                >
                  {SPEED_OPTIONS.map((rate) => {
                    const isSelected = playbackRate === rate;
                    return (
                      <button
                        key={rate}
                        type="button"
                        role="menuitemradio"
                        aria-checked={isSelected}
                        onClick={() => {
                          setPlaybackRate(rate);
                          setIsSpeedMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between gap-2 px-3 py-2 font-mono text-xs tabular-nums transition-colors ${
                          isSelected
                            ? 'bg-app-line/[0.08] font-bold text-app-accent-text'
                            : 'text-app-ink/80 hover:bg-app-line/[0.05] hover:text-app-heading'
                        }`}
                      >
                        <span>{rate}x</span>
                        {isSelected && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-app-line/[0.12] bg-app-bg text-app-ink/80 transition-colors hover:border-app-line/25 hover:text-app-heading shrink-0"
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              aria-pressed={isFullscreen}
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? (
                <Minimize className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Maximize className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
