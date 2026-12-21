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
            className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-[6px] border px-4 py-2.5 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF5C35] disabled:cursor-default ${containerClass}`}
          >
            <span className="flex items-center gap-3 min-w-0">
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-[4px] border text-xs font-mono font-bold shrink-0 ${
                  isSelected && !revealed
                    ? 'border-[#FF5C35] bg-[#FF5C35] text-[#141416]'
                    : isCorrect
                      ? 'border-emerald-400 bg-emerald-500 text-[#141416]'
                      : isWrongSelection
                        ? 'border-red-400 bg-red-500 text-[#141416]'
                        : 'border-white/15 bg-white/[0.04] text-[#F4F4F6]/65'
                }`}
                aria-hidden="true"
              >
                {letter}
              </span>
              <span className="font-medium leading-snug">{option.label}</span>
            </span>

            {isCorrect && (
              <span className="flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.06em] text-emerald-300 whitespace-nowrap shrink-0">
                <Check className="h-4 w-4" aria-hidden="true" />
                Correct
              </span>
            )}
            {isWrongSelection && (
              <span className="flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.06em] text-red-300 whitespace-nowrap shrink-0">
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
