'use client';

import { useState, useEffect } from 'react';
import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import {
  QUESTION_TYPE_LABELS,
  type CheckpointQuestionRow,
} from '../../../types/database';
import { validateQuestionAnswer } from '../../../utils/media';
import { TrueFalseQuestion } from './TrueFalseQuestion';
import { SingleChoiceQuestion } from './SingleChoiceQuestion';
import { MultipleChoiceQuestion } from './MultipleChoiceQuestion';

interface QuestionRendererProps {
  question: CheckpointQuestionRow;
  indexLabel?: string;
  onValidated: (isCorrect: boolean) => void;
  actionButtonLabel: string;
  onPrimaryAction: () => void;
}

export function QuestionRenderer({
  question,
  indexLabel,
  onValidated,
  actionButtonLabel,
  onPrimaryAction,
}: QuestionRendererProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);

  useEffect(() => {
    setSelectedIds([]);
    setSubmitted(false);
    setIsCorrect(null);
  }, [question.id]);

  const handleSingleSelect = (optionId: string) => {
    if (submitted) return;
    setSelectedIds([optionId]);
  };

  const handleMultiToggle = (optionId: string) => {
    if (submitted) return;
    setSelectedIds((prev) =>
      prev.includes(optionId)
        ? prev.filter((id) => id !== optionId)
        : [...prev, optionId],
    );
  };

  const handleSubmit = () => {
    if (selectedIds.length === 0) return;
    const correct = validateQuestionAnswer(
      question.question_type,
      selectedIds,
      question.correct_answer_json,
    );
    setSubmitted(true);
    setIsCorrect(correct);
    onValidated(correct);
  };

  const handleRetry = () => {
    setSelectedIds([]);
    setSubmitted(false);
    setIsCorrect(null);
  };

  const correctOptionId =
    'optionId' in question.correct_answer_json
      ? question.correct_answer_json.optionId
      : undefined;
  const correctOptionIds =
    'optionIds' in question.correct_answer_json
      ? question.correct_answer_json.optionIds
      : [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.06em] text-app-ink/55">
          {indexLabel && (
            <>
              <span className="tabular-nums text-app-ink/75">{indexLabel}</span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span>{QUESTION_TYPE_LABELS[question.question_type]}</span>
        </div>
        <h3 className="font-display text-base font-semibold leading-snug text-app-heading sm:text-lg">
          {question.prompt}
        </h3>
      </div>

      {question.question_type === 'true_false' && (
        <TrueFalseQuestion
          options={question.options_json}
          selectedIds={selectedIds}
          disabled={submitted}
          revealed={submitted}
          correctOptionId={correctOptionId}
          onSelect={handleSingleSelect}
        />
      )}

      {question.question_type === 'single_choice' && (
        <SingleChoiceQuestion
          options={question.options_json}
          selectedIds={selectedIds}
          disabled={submitted}
          revealed={submitted}
          correctOptionId={correctOptionId}
          onSelect={handleSingleSelect}
        />
      )}

      {question.question_type === 'multiple_choice' && (
        <MultipleChoiceQuestion
          options={question.options_json}
          selectedIds={selectedIds}
          disabled={submitted}
          revealed={submitted}
          correctOptionIds={correctOptionIds}
          onToggle={handleMultiToggle}
        />
      )}

      {submitted && isCorrect !== null && (
        <div
          className={`flex items-start gap-3 rounded-[6px] border px-4 py-3 text-sm ${
            isCorrect
              ? 'border-emerald-500/40 bg-emerald-500/15 text-[color:var(--theme-status-ok)]'
              : 'border-red-500/40 bg-red-500/15 text-[color:var(--theme-status-danger)]'
          }`}
          role="status"
          aria-live="polite"
        >
          {isCorrect ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <div className="flex flex-col gap-1">
            <span className="font-semibold">
              {isCorrect ? 'Correct answer' : 'Review your answer'}
            </span>
            {question.explanation && (
              <p className="text-sm leading-relaxed opacity-90">{question.explanation}</p>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-app-line/[0.08] pt-3">
        <div>
          {submitted && !isCorrect && (
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-[4px] border border-app-line/[0.14] bg-app-bg px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-app-ink/80 transition-colors hover:border-app-line/30 hover:text-app-heading whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Try again
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {!submitted ? (
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={handleSubmit}
              className="inline-flex min-h-[40px] items-center justify-center rounded-[4px] bg-app-accent px-5 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-app-accent-ink transition-colors hover:bg-app-accent-hover disabled:cursor-not-allowed disabled:bg-app-line/15 disabled:text-app-ink/35 whitespace-nowrap shrink-0"
            >
              Check answer
            </button>
          ) : (
            <button
              type="button"
              onClick={onPrimaryAction}
              className="inline-flex min-h-[40px] items-center justify-center rounded-[4px] bg-app-accent px-5 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-app-accent-ink transition-colors hover:bg-app-accent-hover whitespace-nowrap shrink-0"
            >
              {actionButtonLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
