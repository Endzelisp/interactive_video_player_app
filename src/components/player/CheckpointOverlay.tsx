import { useEffect, useState } from 'react';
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

  useEffect(() => {
    setQuestionIndex(0);
  }, [checkpoint.id]);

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
      aria-label={`Pausa interactiva en ${formatTimestamp(checkpoint.timestamp_seconds)}`}
    >
      <div className="max-h-full w-full max-w-xl overflow-y-auto rounded-xl border border-white/20 bg-white/95 p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-4 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="font-mono font-medium tabular-nums text-teal-800">
              Pausa {formatTimestamp(checkpoint.timestamp_seconds)}
            </span>
            {total > 1 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  Pregunta {questionIndex + 1} de {total}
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
              Cerrar vista previa
            </button>
          )}
        </div>

        {activeQuestion ? (
          <QuestionRenderer
            question={activeQuestion}
            indexLabel={total > 1 ? `Pregunta ${questionIndex + 1}` : undefined}
            onValidated={() => {}}
            actionButtonLabel={hasNext ? 'Siguiente pregunta' : 'Continuar reproducción'}
            onPrimaryAction={handlePrimaryAction}
          />
        ) : (
          <div className="flex flex-col items-center gap-4 py-6 text-center">
            <p className="text-sm text-slate-600">
              Esta pausa aún no tiene preguntas configuradas.
            </p>
            <button
              type="button"
              onClick={onContinue}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              Continuar reproducción
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
