export type ActivityKind = 'multiple-choice' | 'fill-blank' | 'vocab-card';

export interface VocabItem {
  id: string;
  term: string;
  pronunciation: string;
  partOfSpeech: string;
  translation: string;
  example: string;
  exampleTranslation: string;
}

export interface TranscriptCue {
  id: string;
  startTime: number;
  endTime: number;
  speaker: string;
  text: string;
  translation: string;
  vocabIds?: string[];
}

export interface LessonActivity {
  id: string;
  timestamp: number;
  kind: ActivityKind;
  title: string;
  prompt: string;
  options?: string[];
  correctOptionIndex?: number;
  answerText?: string;
  hint?: string;
  vocabId?: string;
  explanation: string;
}

export type VideoSourceType = 'guided-scene' | 'youtube' | 'direct-video';

export interface VideoLesson {
  id: string;
  title: string;
  language: string;
  level: string;
  teacher: string;
  description: string;
  duration: number;
  thumbnail: string;
  sourceType: VideoSourceType;
  videoUrl?: string;
  transcript: TranscriptCue[];
  vocabulary: VocabItem[];
  activities: LessonActivity[];
  createdAt: string;
}

export interface SavedWord {
  id: string;
  lessonId: string;
  lessonTitle: string;
  language: string;
  term: string;
  pronunciation: string;
  partOfSpeech: string;
  translation: string;
  example: string;
  exampleTranslation: string;
  mastered: boolean;
  savedAt: string;
}

export interface ActivityProgress {
  activityId: string;
  lessonId: string;
  completed: boolean;
  correct: boolean;
  selectedOptionIndex?: number;
  enteredAnswer?: string;
}

export type AppView = 'player' | 'library' | 'word-bank' | 'studio';
