# Database Schema & Entity Relationships

Authoritative engine: **PostgreSQL (Supabase)**  
Proposed migrations: `supabase/migrations/0001_initial_schema.sql` through `0004_functions_and_triggers.sql`  
Status: **Proposed — pending user validation before applying to a live database.**

## Separation of Concerns
1. **Shared Reference Tables** (`owner_id IS NULL` for official curated rows, `owner_id = auth.uid()` for user-created custom rows):
   - `competitions`, `subjects`, `chapters`, `topics`, `subtopics`, `questions`, `formulas`, `resources`, `source_registry`
2. **Strictly User-Owned Tables** (`owner_id = auth.uid()` required on all rows):
   - `profiles`, `user_preferences`, `question_variants`, `practice_sessions`, `session_questions`, `attempts`, `notes`, `documents`, `mindmaps`, `flowcharts`, `schedules`, `schedule_events`, `study_tasks`, `study_sessions`, `revision_items`, `revision_history`, `mastery_records`, `performance_snapshots`, `research_projects`, `experiments`, `literature_sources`
3. **Audit & Governance Tables**:
   - `source_verification_history`, `question_topics` (junction)

## Key Architectural Invariants
- All primary keys use UUID (`gen_random_uuid()`).
- Official PYQs in `questions` require `source_id IS NOT NULL` when `is_official_pyq = true`.
- Generated items in `question_variants` enforce `is_official = false` via CHECK constraint.
- Scheduling separates `schedules` (recurring timetable blocks), `schedule_events` (dated calendar events), `study_tasks` (actionable work with `postponement_history`), and `study_sessions` (actual elapsed timestamps and notes).
- All mutable tables maintain `updated_at` and monotonically incrementing `version` integers via trigger to support optimistic concurrency conflict detection during offline sync.
