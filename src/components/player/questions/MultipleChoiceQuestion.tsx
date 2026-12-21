import { Check, X } from 'lucide-react';
import type { QuestionOption } from '../../../types/database';

interface MultipleChoiceQuestionProps {
  options: QuestionOption[];
  selectedIds: string[];
  disabled: boolean;
  revealed: boolean;
  correctOptionIds: string[];
  onToggle: (optionId: string) => void;
}

export function MultipleChoiceQuestion({
  options,
  selectedIds,
  disabled,
  revealed,
  correctOptionIds,
  onToggle,
}: MultipleChoiceQuestionProps) {
  const selectedSet = new Set(selectedIds);
  const correctSet = new Set(correctOptionIds);

  return (
    <div className="flex flex-col gap-2.5" role="group">
      <p className="text-xs text-slate-500">
        Selecciona todas las opciones correctas.
      </p>
      {options.map((option) => {
        const isSelected = selectedSet.has(option.id);
        const isExpected = correctSet.has(option.id);
        const isCorrectPick = revealed && isSelected && isExpected;
        const isMissedPick = revealed && !isSelected && isExpected;
        const isWrongPick = revealed && isSelected && !isExpected;

        let containerClass =
          'border-slate-200 bg-white text-slate-900 hover:border-teal-600 hover:bg-teal-50/40';
        if (isCorrectPick) {
          containerClass = 'border-emerald-600 bg-emerald-50 text-emerald-950';
        } else if (isWrongPick) {
          containerClass = 'border-red-600 bg-red-50 text-red-950';
        } else if (isMissedPick) {
          containerClass = 'border-amber-500 bg-amber-50 text-amber-950';
        } else if (isSelected) {
          containerClass = 'border-teal-700 bg-teal-50 text-teal-950';
        }

        return (
          <button
            key={option.id}
            type="button"
            role="checkbox"
            aria-checked={isSelected}
            disabled={disabled}
            onClick={() => onToggle(option.id)}
            className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-default ${containerClass}`}
          >
            <span className="flex items-center gap-3 min-w-0">
              <span
                className={`flex h-5 w-5 items-center justify-center rounded border transition-colors shrink-0 ${
                  isCorrectPick
                    ? 'border-emerald-700 bg-emerald-700 text-white'
                    : isWrongPick
                      ? 'border-red-700 bg-red-700 text-white'
                      : isSelected
                        ? 'border-teal-700 bg-teal-700 text-white'
                        : 'border-slate-300 bg-white text-transparent'
                }`}
                aria-hidden="true"
              >
                {isWrongPick ? <X className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
              </span>
              <span className="font-medium leading-snug">{option.label}</span>
            </span>

            {isCorrectPick && (
              <span className="text-xs font-medium text-emerald-700 whitespace-nowrap shrink-0">
                Correcta
              </span>
            )}
            {isMissedPick && (
              <span className="text-xs font-medium text-amber-800 whitespace-nowrap shrink-0">
                También correcta
              </span>
            )}
            {isWrongPick && (
              <span className="text-xs font-medium text-red-700 whitespace-nowrap shrink-0">
                No corresponde
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
