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
      <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#F4F4F6]/45">
        Select all correct options.
      </p>
      {options.map((option) => {
        const isSelected = selectedSet.has(option.id);
        const isExpected = correctSet.has(option.id);
        const isCorrectPick = revealed && isSelected && isExpected;
        const isMissedPick = revealed && !isSelected && isExpected;
        const isWrongPick = revealed && isSelected && !isExpected;

        let containerClass =
          'border-white/[0.1] bg-[#141416] text-[#F4F4F6] hover:border-[#FF5C35]/60 hover:bg-[#FF5C35]/10';
        if (isCorrectPick) {
          containerClass = 'border-emerald-500/60 bg-emerald-500/15 text-emerald-100';
        } else if (isWrongPick) {
          containerClass = 'border-red-500/60 bg-red-500/15 text-red-100';
        } else if (isMissedPick) {
          containerClass = 'border-amber-400/60 bg-amber-400/15 text-amber-100';
        } else if (isSelected) {
          containerClass = 'border-[#FF5C35] bg-[#FF5C35]/15 text-white';
        }

        return (
          <button
            key={option.id}
            type="button"
            role="checkbox"
            aria-checked={isSelected}
            disabled={disabled}
            onClick={() => onToggle(option.id)}
            className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-[6px] border px-4 py-2.5 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF5C35] disabled:cursor-default ${containerClass}`}
          >
            <span className="flex items-center gap-3 min-w-0">
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-[4px] border transition-colors shrink-0 ${
                  isCorrectPick
                    ? 'border-emerald-400 bg-emerald-500 text-[#141416]'
                    : isWrongPick
                      ? 'border-red-400 bg-red-500 text-[#141416]'
                      : isSelected
                        ? 'border-[#FF5C35] bg-[#FF5C35] text-[#141416]'
                        : 'border-white/25 bg-transparent text-transparent'
                }`}
                aria-hidden="true"
              >
                {isWrongPick ? <X className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
              </span>
              <span className="font-medium leading-snug">{option.label}</span>
            </span>

            {isCorrectPick && (
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-emerald-300 whitespace-nowrap shrink-0">
                Correct
              </span>
            )}
            {isMissedPick && (
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-amber-300 whitespace-nowrap shrink-0">
                Also correct
              </span>
            )}
            {isWrongPick && (
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-red-300 whitespace-nowrap shrink-0">
                Not correct
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
