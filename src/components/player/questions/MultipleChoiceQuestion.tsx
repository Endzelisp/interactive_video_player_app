'use client';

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
      <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-app-ink/50">
        Select all correct options.
      </p>
      {options.map((option) => {
        const isSelected = selectedSet.has(option.id);
        const isExpected = correctSet.has(option.id);
        const isCorrectPick = revealed && isSelected && isExpected;
        const isMissedPick = revealed && !isSelected && isExpected;
        const isWrongPick = revealed && isSelected && !isExpected;

        let containerClass =
          'border-app-line/[0.12] bg-app-bg text-app-ink hover:border-app-accent/60 hover:bg-app-accent/10';
        if (isCorrectPick) {
          containerClass = 'border-emerald-500/60 bg-emerald-500/15 text-[color:var(--theme-status-ok)]';
        } else if (isWrongPick) {
          containerClass = 'border-red-500/60 bg-red-500/15 text-[color:var(--theme-status-danger)]';
        } else if (isMissedPick) {
          containerClass = 'border-amber-500/60 bg-amber-500/15 text-[color:var(--theme-status-warn)]';
        } else if (isSelected) {
          containerClass = 'border-app-accent bg-app-accent/15 text-app-heading';
        }

        return (
          <button
            key={option.id}
            type="button"
            role="checkbox"
            aria-checked={isSelected}
            disabled={disabled}
            onClick={() => onToggle(option.id)}
            className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-[6px] border px-4 py-2.5 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent disabled:cursor-default ${containerClass}`}
          >
            <span className="flex items-center gap-3 min-w-0">
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-[4px] border transition-colors shrink-0 ${
                  isCorrectPick
                    ? 'border-emerald-500 bg-emerald-500 text-white'
                    : isWrongPick
                      ? 'border-red-500 bg-red-500 text-white'
                      : isSelected
                        ? 'border-app-accent bg-app-accent text-app-accent-ink'
                        : 'border-app-line/25 bg-transparent text-transparent'
                }`}
                aria-hidden="true"
              >
                {isWrongPick ? <X className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
              </span>
              <span className="font-medium leading-snug">{option.label}</span>
            </span>

            {isCorrectPick && (
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[color:var(--theme-status-ok)] whitespace-nowrap shrink-0">
                Correct
              </span>
            )}
            {isMissedPick && (
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[color:var(--theme-status-warn)] whitespace-nowrap shrink-0">
                Also correct
              </span>
            )}
            {isWrongPick && (
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[color:var(--theme-status-danger)] whitespace-nowrap shrink-0">
                Not correct
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
