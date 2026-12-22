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
    <div className="grid grid-cols-2 gap-2.5 sm:gap-3" role="radiogroup">
      {options.map((option) => {
        const isSelected = selected === option.id;
        const isCorrect = revealed && correctOptionId === option.id;
        const isWrongSelection = revealed && isSelected && correctOptionId !== option.id;

        let containerClass =
          'border-app-line/[0.12] bg-app-bg text-app-ink hover:border-app-accent/60 hover:bg-app-accent/10';
        if (isCorrect) {
          containerClass = 'border-emerald-500/60 bg-emerald-500/15 text-[color:var(--theme-status-ok)]';
        } else if (isWrongSelection) {
          containerClass = 'border-red-500/60 bg-red-500/15 text-[color:var(--theme-status-danger)]';
        } else if (isSelected) {
          containerClass = 'border-app-accent bg-app-accent/15 text-app-heading';
        }

        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={disabled}
            onClick={() => onSelect(option.id)}
            className={`flex min-h-[38px] items-center justify-center gap-2 rounded-[6px] border px-3 py-2 text-center text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent disabled:cursor-default ${containerClass}`}
          >
            <span>{option.label}</span>
            {isCorrect && (
              <span className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.06em] text-[color:var(--theme-status-ok)] whitespace-nowrap shrink-0">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Correct
              </span>
            )}
            {isWrongSelection && (
              <span className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.06em] text-[color:var(--theme-status-danger)] whitespace-nowrap shrink-0">
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Incorrect
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
