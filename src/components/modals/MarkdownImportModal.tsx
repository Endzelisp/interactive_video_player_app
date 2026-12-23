'use client';

import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Upload,
  X,
} from 'lucide-react';
import { QUESTION_TYPE_LABELS } from '@/types/database';
import {
  buildAiPromptTemplate,
  parseQuestionsMarkdown,
  type ImportedCheckpointDraft,
} from '@/utils/markdownImport';

interface MarkdownImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingCheckpointCount: number;
  videoTitle?: string | null;
  videoDurationSeconds?: number | null;
  onImport: (
    checkpoints: ImportedCheckpointDraft[],
    mode: 'merge' | 'replace',
    importedQuestionCount: number,
  ) => void;
}

const SAMPLE_PLACEHOLDER = `Question 1: Which mental health condition is mentioned in winter?
type: single choice
time: 00:35
options:
- Seasonal affective disorder (SAD)
- Chronic insomnia
- General anxiety disorder
correct_answer: Seasonal affective disorder (SAD)`;

export function MarkdownImportModal({
  isOpen,
  onClose,
  existingCheckpointCount,
  videoTitle,
  videoDurationSeconds,
  onImport,
}: MarkdownImportModalProps) {
  const [activeTab, setActiveTab] = useState<'import' | 'guide'>('import');
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    openerRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const timer = window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 30);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      openerRef.current?.focus();
    };
  }, [isOpen, onClose]);

  const parseResult = useMemo(
    () => parseQuestionsMarkdown(rawText, videoDurationSeconds),
    [rawText, videoDurationSeconds],
  );

  const promptTemplate = useMemo(
    () => buildAiPromptTemplate(videoDurationSeconds, videoTitle),
    [videoDurationSeconds, videoTitle],
  );

  if (!isOpen) return null;

  const canImport =
    rawText.trim().length > 0 &&
    parseResult.validQuestions > 0 &&
    parseResult.errorCount === 0 &&
    parseResult.globalErrors.length === 0;

  const loadFile = async (file: File) => {
    setFileError(null);
    const lowerName = file.name.toLowerCase();
    if (
      !lowerName.endsWith('.md') &&
      !lowerName.endsWith('.markdown') &&
      !lowerName.endsWith('.txt')
    ) {
      setFileError('Please choose a .md, .markdown, or .txt file.');
      return;
    }
    try {
      const content = await file.text();
      setRawText(content);
      setFileName(file.name);
      setActiveTab('import');
    } catch {
      setFileError('Could not read the selected file.');
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void loadFile(file);
    }
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(promptTemplate);
    } catch {
      // Ignore if clipboard is blocked inside iframe sandbox
    }
    setCopiedPrompt(true);
    window.setTimeout(() => setCopiedPrompt(false), 2000);
  };

  const handleConfirmImport = () => {
    if (!canImport) return;
    const effectiveMode = existingCheckpointCount > 0 ? importMode : 'replace';
    onImport(parseResult.checkpoints, effectiveMode, parseResult.validQuestions);
    setRawText('');
    setFileName(null);
    setFileError(null);
    setActiveTab('import');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px] sm:p-6"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="md-import-title"
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-app-line/[0.12] bg-app-surface text-app-ink shadow-2xl"
      >
        {/* Modal header */}
        <div className="flex items-start justify-between gap-4 border-b border-app-line/[0.08] px-6 py-4">
          <div className="min-w-0">
            <h2
              id="md-import-title"
              className="font-display text-lg font-bold tracking-[-0.02em] text-app-heading"
            >
              Import questions from Markdown
            </h2>
            <p className="mt-1 text-xs text-app-ink/60">
              Paste AI-generated text or upload a .md file to populate pauses in the editor before saving.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import dialog"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border border-app-line/[0.12] bg-app-bg text-app-ink/65 transition-colors hover:border-app-line/30 hover:text-app-heading focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Internal tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-app-line/[0.08] px-6 py-3">
          <div
            role="tablist"
            aria-label="Markdown import sections"
            className="inline-flex items-center gap-1 rounded-[6px] border border-app-line/[0.1] bg-app-bg p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'import'}
              onClick={() => setActiveTab('import')}
              className={`inline-flex min-h-[34px] items-center gap-2 rounded-[4px] px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent ${
                activeTab === 'import'
                  ? 'bg-app-accent text-app-accent-ink'
                  : 'text-app-ink/60 hover:text-app-heading'
              }`}
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Import
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'guide'}
              onClick={() => setActiveTab('guide')}
              className={`inline-flex min-h-[34px] items-center gap-2 rounded-[4px] px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent ${
                activeTab === 'guide'
                  ? 'bg-app-accent text-app-accent-ink'
                  : 'text-app-ink/60 hover:text-app-heading'
              }`}
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              AI Prompt &amp; Guide
            </button>
          </div>

          {activeTab === 'import' && (
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".md,.markdown,.txt,text/markdown,text/plain"
                className="sr-only"
                onChange={(event) => {
                  const chosen = event.target.files?.[0];
                  if (chosen) void loadFile(chosen);
                  event.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[4px] border border-app-line/[0.14] bg-app-bg px-3 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-app-ink transition-colors hover:border-app-line/30 hover:text-app-heading whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Upload .md file
              </button>
            </div>
          )}
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {activeTab === 'import' ? (
            <div className="flex flex-col gap-5">
              {/* Textarea + Drag & Drop zone */}
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className="flex flex-col gap-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="md-import-textarea"
                    className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-ink/70"
                  >
                    Markdown content
                  </label>
                  <div className="flex items-center gap-3 font-mono text-[11px] text-app-ink/55">
                    {fileName && <span className="truncate max-w-[200px]">{fileName}</span>}
                    {rawText && (
                      <button
                        type="button"
                        onClick={() => {
                          setRawText('');
                          setFileName(null);
                          setFileError(null);
                        }}
                        className="font-bold uppercase tracking-[0.06em] text-app-ink/65 underline decoration-dotted underline-offset-4 hover:text-app-heading whitespace-nowrap"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                <textarea
                  ref={textareaRef}
                  id="md-import-textarea"
                  rows={8}
                  value={rawText}
                  onChange={(event) => {
                    setRawText(event.target.value);
                    setFileError(null);
                  }}
                  placeholder={SAMPLE_PLACEHOLDER}
                  className={`w-full resize-y rounded-[6px] border bg-app-bg p-3.5 font-mono text-xs leading-relaxed text-app-ink placeholder:text-app-ink/30 focus:outline-none focus:ring-2 focus:ring-app-accent/20 ${
                    isDragging
                      ? 'border-app-accent ring-2 ring-app-accent/25'
                      : 'border-app-line/[0.14] focus:border-app-accent'
                  }`}
                />

                {fileError && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 text-xs text-[color:var(--theme-status-danger)]"
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{fileError}</span>
                  </div>
                )}
              </div>

              {/* Conditional mode selector when editor already has pauses */}
              {existingCheckpointCount > 0 && (
                <div className="flex flex-col gap-2 border-t border-app-line/[0.08] pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-xs text-app-ink/65">
                    This activity already has{' '}
                    <span className="font-mono font-bold tabular-nums text-app-heading">
                      {existingCheckpointCount}
                    </span>{' '}
                    pause{existingCheckpointCount === 1 ? '' : 's'}.
                  </div>
                  <div
                    role="radiogroup"
                    aria-label="How to handle existing pauses"
                    className="inline-flex items-center gap-1 rounded-[6px] border border-app-line/[0.1] bg-app-bg p-1 self-start sm:self-auto"
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={importMode === 'merge'}
                      onClick={() => setImportMode('merge')}
                      className={`min-h-[34px] rounded-[4px] px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.06em] transition-colors whitespace-nowrap shrink-0 ${
                        importMode === 'merge'
                          ? 'bg-app-accent text-app-accent-ink'
                          : 'text-app-ink/60 hover:text-app-heading'
                      }`}
                    >
                      Add to existing
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={importMode === 'replace'}
                      onClick={() => setImportMode('replace')}
                      className={`min-h-[34px] rounded-[4px] px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.06em] transition-colors whitespace-nowrap shrink-0 ${
                        importMode === 'replace'
                          ? 'bg-app-accent text-app-accent-ink'
                          : 'text-app-ink/60 hover:text-app-heading'
                      }`}
                    >
                      Replace existing
                    </button>
                  </div>
                </div>
              )}

              {/* Live preview & validation */}
              <div className="flex flex-col gap-3 border-t border-app-line/[0.08] pt-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-app-heading">
                    Preview
                  </h3>
                  {rawText.trim().length > 0 && (
                    <p className="font-mono text-[11px] tabular-nums text-app-ink/60">
                      {parseResult.totalQuestions} question{parseResult.totalQuestions === 1 ? '' : 's'}
                      <span aria-hidden="true"> · </span>
                      {parseResult.checkpoints.length} pause{parseResult.checkpoints.length === 1 ? '' : 's'}
                      {parseResult.errorCount > 0 && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="font-bold text-[color:var(--theme-status-danger)]">
                            {parseResult.errorCount} error{parseResult.errorCount === 1 ? '' : 's'}
                          </span>
                        </>
                      )}
                      {parseResult.warningCount > 0 && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="font-bold text-[color:var(--theme-status-warn)]">
                            {parseResult.warningCount} warning{parseResult.warningCount === 1 ? '' : 's'}
                          </span>
                        </>
                      )}
                    </p>
                  )}
                </div>

                {rawText.trim().length === 0 ? (
                  <p className="py-4 text-xs leading-relaxed text-app-ink/50">
                    Paste your Markdown above or drop a <span className="font-mono">.md</span> file to preview parsed questions here. Need a template? Open the{' '}
                    <button
                      type="button"
                      onClick={() => setActiveTab('guide')}
                      className="font-semibold text-app-accent-text underline underline-offset-4"
                    >
                      AI Prompt &amp; Guide
                    </button>{' '}
                    tab.
                  </p>
                ) : parseResult.globalErrors.length > 0 ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-lg border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs text-[color:var(--theme-status-danger)]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{parseResult.globalErrors[0]}</span>
                  </div>
                ) : (
                  <ol className="flex max-h-64 flex-col divide-y divide-app-line/[0.08] overflow-y-auto rounded-lg border border-app-line/[0.08] bg-app-bg/50">
                    {parseResult.questions.map((item) => {
                      const hasError = item.errors.length > 0;
                      const hasWarning = !hasError && item.warnings.length > 0;
                      return (
                        <li key={`${item.label}-${item.index}`} className="flex flex-col gap-1.5 px-4 py-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 font-mono text-[11px] text-app-ink/60">
                              <span className="font-bold tabular-nums text-app-accent-text">
                                {item.timestampLabel}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-app-heading">{item.label}</span>
                              {item.question_type && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{QUESTION_TYPE_LABELS[item.question_type]}</span>
                                </>
                              )}
                            </div>

                            {hasError ? (
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[color:var(--theme-status-danger)]">
                                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                Error
                              </span>
                            ) : hasWarning ? (
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[color:var(--theme-status-warn)]">
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                Warning
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[color:var(--theme-status-ok)]">
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                Ready
                              </span>
                            )}
                          </div>

                          <p className="line-clamp-2 text-xs font-medium text-app-heading">
                            {item.prompt || '(Missing question text)'}
                          </p>

                          {!hasError && (
                            <p className="font-mono text-[10px] tabular-nums text-app-ink/50">
                              {item.options_json.length} option{item.options_json.length === 1 ? '' : 's'}
                              <span aria-hidden="true"> · </span>
                              {item.correctCount} correct
                              {item.explanation ? ' · includes explanation' : ''}
                            </p>
                          )}

                          {item.errors.map((err, i) => (
                            <p
                              key={i}
                              className="text-xs text-[color:var(--theme-status-danger)]"
                            >
                              {err}
                            </p>
                          ))}
                          {item.warnings.map((warn, i) => (
                            <p
                              key={i}
                              className="text-xs text-[color:var(--theme-status-warn)]"
                            >
                              {warn}
                            </p>
                          ))}
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-2 text-xs leading-relaxed text-app-ink/70">
                <p>
                  Copy this prompt and paste it into any AI along with your video or transcript. It tells the AI to return questions in the exact format this importer reads.
                </p>
                <p className="font-mono text-[11px] text-app-ink/55">
                  Supported types: single choice · multiple choice · true/false · optional explanation
                </p>
              </div>

              <div className="overflow-hidden rounded-lg border border-app-line/[0.1] bg-app-bg">
                <div className="flex items-center justify-between gap-3 border-b border-app-line/[0.08] px-4 py-2.5">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-app-ink/60">
                    AI Prompt Template
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyPrompt}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[4px] bg-app-accent px-3 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-app-accent-ink transition-colors hover:bg-app-accent-hover whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent"
                  >
                    {copiedPrompt ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy prompt
                      </>
                    )}
                  </button>
                </div>
                <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-xs leading-relaxed text-app-ink/85">
                  {promptTemplate}
                </pre>
              </div>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-app-line/[0.08] bg-app-bg/40 px-6 py-4">
          <p className="text-xs text-app-ink/55">
            {existingCheckpointCount > 0 && activeTab === 'import' && importMode === 'replace'
              ? 'Existing pauses will be replaced in the editor.'
              : 'Questions load into the editor for review before saving.'}
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[40px] items-center rounded-[4px] border border-app-line/[0.14] bg-app-bg px-4 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-app-ink/80 transition-colors hover:border-app-line/30 hover:text-app-heading whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!canImport}
              onClick={handleConfirmImport}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-[4px] bg-app-accent px-5 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-accent-ink transition-colors hover:bg-app-accent-hover disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent"
            >
              Import {parseResult.validQuestions > 0 ? parseResult.validQuestions : ''} question
              {parseResult.validQuestions === 1 ? '' : 's'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
