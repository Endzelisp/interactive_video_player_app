import {
  TRUE_FALSE_OPTIONS,
  type CheckpointQuestionRow,
  type QuestionOption,
  type QuestionType,
} from '@/types/database';
import { formatTimestamp, generateId } from '@/utils/media';

export interface ImportedQuestionDraft extends Omit<CheckpointQuestionRow, 'checkpoint_id'> {}

export interface ImportedCheckpointDraft {
  id: string;
  timestamp_seconds: number;
  questions: ImportedQuestionDraft[];
}

export interface ParsedImportQuestion {
  index: number;
  label: string;
  timestampSeconds: number | null;
  timestampLabel: string;
  question_type: QuestionType | null;
  prompt: string;
  options_json: QuestionOption[];
  correct_answer_json: { optionId: string } | { optionIds: string[] } | null;
  explanation: string;
  correctCount: number;
  errors: string[];
  warnings: string[];
}

export interface MarkdownParseResult {
  questions: ParsedImportQuestion[];
  checkpoints: ImportedCheckpointDraft[];
  totalQuestions: number;
  validQuestions: number;
  errorCount: number;
  warningCount: number;
  globalErrors: string[];
}

type FieldKey = 'type' | 'time' | 'options' | 'correct_answer' | 'explanation';

interface RawQuestionBlock {
  number: string;
  headerPrompt: string;
  lines: string[];
}

const QUESTION_HEADER_RE = /^(?:#{1,6}\s*)?(?:\*\*)?question\s+(\d+)\s*:(?:\*\*)?\s*(.*)$/i;
const FIELD_LINE_RE =
  /^(?:\*\*)?(type|time|timestamp|options|correct_answer|correct_answers|correct answer|correct answers|answer|explanation)(?:\*\*)?\s*:\s*(.*)$/i;
const HORIZONTAL_RULE_RE = /^(?:-{3,}|\*{3,}|_{3,})(?:\s+.*)?$/;
const BULLET_LINE_RE = /^\s*[-*]\s+(.+)$/;

function stripWrappingFormatting(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length >= 4 && trimmed.startsWith('**') && trimmed.endsWith('**')) {
    return trimmed.slice(2, -2).trim();
  }
  return trimmed;
}

function normalizeFieldKey(rawKey: string): FieldKey | null {
  const key = rawKey.trim().toLowerCase().replace(/[\s_]+/g, '_');
  if (key === 'type') return 'type';
  if (key === 'time' || key === 'timestamp') return 'time';
  if (key === 'options') return 'options';
  if (
    key === 'correct_answer' ||
    key === 'correct_answers' ||
    key === 'answer'
  ) {
    return 'correct_answer';
  }
  if (key === 'explanation') return 'explanation';
  return null;
}

