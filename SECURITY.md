# Security Architecture & Safeguards

## Credential & Environment Boundaries
- Only public client configuration (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) is read in frontend code.
- `SUPABASE_SERVICE_ROLE_KEY` and any privileged credentials are strictly prohibited from frontend bundles and `VITE_*` variables.
- No hardcoded API keys or credentials exist in the repository.

## Row Level Security (RLS)
- All 32 exposed PostgreSQL tables enable RLS in `0002_rls_policies.sql`.
- Every user-owned table restricts `SELECT`, `INSERT`, `UPDATE`, and `DELETE` strictly to `auth.uid() = owner_id` (or `id`/`user_id` for profile/preferences).
- Users cannot self-elevate `profiles.role` (enforced via `WITH CHECK` preserving the existing role).
- Official reference content (`is_official = true` / `is_public_reference = true`) is read-only to non-admin clients.

## Storage Isolation
- Personal documents use the private `olympiados-documents` bucket (`public = false`).
- Storage RLS policies confine every object to `{auth.uid()}/...` using `(storage.foldername(name))[1] = auth.uid()::text`.
- Allowed MIME types and a 50 MB file size cap are enforced on the bucket.

## Client-Side Protections
- Input validation with Zod on Source Registry entries, Schedule items, tasks, events, and backup imports.
- URL validation restricts source links strictly to `https://` schemes, blocking `javascript:` and `data:` URIs.
- Safe React rendering throughout (no raw HTML injection).
- Optimistic versioning (`version`) prevents stale offline mutations from silently overwriting newer server records.
- JSON backup imports validate schema shape before writing to IndexedDB.
