'use client';

import { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import type { CheckpointWithQuestions } from '../../types/database';
import { formatTimestamp } from '../../utils/media';
import { QuestionRenderer } from './questions/QuestionRenderer';

interface CheckpointOverlayProps {
  checkpoint: CheckpointWithQuestions;
  onContinue: () => void;
  onCloseWithoutComplete?: () => void;
  isFullscreen?: boolean;
}

export function CheckpointOverlay({
  checkpoint,
  onContinue,
  onCloseWithoutComplete,
  isFullscreen = false,
}: CheckpointOverlayProps) {
  const [questionIndex, setQuestionIndex] = useState(0);
  const dialogPanelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setQuestionIndex(0);
    dialogPanelRef.current?.focus();
  }, [checkpoint.id]);

  useEffect(() => {
    if (!onCloseWithoutComplete) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseWithoutComplete();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCloseWithoutComplete]);

  const total = checkpoint.questions.length;
  const activeQuestion = checkpoint.questions[questionIndex];
  const hasNext = questionIndex < total - 1;

  const handlePrimaryAction = () => {
    if (hasNext) {
      setQuestionIndex((i) => i + 1);
      return;
    }
    onContinue();
  };

  return (
    <div
      key={checkpoint.id}
      className={`checkpoint-backdrop-in inset-0 flex items-center justify-center bg-[var(--theme-overlay-backdrop)] p-4 backdrop-blur-md [perspective:900px] sm:p-6 ${
        isFullscreen ? 'absolute z-20' : 'fixed z-50 sm:absolute sm:z-20'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={`Interactive checkpoint at ${formatTimestamp(checkpoint.timestamp_seconds)}`}
    >
      <div
        ref={dialogPanelRef}
        tabIndex={-1}
        className="checkpoint-fade-in-fwd max-h-[calc(100dvh-2rem)] w-full max-w-xl overflow-y-auto rounded-[12px] border border-app-line/[0.12] bg-app-surface/95 p-4 shadow-2xl will-change-transform focus:outline-none sm:max-h-full sm:p-6"
      >
        <div className="mb-3.5 flex items-center justify-between gap-4 border-b border-app-line/[0.08] pb-2.5 sm:mb-4 sm:pb-3">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-app-ink/60">
            <span className="font-bold tabular-nums text-app-accent-text">
              Pause {formatTimestamp(checkpoint.timestamp_seconds)}
            </span>
            {total > 1 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  Question {questionIndex + 1} of {total}
                </span>
              </>
            )}
          </div>
          {onCloseWithoutComplete && (
            <button
              type="button"
              onClick={onCloseWithoutComplete}
              className="font-mono text-[11px] uppercase tracking-[0.08em] text-app-ink/55 transition-colors hover:text-app-heading whitespace-nowrap shrink-0"
            >
              Close preview
            </button>
          )}
        </div>

        {activeQuestion ? (
          <QuestionRenderer
            question={activeQuestion}
            indexLabel={total > 1 ? `Question ${questionIndex + 1}` : undefined}
            onValidated={() => {}}
            actionButtonLabel={hasNext ? 'Next question' : 'Continue video'}
            onPrimaryAction={handlePrimaryAction}
          />
        ) : (
          <div className="flex flex-col items-center gap-4 py-6 text-center">
            <p className="text-sm text-app-ink/60">
              This checkpoint does not have any questions configured yet.
            </p>
            <button
              type="button"
              onClick={onContinue}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-[4px] bg-app-accent px-5 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-app-accent-ink transition-colors hover:bg-app-accent-hover"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              Continue video
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
