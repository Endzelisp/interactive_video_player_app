'use client';

import { Check, X } from 'lucide-react';
import type { QuestionOption } from '../../../types/database';

interface TrueFalseQuestionProps {
  options: QuestionOption[];
  selectedIds: string[];
  disabled: boolean;
  revealed: boolean;
  correctOptionId?: string;
  onSelect: (optionId: string) => void;
}

export function TrueFalseQuestion({
  options,
  selectedIds,
  disabled,
  revealed,
  correctOptionId,
  onSelect,
}: TrueFalseQuestionProps) {
  const selected = selectedIds[0];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="radiogroup">
      {options.map((option) => {
        const isSelected = selected === option.id;
        const isCorrect = revealed && correctOptionId === option.id;
        const isWrongSelection = revealed && isSelected && correctOptionId !== option.id;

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
            className={`flex min-h-[48px] items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-default ${containerClass}`}
          >
            <span>{option.label}</span>
            {isCorrect ? (
              <span className="flex items-center gap-1 text-xs font-medium text-emerald-700 whitespace-nowrap shrink-0">
                <Check className="h-4 w-4" aria-hidden="true" />
                Correct
              </span>
            ) : isWrongSelection ? (
              <span className="flex items-center gap-1 text-xs font-medium text-red-700 whitespace-nowrap shrink-0">
                <X className="h-4 w-4" aria-hidden="true" />
                Incorrect
              </span>
            ) : (
              <span
                className={`h-4 w-4 rounded-full border transition-colors shrink-0 ${
                  isSelected
                    ? 'border-[5px] border-teal-700 bg-white'
                    : 'border-slate-300 bg-white'
                }`}
                aria-hidden="true"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
