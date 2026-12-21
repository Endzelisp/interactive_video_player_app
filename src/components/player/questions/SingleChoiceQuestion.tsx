'use client';

import { Check, X } from 'lucide-react';
import type { QuestionOption } from '../../../types/database';

interface SingleChoiceQuestionProps {
  options: QuestionOption[];
  selectedIds: string[];
  disabled: boolean;
  revealed: boolean;
  correctOptionId?: string;
  onSelect: (optionId: string) => void;
}

export function SingleChoiceQuestion({
  options,
  selectedIds,
  disabled,
  revealed,
  correctOptionId,
  onSelect,
}: SingleChoiceQuestionProps) {
  const selected = selectedIds[0];

  return (
    <div className="flex flex-col gap-2.5" role="radiogroup">
      {options.map((option, idx) => {
        const isSelected = selected === option.id;
        const isCorrect = revealed && correctOptionId === option.id;
        const isWrongSelection = revealed && isSelected && correctOptionId !== option.id;
        const letter = String.fromCharCode(65 + idx);

        let containerClass =
          'border-slate-200 bg-white text-slate-900 hover:border-teal-600 hover:bg-teal-50/40';
        if (isCorrect) {
          containerClass = 'border-emerald-600 bg-emerald-50 text-emerald-950';
        } else if (isWrongSelection) {
          containerClass = 'border-red-600 bg-red-50 text-red-950';
        } else if (isSelected) {
          containerClass = 'border-teal-700 bg-teal-50 text-teal-950';
        }

        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={disabled}
            onClick={() => onSelect(option.id)}
            className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-default ${containerClass}`}
          >
            <span className="flex items-center gap-3 min-w-0">
              <span
                className={`flex h-6 w-6 items-center justify-center rounded border text-xs font-mono font-medium shrink-0 ${
                  isSelected && !revealed
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : isCorrect
                      ? 'border-emerald-700 bg-emerald-700 text-white'
                      : isWrongSelection
                        ? 'border-red-700 bg-red-700 text-white'
                        : 'border-slate-300 bg-slate-50 text-slate-600'
                }`}
                aria-hidden="true"
              >
                {letter}
              </span>
              <span className="font-medium leading-snug">{option.label}</span>
            </span>

            {isCorrect && (
              <span className="flex items-center gap-1 text-xs font-medium text-emerald-700 whitespace-nowrap shrink-0">
                <Check className="h-4 w-4" aria-hidden="true" />
                Correct
              </span>
            )}
            {isWrongSelection && (
              <span className="flex items-center gap-1 text-xs font-medium text-red-700 whitespace-nowrap shrink-0">
                <X className="h-4 w-4" aria-hidden="true" />
                Incorrect
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
