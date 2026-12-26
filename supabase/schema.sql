-- =============================================================================
-- LinguaFrame — Esquema inicial para Supabase (PostgreSQL)
-- Modelo normalizado con catálogo reutilizable de videos en Yandex Cloud Object Storage
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. Tipos enumerados
-- -----------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'question_type') then
    create type public.question_type as enum (
      'true_false',
      'single_choice',
      'multiple_choice'
    );
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 2. Catálogo reutilizable de videos (Yandex Cloud Object Storage / S3)
-- -----------------------------------------------------------------------------
create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) > 0),
  storage_provider text not null default 'yandex' check (storage_provider in ('yandex')),
  bucket_name text not null check (char_length(trim(bucket_name)) > 0),
  object_key text not null unique check (char_length(trim(object_key)) > 0),
  thumbnail_key text,
  video_url text not null check (video_url ~ '^https://([a-z0-9-]+\.)?storage\.yandexcloud\.net/'),
  duration_seconds numeric(10, 2) not null check (duration_seconds > 0),
  thumbnail_url text check (
    thumbnail_url is null or thumbnail_url ~ '^https://([a-z0-9-]+\.)?storage\.yandexcloud\.net/'
  ),
  language text,
  level text,
  created_at timestamptz not null default now()
);

create index if not exists idx_videos_created_at
  on public.videos (created_at desc);

-- -----------------------------------------------------------------------------
-- 3. Actividades (enlace dinámico público vía {titulo}-{short_id})
-- -----------------------------------------------------------------------------
create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  short_id text not null unique check (short_id ~ '^[a-z0-9]{6}$'),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  video_id uuid not null references public.videos (id) on delete restrict,
  title text not null check (char_length(trim(title)) > 0),
  is_published boolean not null default false,
  -- Columnas opcionales útiles para la ficha pública:
  description text,
  language text,
  level text,
  created_at timestamptz not null default now()
);

create index if not exists idx_activities_video_id
  on public.activities (video_id);

create index if not exists idx_activities_published_created
  on public.activities (is_published, created_at desc);

-- -----------------------------------------------------------------------------
-- 4. Checkpoints / pausas en marcas de tiempo exactas
-- -----------------------------------------------------------------------------
create table if not exists public.activity_checkpoints (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities (id) on delete cascade,
  timestamp_seconds numeric(10, 2) not null check (timestamp_seconds >= 0),
  order_index integer not null check (order_index >= 0),
  created_at timestamptz not null default now(),
  constraint uq_activity_checkpoint_time unique (activity_id, timestamp_seconds)
);

create index if not exists idx_checkpoints_activity_order
  on public.activity_checkpoints (activity_id, order_index asc);

-- -----------------------------------------------------------------------------
-- 5. Preguntas por checkpoint (1:N)
-- -----------------------------------------------------------------------------
-- Contrato de JSON esperado:
--   options_json:
--     true_false      -> [{"id":"true","label":"Verdadero"},{"id":"false","label":"Falso"}]
--     single_choice   -> [{"id":"opt_1","label":"..."}, {"id":"opt_2","label":"..."}]
--     multiple_choice -> [{"id":"opt_1","label":"..."}, {"id":"opt_2","label":"..."}]
--
--   correct_answer_json:
--     true_false      -> {"optionId":"true"}  o  {"optionId":"false"}
--     single_choice   -> {"optionId":"opt_2"}
--     multiple_choice -> {"optionIds":["opt_1","opt_3"]}
create table if not exists public.checkpoint_questions (
  id uuid primary key default gen_random_uuid(),
  checkpoint_id uuid not null references public.activity_checkpoints (id) on delete cascade,
  question_type public.question_type not null,
  prompt text not null check (char_length(trim(prompt)) > 0),
  options_json jsonb not null default '[]'::jsonb,
  correct_answer_json jsonb not null,
  explanation text,
  created_at timestamptz not null default now(),
  constraint chk_options_array check (jsonb_typeof(options_json) = 'array'),
  constraint chk_correct_object check (jsonb_typeof(correct_answer_json) = 'object')
);

create index if not exists idx_questions_checkpoint_id
  on public.checkpoint_questions (checkpoint_id);

-- =============================================================================
-- 6. RLS (Row Level Security) — PREPARADO PARA FASE DE AUTENTICACIÓN (/login)
-- =============================================================================
-- En esta primera fase de MVP de diseño/flujo, mantener RLS desactivado o
-- con políticas abiertas solo en entorno de desarrollo local.
-- Cuando se active Supabase Auth en /login, descomentar el bloque siguiente:
--
-- alter table public.videos enable row level security;
-- alter table public.activities enable row level security;
-- alter table public.activity_checkpoints enable row level security;
-- alter table public.checkpoint_questions enable row level security;
--
-- -- Lectura pública de actividades publicadas y sus dependencias:
-- create policy "public_read_published_activities"
--   on public.activities for select
--   using (is_published = true);
--
-- create policy "public_read_videos_of_published_activities"
--   on public.videos for select
--   using (
--     exists (
--       select 1 from public.activities a
--       where a.video_id = videos.id and a.is_published = true
--     )
--   );
--
-- create policy "public_read_checkpoints_of_published_activities"
--   on public.activity_checkpoints for select
--   using (
--     exists (
--       select 1 from public.activities a
--       where a.id = activity_checkpoints.activity_id and a.is_published = true
--     )
--   );
--
-- create policy "public_read_questions_of_published_activities"
--   on public.checkpoint_questions for select
--   using (
--     exists (
--       select 1 from public.activity_checkpoints c
--       join public.activities a on a.id = c.activity_id
--       where c.id = checkpoint_questions.checkpoint_id and a.is_published = true
--     )
--   );
--
-- -- Escritura / gestión completa para docentes autenticados:
-- create policy "teacher_manage_videos"
--   on public.videos for all
--   to authenticated
--   using (true)
--   with check (true);
--
-- create policy "teacher_manage_activities"
--   on public.activities for all
--   to authenticated
--   using (true)
--   with check (true);
--
-- create policy "teacher_manage_checkpoints"
--   on public.activity_checkpoints for all
--   to authenticated
--   using (true)
--   with check (true);
--
-- create policy "teacher_manage_questions"
--   on public.checkpoint_questions for all
--   to authenticated
--   using (true)
--   with check (true);
