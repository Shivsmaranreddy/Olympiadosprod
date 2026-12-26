-- OlympiadOS Migration 0002: Row Level Security (RLS) Policies
-- Status: PROPOSED — Review and validate before applying to Supabase.
-- Policy rule: Every exposed table has RLS enabled. User-owned tables enforce
-- strict auth.uid() ownership across SELECT, INSERT, UPDATE, and DELETE.

-- Enable RLS across all 32 tables
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.source_registry enable row level security;
alter table public.source_verification_history enable row level security;
alter table public.competitions enable row level security;
alter table public.subjects enable row level security;
alter table public.chapters enable row level security;
alter table public.topics enable row level security;
alter table public.subtopics enable row level security;
alter table public.questions enable row level security;
alter table public.question_topics enable row level security;
alter table public.question_variants enable row level security;
alter table public.practice_sessions enable row level security;
alter table public.session_questions enable row level security;
alter table public.attempts enable row level security;
alter table public.formulas enable row level security;
alter table public.notes enable row level security;
alter table public.resources enable row level security;
alter table public.documents enable row level security;
alter table public.mindmaps enable row level security;
alter table public.flowcharts enable row level security;
alter table public.schedules enable row level security;
alter table public.schedule_events enable row level security;
alter table public.study_tasks enable row level security;
alter table public.study_sessions enable row level security;
alter table public.revision_items enable row level security;
alter table public.revision_history enable row level security;
alter table public.mastery_records enable row level security;
alter table public.performance_snapshots enable row level security;
alter table public.research_projects enable row level security;
alter table public.experiments enable row level security;
alter table public.literature_sources enable row level security;

-- Helper: admin check for verified official reference curation (cannot be forged by clients)
create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Profiles & Preferences (strict self-ownership)
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id and role = 'student');
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id and role = (select role from public.profiles where id = auth.uid()));
create policy "profiles_delete_own" on public.profiles
  for delete using (auth.uid() = id);

create policy "prefs_select_own" on public.user_preferences
  for select using (auth.uid() = user_id);
create policy "prefs_insert_own" on public.user_preferences
  for insert with check (auth.uid() = user_id);
create policy "prefs_update_own" on public.user_preferences
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "prefs_delete_own" on public.user_preferences
  for delete using (auth.uid() = user_id);

-- Source Registry (public verified reference OR owner's private entries)
create policy "source_registry_select" on public.source_registry
  for select using (is_public_reference = true or owner_id = auth.uid() or public.is_platform_admin());
create policy "source_registry_insert_own" on public.source_registry
  for insert with check (owner_id = auth.uid() and is_public_reference = false);
create policy "source_registry_update_own" on public.source_registry
  for update using (owner_id = auth.uid() or public.is_platform_admin())
  with check (owner_id = auth.uid() or public.is_platform_admin());
create policy "source_registry_delete_own" on public.source_registry
  for delete using (owner_id = auth.uid() or public.is_platform_admin());

create policy "source_verif_select" on public.source_verification_history
  for select using (
    exists (
      select 1 from public.source_registry sr
      where sr.id = source_id and (sr.is_public_reference = true or sr.owner_id = auth.uid() or public.is_platform_admin())
    )
  );
create policy "source_verif_insert" on public.source_verification_history
  for insert with check (
    actor_id = auth.uid() and exists (
      select 1 from public.source_registry sr
      where sr.id = source_id and (sr.owner_id = auth.uid() or public.is_platform_admin())
    )
  );

-- Competitions & Syllabus Hierarchy (official read-only reference + owner-managed custom items)
create policy "competitions_select" on public.competitions
  for select using (is_official = true or owner_id = auth.uid());
create policy "competitions_insert_own" on public.competitions
  for insert with check (is_official = false and owner_id = auth.uid());
create policy "competitions_update_own" on public.competitions
  for update using (owner_id = auth.uid() and is_official = false)
  with check (owner_id = auth.uid() and is_official = false);
create policy "competitions_delete_own" on public.competitions
  for delete using (owner_id = auth.uid() and is_official = false);

do $$
declare
  tbl text;
begin
  -- Shared reference OR owner-owned tables
  foreach tbl in array array['subjects', 'chapters', 'topics', 'subtopics', 'questions', 'formulas', 'resources'] loop
    execute format('create policy %I on public.%I for select using (owner_id is null or owner_id = auth.uid())', tbl || '_select', tbl);
    execute format('create policy %I on public.%I for insert with check (owner_id = auth.uid())', tbl || '_insert_own', tbl);
    execute format('create policy %I on public.%I for update using (owner_id = auth.uid()) with check (owner_id = auth.uid())', tbl || '_update_own', tbl);
    execute format('create policy %I on public.%I for delete using (owner_id = auth.uid())', tbl || '_delete_own', tbl);
  end loop;

  -- Strictly owner-owned tables
  foreach tbl in array array[
    'question_variants',
    'practice_sessions',
    'session_questions',
    'attempts',
    'notes',
    'documents',
    'mindmaps',
    'flowcharts',
    'schedules',
    'schedule_events',
    'study_tasks',
    'study_sessions',
    'revision_items',
    'revision_history',
    'mastery_records',
    'performance_snapshots',
    'research_projects',
    'experiments',
    'literature_sources'
  ] loop
    execute format('create policy %I on public.%I for select using (auth.uid() = owner_id)', tbl || '_select_own', tbl);
    execute format('create policy %I on public.%I for insert with check (auth.uid() = owner_id)', tbl || '_insert_own', tbl);
    execute format('create policy %I on public.%I for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id)', tbl || '_update_own', tbl);
    execute format('create policy %I on public.%I for delete using (auth.uid() = owner_id)', tbl || '_delete_own', tbl);
  end loop;
end $$;

-- Junction table: question_topics follows question ownership
create policy "question_topics_select" on public.question_topics
  for select using (
    exists (
      select 1 from public.questions q
      where q.id = question_id and (q.owner_id is null or q.owner_id = auth.uid())
    )
  );
create policy "question_topics_insert_own" on public.question_topics
  for insert with check (
    exists (
      select 1 from public.questions q
      where q.id = question_id and q.owner_id = auth.uid()
    )
  );
create policy "question_topics_delete_own" on public.question_topics
  for delete using (
    exists (
      select 1 from public.questions q
      where q.id = question_id and q.owner_id = auth.uid()
    )
  );