export function normalizeQuestionType(raw: string): QuestionType | null {
  const cleaned = stripWrappingFormatting(raw)
    .toLowerCase()
    .replace(/[`'"]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (
    cleaned === 'single choice' ||
    cleaned === 'single_choice' ||
    cleaned === 'single-choice' ||
    cleaned === 'single'
  ) {
    return 'single_choice';
  }
  if (
    cleaned === 'multiple choice' ||
    cleaned === 'multiple_choice' ||
    cleaned === 'multiple-choice' ||
    cleaned === 'multi choice' ||
    cleaned === 'multi_choice' ||
    cleaned === 'multiple'
  ) {
    return 'multiple_choice';
  }
  if (
    cleaned === 'true/false' ||
    cleaned === 'true / false' ||
    cleaned === 'true false' ||
    cleaned === 'true_false' ||
    cleaned === 'true-false' ||
    cleaned === 't/f' ||
    cleaned === 'tf'
  ) {
    return 'true_false';
  }
  return null;
}

export function parseTimestampToSeconds(raw: string): number | null {
  const cleaned = stripWrappingFormatting(raw).replace(/[`'"]/g, '').trim();
  if (!cleaned) return null;

  if (/^\d+(?:\.\d+)?$/.test(cleaned)) {
    const val = Number.parseFloat(cleaned);
    return Number.isFinite(val) && val >= 0 ? Math.round(val * 100) / 100 : null;
  }

  const parts = cleaned.split(':').map((p) => p.trim());
  if (parts.length === 2) {
    const [mm, ss] = parts;
    if (!/^\d+$/.test(mm) || !/^\d+(?:\.\d+)?$/.test(ss)) return null;
    const mins = Number.parseInt(mm, 10);
    const secs = Number.parseFloat(ss);
    if (secs < 0 || secs >= 60) return null;
    return Math.round((mins * 60 + secs) * 100) / 100;
  }

  if (parts.length === 3) {
    const [hh, mm, ss] = parts;
    if (!/^\d+$/.test(hh) || !/^\d+$/.test(mm) || !/^\d+(?:\.\d+)?$/.test(ss)) {
      return null;
    }
    const hours = Number.parseInt(hh, 10);
    const mins = Number.parseInt(mm, 10);
    const secs = Number.parseFloat(ss);
    if (mins < 0 || mins >= 60 || secs < 0 || secs >= 60) return null;
    return Math.round((hours * 3600 + mins * 60 + secs) * 100) / 100;
  }

  return null;
}

function matchOptionId(options: QuestionOption[], target: string): string | null {
  const trimmed = stripWrappingFormatting(target);
  if (!trimmed) return null;

  const exact = options.find((opt) => opt.label.trim() === trimmed);
  if (exact) return exact.id;

  const lowered = trimmed.toLowerCase();
  const ci = options.find((opt) => opt.label.trim().toLowerCase() === lowered);
  return ci ? ci.id : null;
}

function matchTrueFalseId(target: string): 'true' | 'false' | null {
  const lowered = stripWrappingFormatting(target).toLowerCase();
  if (
    lowered === 'true' ||
    lowered === 't' ||
    lowered === 'yes' ||
    lowered === 'verdadero'
  ) {
    return 'true';
  }
  if (
    lowered === 'false' ||
    lowered === 'f' ||
    lowered === 'no' ||
    lowered === 'falso'
  ) {
    return 'false';
  }
  return null;
}

function splitIntoQuestionBlocks(rawText: string): RawQuestionBlock[] {
  const lines = rawText.replace(/\r\n?/g, '\n').split('\n');
  const blocks: RawQuestionBlock[] = [];
  let current: RawQuestionBlock | null = null;

  for (const line of lines) {
    const trimmed = line.trim();

    const headerMatch = trimmed.match(QUESTION_HEADER_RE);
    if (headerMatch) {
      if (current) blocks.push(current);
      current = {
        number: headerMatch[1],
        headerPrompt: headerMatch[2].trim(),
        lines: [],
      };
      continue;
    }

    if (HORIZONTAL_RULE_RE.test(trimmed)) {
      if (current) {
        blocks.push(current);
        current = null;
      }
      continue;
    }

    if (current) {
      current.lines.push(line);
    }
  }

  if (current) blocks.push(current);
  return blocks;
}

function parseSingleBlock(
  block: RawQuestionBlock,
  arrayIndex: number,
  maxVideoSeconds?: number | null,
): ParsedImportQuestion {
  const label = `Question ${block.number}`;
  const errors: string[] = [];
  const warnings: string[] = [];

  const promptLines: string[] = block.headerPrompt ? [block.headerPrompt] : [];
  let rawType = '';
  let rawTime = '';
  const rawOptions: string[] = [];
  const rawAnswers: string[] = [];
  const explanationLines: string[] = [];

  let activeSection: FieldKey | 'prompt' = 'prompt';

  for (const line of block.lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const fieldMatch = trimmed.match(FIELD_LINE_RE);
    if (fieldMatch) {
      const key = normalizeFieldKey(fieldMatch[1]);
      const value = fieldMatch[2].trim();
      if (key) {
        activeSection = key;
        if (key === 'type' && value) rawType = value;
        if (key === 'time' && value) rawTime = value;
        if (key === 'correct_answer' && value) rawAnswers.push(value);
        if (key === 'explanation' && value) explanationLines.push(value);
        if (key === 'options' && value) {
          const inlineBullet = value.match(BULLET_LINE_RE);
          rawOptions.push(inlineBullet ? inlineBullet[1].trim() : value);
        }
        continue;
      }
    }

    const bulletMatch = line.match(BULLET_LINE_RE);
    if (activeSection === 'options') {
      if (bulletMatch) {
        rawOptions.push(bulletMatch[1].trim());
      } else {
        rawOptions.push(trimmed);
      }
      continue;
    }

    if (activeSection === 'correct_answer') {
      if (bulletMatch) {
        rawAnswers.push(bulletMatch[1].trim());
      } else {
        rawAnswers.push(trimmed);
      }
      continue;
    }

    if (activeSection === 'explanation') {
      explanationLines.push(trimmed);
      continue;
    }

    if (activeSection === 'prompt') {
      promptLines.push(trimmed);
      continue;
    }

    if (activeSection === 'type' && !rawType) {
      rawType = trimmed;
    } else if (activeSection === 'time' && !rawTime) {
      rawTime = trimmed;
    }
  }

  const prompt = promptLines.join(' ').trim();
  if (!prompt) {
    errors.push('Missing question prompt.');
  }

  const questionType = normalizeQuestionType(rawType);
  if (!rawType) {
    errors.push('Missing "type" field (single choice, multiple choice, or true/false).');
  } else if (!questionType) {
    errors.push(
      `Unsupported type "${rawType}". Use "single choice", "multiple choice", or "true/false".`,
    );
  }

  const timestampSeconds = parseTimestampToSeconds(rawTime);
  if (!rawTime) {
    errors.push('Missing "time" field (e.g. 00:35).');
  } else if (timestampSeconds === null) {
    errors.push(`Invalid time format "${rawTime}". Use MM:SS or HH:MM:SS.`);
  } else if (
    typeof maxVideoSeconds === 'number' &&
    Number.isFinite(maxVideoSeconds) &&
    maxVideoSeconds > 0 &&
    timestampSeconds > maxVideoSeconds
  ) {
    warnings.push(
      `Time ${formatTimestamp(timestampSeconds)} exceeds video duration (${formatTimestamp(maxVideoSeconds)}).`,
    );
  }

  let options: QuestionOption[] = [];
  let correctAnswer: { optionId: string } | { optionIds: string[] } | null = null;
  let correctCount = 0;

  if (questionType === 'true_false') {
    options = TRUE_FALSE_OPTIONS.map((opt) => ({ ...opt }));
    if (rawAnswers.length === 0) {
      errors.push('Missing "correct_answer" (True or False).');
    } else if (rawAnswers.length > 1) {
      errors.push('True/false questions can only have one correct answer.');
    } else {
      const tfId = matchTrueFalseId(rawAnswers[0]);
      if (!tfId) {
        errors.push(`Invalid true/false answer "${rawAnswers[0]}". Use "True" or "False".`);
      } else {
        correctAnswer = { optionId: tfId };
        correctCount = 1;
      }
    }
  } else if (questionType === 'single_choice' || questionType === 'multiple_choice') {
    options = rawOptions
      .map((label) => label.trim())
      .filter((label) => label.length > 0)
      .map((label) => ({
        id: generateId('opt'),
        label,
      }));

    if (options.length < 2) {
      errors.push('Add at least two options under "options:".');
    }

    if (rawAnswers.length === 0) {
      errors.push('Missing "correct_answer" field.');
    } else if (options.length >= 2) {
      const matchedIds: string[] = [];
      for (const ans of rawAnswers) {
        const matched = matchOptionId(options, ans);
        if (!matched) {
          errors.push(`Correct answer "${ans}" does not match any listed option.`);
        } else if (!matchedIds.includes(matched)) {
          matchedIds.push(matched);
        }
      }

      if (questionType === 'single_choice') {
        if (matchedIds.length > 1) {
          errors.push(
            'Single choice questions must have exactly one correct answer. Change type to "multiple choice" if several apply.',
          );
        } else if (matchedIds.length === 1) {
          correctAnswer = { optionId: matchedIds[0] };
          correctCount = 1;
        }
      } else if (matchedIds.length > 0) {
        correctAnswer = { optionIds: matchedIds };
        correctCount = matchedIds.length;
      }
    }
  }

  return {
    index: arrayIndex,
    label,
    timestampSeconds,
    timestampLabel: timestampSeconds !== null ? formatTimestamp(timestampSeconds) : '--:--',
    question_type: questionType,
    prompt,
    options_json: options,
    correct_answer_json: correctAnswer,
    explanation: explanationLines.join(' ').trim(),
    correctCount,
    errors,
    warnings,
  };
}

export function parseQuestionsMarkdown(
  rawText: string,
  maxVideoSeconds?: number | null,
): MarkdownParseResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      questions: [],
      checkpoints: [],
      totalQuestions: 0,
      validQuestions: 0,
      errorCount: 0,
      warningCount: 0,
      globalErrors: [],
    };
  }

  const blocks = splitIntoQuestionBlocks(rawText);
  if (blocks.length === 0) {
    return {
      questions: [],
      checkpoints: [],
      totalQuestions: 0,
      validQuestions: 0,
      errorCount: 1,
      warningCount: 0,
      globalErrors: [
        'No questions found. Start each item with "Question 1:", "Question 2:", etc.',
      ],
    };
  }

  const parsed = blocks.map((block, idx) =>
    parseSingleBlock(block, idx, maxVideoSeconds),
  );

  // Group valid questions sharing the same exact timestamp into a single pause checkpoint.
  const grouped = new Map<number, ImportedCheckpointDraft>();
  let validQuestions = 0;
  let errorCount = 0;
  let warningCount = 0;

  for (const item of parsed) {
    errorCount += item.errors.length;
    warningCount += item.warnings.length;

    if (
      item.errors.length > 0 ||
      item.timestampSeconds === null ||
      !item.question_type ||
      !item.correct_answer_json
    ) {
      continue;
    }

    validQuestions += 1;
    const key = Math.round(item.timestampSeconds * 100) / 100;
    const draftQuestion: ImportedQuestionDraft = {
      id: generateId('q'),
      question_type: item.question_type,
      prompt: item.prompt,
      options_json: item.options_json.map((o) => ({ ...o })),
      correct_answer_json:
        'optionIds' in item.correct_answer_json
          ? { optionIds: [...item.correct_answer_json.optionIds] }
          : { optionId: item.correct_answer_json.optionId },
      explanation: item.explanation || '',
    };

    const existing = grouped.get(key);
    if (existing) {
      existing.questions.push(draftQuestion);
    } else {
      grouped.set(key, {
        id: generateId('cp'),
        timestamp_seconds: key,
        questions: [draftQuestion],
      });
    }
  }

  const checkpoints = Array.from(grouped.values()).sort(
    (a, b) => a.timestamp_seconds - b.timestamp_seconds,
  );

  return {
    questions: parsed,
    checkpoints,
    totalQuestions: parsed.length,
    validQuestions,
    errorCount,
    warningCount,
    globalErrors: [],
  };
}

