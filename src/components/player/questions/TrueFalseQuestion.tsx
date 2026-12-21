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
          'border-white/[0.1] bg-[#141416] text-[#F4F4F6] hover:border-[#FF5C35]/60 hover:bg-[#FF5C35]/10';
        if (isCorrect) {
          containerClass = 'border-emerald-500/60 bg-emerald-500/15 text-emerald-100';
        } else if (isWrongSelection) {
          containerClass = 'border-red-500/60 bg-red-500/15 text-red-100';
        } else if (isSelected) {
          containerClass = 'border-[#FF5C35] bg-[#FF5C35]/15 text-white';
        }

        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={disabled}
            onClick={() => onSelect(option.id)}
            className={`flex min-h-[48px] items-center justify-between gap-3 rounded-[6px] border px-4 py-3 text-left text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF5C35] disabled:cursor-default ${containerClass}`}
          >
            <span>{option.label}</span>
            {isCorrect ? (
              <span className="flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.06em] text-emerald-300 whitespace-nowrap shrink-0">
                <Check className="h-4 w-4" aria-hidden="true" />
                Correct
              </span>
            ) : isWrongSelection ? (
              <span className="flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.06em] text-red-300 whitespace-nowrap shrink-0">
                <X className="h-4 w-4" aria-hidden="true" />
                Incorrect
              </span>
            ) : (
              <span
                className={`h-4 w-4 rounded-full border transition-colors shrink-0 ${
                  isSelected
                    ? 'border-[5px] border-[#FF5C35] bg-[#141416]'
                    : 'border-white/25 bg-transparent'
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
