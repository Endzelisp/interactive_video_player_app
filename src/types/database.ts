// =============================================================================
// Tipos estrictos de base de datos — alineados 1:1 con supabase/schema.sql
// =============================================================================

export type QuestionType = 'true_false' | 'single_choice' | 'multiple_choice';

export interface QuestionOption {
  id: string;
  label: string;
}

export type CorrectAnswerJson =
  | { optionId: string }
  | { optionIds: string[] };

export interface VideoRow {
  id: string;
  title: string;
  storage_provider: 'yandex';
  bucket_name: string;
  object_key: string;
  thumbnail_key: string | null;
  video_url: string;
  duration_seconds: number;
  thumbnail_url: string | null;
  language: string | null;
  level: string | null;
  created_at: string;
}

export interface ActivityRow {
  id: string;
  short_id: string;
  slug: string;
  video_id: string;
  title: string;
  is_published: boolean;
  description: string | null;
  language: string | null;
  level: string | null;
  created_at: string;
}

export interface ActivityCheckpointRow {
  id: string;
  activity_id: string;
  timestamp_seconds: number;
  order_index: number;
}

export interface CheckpointQuestionRow {
  id: string;
  checkpoint_id: string;
  question_type: QuestionType;
  prompt: string;
  options_json: QuestionOption[];
  correct_answer_json: CorrectAnswerJson;
  explanation: string | null;
}

export interface CheckpointWithQuestions extends ActivityCheckpointRow {
  questions: CheckpointQuestionRow[];
}

export interface ActivityBundle {
  activity: ActivityRow;
  video: VideoRow;
  checkpoints: CheckpointWithQuestions[];
}

export interface DatabaseSchema {
  public: {
    Tables: {
      videos: {
        Row: VideoRow;
        Insert: Omit<VideoRow, 'id' | 'created_at'> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<VideoRow, 'id' | 'created_at'>>;
      };
      activities: {
        Row: ActivityRow;
        Insert: Omit<ActivityRow, 'id' | 'created_at'> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<ActivityRow, 'id' | 'created_at'>>;
      };
      activity_checkpoints: {
        Row: ActivityCheckpointRow;
        Insert: Omit<ActivityCheckpointRow, 'id'> & { id?: string };
        Update: Partial<Omit<ActivityCheckpointRow, 'id'>>;
      };
      checkpoint_questions: {
        Row: CheckpointQuestionRow;
        Insert: Omit<CheckpointQuestionRow, 'id'> & { id?: string };
        Update: Partial<Omit<CheckpointQuestionRow, 'id'>>;
      };
    };
  };
}

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  true_false: 'True / False',
  single_choice: 'Single choice',
  multiple_choice: 'Multiple choice',
};

export const TRUE_FALSE_OPTIONS: QuestionOption[] = [
  { id: 'true', label: 'True' },
  { id: 'false', label: 'False' },
];
