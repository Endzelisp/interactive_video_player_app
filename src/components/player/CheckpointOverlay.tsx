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
}

export function CheckpointOverlay({
  checkpoint,
  onContinue,
  onCloseWithoutComplete,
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
      className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-md sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Interactive checkpoint at ${formatTimestamp(checkpoint.timestamp_seconds)}`}
    >
      <div
        ref={dialogPanelRef}
        tabIndex={-1}
        className="max-h-full w-full max-w-xl overflow-y-auto rounded-xl border border-white/20 bg-white/95 p-5 shadow-2xl focus:outline-none sm:p-6"
      >
        <div className="mb-4 flex items-center justify-between gap-4 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="font-mono font-medium tabular-nums text-teal-800">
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
              className="text-xs font-medium text-slate-500 transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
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
            <p className="text-sm text-slate-600">
              This checkpoint does not have any questions configured yet.
            </p>
            <button
              type="button"
              onClick={onContinue}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              Continue video
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
