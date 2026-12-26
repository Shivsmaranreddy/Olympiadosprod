-- OlympiadOS Migration 0001: Normalized PostgreSQL Schema (32 Core Tables)
-- Status: PROPOSED — Review and validate before applying to Supabase.
-- Note: Zero fabricated seed URLs, dates, or mock data are inserted.

create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. IDENTITY & PREFERENCES (User-Owned)
-- ============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  role text not null default 'student' check (role in ('student', 'reviewer', 'admin')),
  avatar_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

create table if not exists public.user_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  theme text not null default 'dark' check (theme in ('light', 'dark', 'system')),
  timezone text not null default 'Asia/Kolkata',
  week_starts_on smallint not null default 1 check (week_starts_on between 0 and 6),
  allow_overlapping_blocks boolean not null default false,
  mastery_weights jsonb not null default '{"conceptual":0.25,"formula":0.20,"pyq":0.30,"revision":0.15,"confidence":0.10}'::jsonb,
  default_revision_intervals_days integer[] not null default array[1, 3, 7, 14, 30],
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

-- ============================================================================
-- 2. SOURCE REGISTRY & VERIFICATION (Reference + Governance)
-- ============================================================================

create table if not exists public.source_registry (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete set null,
  original_title text not null check (length(trim(original_title)) > 0),
  publisher text not null check (length(trim(publisher)) > 0),
  source_url text not null check (source_url ~ '^https://[^\s]+$'),
  competition_code text not null check (length(trim(competition_code)) > 0),
  year integer check (year is null or (year between 1900 and 2100)),
  publication_date date,
  last_verified_at timestamptz,
  verification_status text not null default 'needs_verification'
    check (verification_status in ('official', 'needs_verification', 'rejected')),
  copyright_classification text not null default 'unknown'
    check (copyright_classification in ('public_domain', 'open_license', 'official_free_access', 'fair_use_reference', 'restricted_do_not_copy', 'unknown')),
  source_type text not null default 'syllabus'
    check (source_type in ('syllabus', 'regulations', 'question_paper', 'answer_key', 'guidelines', 'research_standard', 'other')),
  notes text not null default '',
  is_public_reference boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  unique (source_url, competition_code)
);

create index if not exists idx_source_registry_comp_status
  on public.source_registry (competition_code, verification_status);
create index if not exists idx_source_registry_owner
  on public.source_registry (owner_id);