export function buildAiPromptTemplate(
  videoDurationSeconds?: number | null,
  videoTitle?: string | null,
): string {
  const durationLine =
    typeof videoDurationSeconds === 'number' &&
    Number.isFinite(videoDurationSeconds) &&
    videoDurationSeconds > 0
      ? `All timestamps must be within the video duration (00:00 to ${formatTimestamp(videoDurationSeconds)}).`
      : 'Use accurate MM:SS timestamps matching when the answer appears in the video.';

  const videoContext = videoTitle?.trim()
    ? ` for the video "${videoTitle.trim()}"`
    : ' for this video';

  return `Create an interactive video quiz${videoContext} using strictly the Markdown format below. Do not add extra commentary, bold formatting, or numbering inside option lines.

Rules:
- Start each item with "Question N: <question text>".
- Allowed values for "type": single choice, multiple choice, true/false.
- ${durationLine}
- Every value in "correct_answer" must match one of the listed options character-for-character.
- For "single choice" and "true/false", write one answer on the same line after "correct_answer:".
- For "multiple choice", list each correct answer on its own line starting with "- ".
- You may optionally include "explanation: <short feedback>" after "correct_answer".
- End with "--- end" on the last line.

Format example:
Question 1: Why does the speaker recommend morning study sessions?
type: single choice
time: 00:35
options:
- Memory recall is sharper early in the day
- Fewer books are available at night
- Libraries close before noon
correct_answer: Memory recall is sharper early in the day

Question 2: The speaker mentions taking a short break every hour.
type: true/false
time: 01:12
options:
- True
- False
correct_answer: True

Question 3: Which two habits are highlighted in the summary?
type: multiple choice
time: 02:40
options:
- Reading out loud
- Reviewing notes the next morning
- Skipping difficult vocabulary
correct_answer:
- Reading out loud
- Reviewing notes the next morning

--- end`;
}
