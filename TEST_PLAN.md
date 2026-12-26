# Verification & Test Plan

## Unit Tests (Vitest — `npm test`)
1. **Source Policy Validation** (`src/test/validation.test.ts`):
   - Accepts valid `https://` official URLs and required metadata.
   - Rejects `http://`, `javascript:`, `data:`, malformed URLs, and missing publisher/title.
   - Rejects duplicate `(source_url, competition_code)` registrations.
2. **Schedule Overlap & Postponement Logic** (`src/test/schedule.test.ts`):
   - Detects overlapping recurring timetable blocks when `allowOverlap = false`.
   - Permits intentional overlaps when `allowOverlap = true`.
   - Permits adjacent non-overlapping blocks (`endMinute === next.startMinute`).
   - Preserves postponement history entries without deleting prior deadlines.
3. **Elapsed Time & Mastery Math** (`src/test/metrics.test.ts`):
   - Computes timestamp-accurate elapsed duration independent of tab suspension.
   - Computes transparent weighted mastery composite and bounds to `[0, 100]`.

## Planned Integration & E2E Tests (After Supabase Provisioning)
- Cross-user RLS denial suite (User B cannot SELECT/UPDATE/DELETE User A rows or Storage objects).
- Official PYQ constraint enforcement (`is_official_pyq = true` without `source_id` must fail).
- Variant separation constraint (`is_official = true` on `question_variants` must fail).
- Offline sync queue conflict resolution (server `version > local baseVersion` surfaces conflict instead of overwriting).
- Playwright responsive tests across desktop (`1440x900`) and Android mobile (`390x844`).