create table if not exists public.source_verification_history (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.source_registry(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  previous_status text check (previous_status in ('official', 'needs_verification', 'rejected')),
  new_status text not null check (new_status in ('official', 'needs_verification', 'rejected')),
  rationale text not null default '',
  verified_at timestamptz not null default now()
);

create index if not exists idx_source_verif_source_time
  on public.source_verification_history (source_id, verified_at desc);

-- ============================================================================
-- 3. COMPETITION & SYLLABUS HIERARCHY
-- Reference records have owner_id IS NULL and is_official = true.
-- User-created custom competitions/subjects have owner_id = auth.uid().
-- ============================================================================

create table if not exists public.competitions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete cascade,
  code text not null check (length(trim(code)) > 0),
  name text not null check (length(trim(name)) > 0),
  description text not null default '',
  is_official boolean not null default false,
  official_source_id uuid references public.source_registry(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  check ((is_official = true and owner_id is null) or (is_official = false and owner_id is not null))
);

create unique index if not exists idx_competitions_official_code
  on public.competitions (lower(code)) where owner_id is null;
create unique index if not exists idx_competitions_user_code
  on public.competitions (owner_id, lower(code)) where owner_id is not null;

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions(id) on delete cascade,
  owner_id uuid references public.profiles(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  description text not null default '',
  sort_order integer not null default 0,
  source_id uuid references public.source_registry(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

create index if not exists idx_subjects_comp on public.subjects (competition_id, sort_order);

create table if not exists public.chapters (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  owner_id uuid references public.profiles(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

create index if not exists idx_chapters_subject on public.chapters (subject_id, sort_order);

create table if not exists public.topics (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  owner_id uuid references public.profiles(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  description text not null default '',
  sort_order integer not null default 0,
  source_id uuid references public.source_registry(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

create index if not exists idx_topics_chapter on public.topics (chapter_id, sort_order);

create table if not exists public.subtopics (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.topics(id) on delete cascade,
  owner_id uuid references public.profiles(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

create index if not exists idx_subtopics_topic on public.subtopics (topic_id, sort_order);

-- ============================================================================
-- 4. PYQ LABORATORY, VARIANTS & PRACTICE ENGINE
-- Official PYQs strictly separated from generated question_variants.
-- ============================================================================

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete cascade,
  competition_id uuid not null references public.competitions(id) on delete cascade,
  source_id uuid references public.source_registry(id) on delete restrict,
  is_official_pyq boolean not null default false,
  year integer check (year is null or (year between 1900 and 2100)),
  problem_code text not null default '',
  question_type text not null check (question_type in ('proof', 'numerical', 'mcq', 'coding', 'experimental', 'short_answer')),
  difficulty text not null default 'unrated' check (difficulty in ('unrated', 'introductory', 'intermediate', 'advanced', 'olympiad')),
  original_wording text not null check (length(trim(original_wording)) > 0),
  verified_solution text,
  official_answer_key text,
  answer_unit text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  -- Enforce official PYQs always link to a Source Registry entry
  check (is_official_pyq = false or source_id is not null)
);

create index if not exists idx_questions_comp_year on public.questions (competition_id, year desc);
create index if not exists idx_questions_owner on public.questions (owner_id);

create table if not exists public.question_topics (
  question_id uuid not null references public.questions(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  primary key (question_id, topic_id)
);

create table if not exists public.question_variants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  origin_question_id uuid not null references public.questions(id) on delete cascade,
  template_expression text not null,
  parameter_definitions jsonb not null default '{}'::jsonb,
  generated_parameters jsonb not null default '{}'::jsonb,
  governing_equations text not null default '',
  computed_answer text not null,
  expected_unit text not null default '',
  validation_status text not null default 'pending' check (validation_status in ('pending', 'valid', 'rejected')),
  validation_report jsonb not null default '{}'::jsonb,
  -- Generated variants can never be labeled official
  is_official boolean not null default false check (is_official = false),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

create index if not exists idx_variants_owner_origin on public.question_variants (owner_id, origin_question_id);

create table if not exists public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  competition_id uuid references public.competitions(id) on delete set null,
  title text not null check (length(trim(title)) > 0),
  mode text not null default 'custom' check (mode in ('custom', 'exam_simulation', 'timed_drill', 'untimed')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  target_duration_seconds integer check (target_duration_seconds is null or target_duration_seconds > 0),
  elapsed_seconds integer not null default 0 check (elapsed_seconds >= 0),
  lap_timestamps_json jsonb not null default '[]'::jsonb,
  status text not null default 'active' check (status in ('active', 'paused', 'completed', 'abandoned')),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

create index if not exists idx_practice_sessions_owner_start
  on public.practice_sessions (owner_id, started_at desc);

create table if not exists public.session_questions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  session_id uuid not null references public.practice_sessions(id) on delete cascade,
  question_id uuid references public.questions(id) on delete set null,
  variant_id uuid references public.question_variants(id) on delete set null,
  sort_order integer not null default 0,
  time_spent_seconds integer not null default 0 check (time_spent_seconds >= 0),
  check ((question_id is not null) or (variant_id is not null))
);

create index if not exists idx_session_questions_session on public.session_questions (session_id, sort_order);

create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  question_id uuid references public.questions(id) on delete set null,
  variant_id uuid references public.question_variants(id) on delete set null,
  session_id uuid references public.practice_sessions(id) on delete set null,
  submitted_answer text not null default '',
  is_correct boolean,
  is_bookmarked boolean not null default false,
  confidence_level smallint check (confidence_level is null or (confidence_level between 1 and 5)),
  started_at timestamptz not null default now(),
  submitted_at timestamptz not null default now(),
  elapsed_seconds integer not null default 0 check (elapsed_seconds >= 0),
  error_reflection text not null default '',
  created_at timestamptz not null default now(),
  version integer not null default 1,
  check ((question_id is not null) or (variant_id is not null)),
  check (submitted_at >= started_at)
);

create index if not exists idx_attempts_owner_time on public.attempts (owner_id, submitted_at desc);
create index if not exists idx_attempts_question on public.attempts (question_id);

-- ============================================================================
-- 5. KNOWLEDGE MANAGEMENT
-- ============================================================================

create table if not exists public.formulas (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete set null,
  source_id uuid references public.source_registry(id) on delete set null,
  title text not null check (length(trim(title)) > 0),
  latex_expression text not null check (length(trim(latex_expression)) > 0),
  variables_json jsonb not null default '[]'::jsonb,
  si_units text not null default '',
  derivation_markdown text not null default '',
  tags text[] not null default array[]::text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete set null,
  question_id uuid references public.questions(id) on delete set null,
  title text not null check (length(trim(title)) > 0),
  content_markdown text not null default '',
  tags text[] not null default array[]::text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete cascade,
  competition_id uuid references public.competitions(id) on delete set null,
  source_id uuid references public.source_registry(id) on delete restrict,
  title text not null check (length(trim(title)) > 0),
  resource_kind text not null check (resource_kind in ('syllabus', 'book', 'paper', 'dataset', 'guide', 'link')),
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  competition_id uuid references public.competitions(id) on delete set null,
  source_id uuid references public.source_registry(id) on delete set null,
  title text not null check (length(trim(title)) > 0),
  storage_bucket text not null default 'olympiados-documents',
  storage_path text not null unique,
  mime_type text not null default 'application/pdf',
  file_size_bytes bigint not null check (file_size_bytes >= 0),
  sha256_checksum text,
  category text not null default 'general',
  offline_pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

create table if not exists public.mindmaps (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  competition_id uuid references public.competitions(id) on delete set null,
  title text not null check (length(trim(title)) > 0),
  nodes_json jsonb not null default '[]'::jsonb,
  edges_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

create table if not exists public.flowcharts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete set null,
  title text not null check (length(trim(title)) > 0),
  mermaid_source text not null default 'flowchart TD\n  Start --> End',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

-- ============================================================================
-- 6. SCHEDULING & TIMETABLE (Separate Entities: Schedules, Events, Tasks, Sessions)
-- ============================================================================

create table if not exists public.schedules (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  kind text not null default 'study_block' check (kind in ('daily_routine', 'school_hours', 'study_block', 'custom_recurring')),
  day_of_week smallint not null check (day_of_week between 0 and 6),
  start_minute integer not null check (start_minute between 0 and 1439),
  end_minute integer not null check (end_minute between 1 and 1440 and end_minute > start_minute),
  timezone text not null default 'Asia/Kolkata',
  competition_id uuid references public.competitions(id) on delete set null,
  allow_overlap boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

create index if not exists idx_schedules_owner_day on public.schedules (owner_id, day_of_week, start_minute);

create table if not exists public.schedule_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  competition_id uuid references public.competitions(id) on delete set null,
  title text not null check (length(trim(title)) > 0),
  event_type text not null default 'study' check (event_type in ('exam', 'deadline', 'holiday', 'milestone', 'study', 'other')),
  start_at timestamptz not null,
  end_at timestamptz not null,
  timezone text not null default 'Asia/Kolkata',
  rrule text,
  allow_overlap boolean not null default false,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  check (end_at > start_at)
);

create index if not exists idx_schedule_events_owner_start on public.schedule_events (owner_id, start_at);

create table if not exists public.study_tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  competition_id uuid references public.competitions(id) on delete set null,
  subject_id uuid references public.subjects(id) on delete set null,
  chapter_id uuid references public.chapters(id) on delete set null,
  topic_id uuid references public.topics(id) on delete set null,
  title text not null check (length(trim(title)) > 0),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'critical')),
  deadline_at timestamptz,
  estimated_minutes integer not null default 45 check (estimated_minutes > 0),
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'completed', 'postponed', 'archived')),
  postponement_history jsonb not null default '[]'::jsonb,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

create index if not exists idx_study_tasks_owner_status_deadline
  on public.study_tasks (owner_id, status, deadline_at);

create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  task_id uuid references public.study_tasks(id) on delete set null,
  competition_id uuid references public.competitions(id) on delete set null,
  topic_id uuid references public.topics(id) on delete set null,
  started_at timestamptz not null,
  ended_at timestamptz,
  planned_minutes integer not null default 0 check (planned_minutes >= 0),
  actual_minutes integer not null default 0 check (actual_minutes >= 0),
  session_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  check (ended_at is null or ended_at >= started_at)
);

create index if not exists idx_study_sessions_owner_start
  on public.study_sessions (owner_id, started_at desc);

-- ============================================================================
-- 7. REVISION & MASTERY ANALYTICS
-- ============================================================================

create table if not exists public.revision_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete set null,
  question_id uuid references public.questions(id) on delete set null,
  title text not null check (length(trim(title)) > 0),
  interval_days integer not null default 1 check (interval_days > 0),
  next_due_at timestamptz not null,
  last_reviewed_at timestamptz,
  status text not null default 'scheduled' check (status in ('scheduled', 'overdue', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

create index if not exists idx_revision_items_owner_due on public.revision_items (owner_id, next_due_at);

create table if not exists public.revision_history (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  revision_item_id uuid not null references public.revision_items(id) on delete cascade,
  reviewed_at timestamptz not null default now(),
  outcome_rating smallint check (outcome_rating is null or (outcome_rating between 1 and 5)),
  previous_interval_days integer not null,
  next_interval_days integer not null,
  notes text not null default ''
);

create table if not exists public.mastery_records (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  conceptual_score numeric(5,2) not null default 0 check (conceptual_score between 0 and 100),
  formula_score numeric(5,2) not null default 0 check (formula_score between 0 and 100),
  pyq_score numeric(5,2) not null default 0 check (pyq_score between 0 and 100),
  revision_score numeric(5,2) not null default 0 check (revision_score between 0 and 100),
  confidence_score numeric(5,2) not null default 0 check (confidence_score between 0 and 100),
  composite_mastery numeric(5,2) not null default 0 check (composite_mastery between 0 and 100),
  manual_override_reason text,
  change_history jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  unique (owner_id, topic_id)
);

create table if not exists public.performance_snapshots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  competition_id uuid references public.competitions(id) on delete set null,
  period_start date not null,
  period_end date not null,
  questions_attempted integer not null default 0 check (questions_attempted >= 0),
  questions_solved integer not null default 0 check (questions_solved >= 0),
  avg_solve_seconds integer check (avg_solve_seconds is null or avg_solve_seconds >= 0),
  planned_minutes integer not null default 0 check (planned_minutes >= 0),
  actual_minutes integer not null default 0 check (actual_minutes >= 0),
  created_at timestamptz not null default now(),
  check (period_end >= period_start)
);

-- ============================================================================
-- 8. ISEF SCIENTIFIC RESEARCH WORKSPACE
-- ============================================================================

create table if not exists public.research_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  competition_id uuid references public.competitions(id) on delete set null,
  title text not null check (length(trim(title)) > 0),
  research_question text not null default '',
  hypothesis text not null default '',
  research_gap text not null default '',
  methodology text not null default '',
  experimental_design text not null default '',
  results_analysis text not null default '',
  milestones_json jsonb not null default '[]'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'active', 'analysis', 'writing', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

create table if not exists public.experiments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid not null references public.research_projects(id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  logbook_entry text not null default '',
  dataset_metadata jsonb not null default '{}'::jsonb,
  observation_type text not null default 'original_observation'
    check (observation_type in ('original_observation', 'replicated_test', 'calibration')),
  conducted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

create table if not exists public.literature_sources (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid not null references public.research_projects(id) on delete cascade,
  source_registry_id uuid references public.source_registry(id) on delete set null,
  title text not null check (length(trim(title)) > 0),
  authors text not null default '',
  doi_or_url text not null default '',
  publication_year integer check (publication_year is null or (publication_year between 1800 and 2100)),
  published_finding_summary text not null default '',
  citation_text text not null default '',
  claim_origin text not null default 'published_finding' check (claim_origin = 'published_finding'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);
