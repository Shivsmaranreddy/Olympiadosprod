-- OlympiadOS Migration 0004: Triggers, Versioning & Auth Provisioning
-- Status: PROPOSED — Review and validate before applying to Supabase.

-- Maintain updated_at and monotonically increment version for offline conflict detection
create or replace function public.touch_updated_at_and_version()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    new.version := old.version + 1;
  end if;
  return new;
end;
$$;

-- Provision profile and default Asia/Kolkata preferences on new user signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, role)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)), 'student')
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id, timezone, theme)
  values (new.id, 'Asia/Kolkata', 'dark')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Attach optimistic-concurrency versioning trigger to mutable tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles', 'user_preferences', 'source_registry', 'competitions',
    'subjects', 'chapters', 'topics', 'subtopics', 'questions',
    'question_variants', 'practice_sessions', 'formulas', 'notes',
    'resources', 'documents', 'mindmaps', 'flowcharts', 'schedules',
    'schedule_events', 'study_tasks', 'study_sessions', 'revision_items',
    'mastery_records', 'research_projects', 'experiments', 'literature_sources'
  ] loop
    execute format('drop trigger if exists trg_touch_%I on public.%I', tbl, tbl);
    execute format(
      'create trigger trg_touch_%I before update on public.%I for each row execute procedure public.touch_updated_at_and_version()',
      tbl, tbl
    );
  end loop;
end $$;
