# Changelog

## 0.1.0 — Foundation Milestone (2026-12-26)
- Established React + TypeScript + Vite + Tailwind CSS v4 dual-theme design system (`Plus Jakarta Sans`, `DM Sans`, `JetBrains Mono`).
- Built responsive 16-module navigation shell (desktop sidebar, mobile navigation drawer, global keyboard search `Ctrl+K` / `Cmd+K`).
- Configured PWA manifest (`OlympiadOS`), Workbox service worker, vector + PNG icons (including maskable safe-zone padding), in-app install button, and offline connectivity banner.
- Proposed 4 normalized PostgreSQL migration files (`0001`–`0004`) covering 32 tables, strict `auth.uid()` RLS policies, private Storage bucket policies, and optimistic-versioning triggers.
- Added Supabase client & Auth context architecture (graceful unconfigured mode; no secrets or fabricated data).
- Implemented Dexie.js IndexedDB local database, offline pending-sync queue with conflict metadata, and full JSON backup export/import.
- Implemented functional **Source Registry** module with URL scheme validation, verification status workflow, audit trail, filtering, and export.
- Implemented functional **Schedule** module architecture with `Asia/Kolkata` default timezone, separate entities (Timetable Blocks, Calendar Events, Study Tasks with postponement history, Study Sessions with timestamp-accurate timer, Revision Scheduler, Goals), overlap detection, and real Recharts analytics.
- Added Settings & Backup hub including interactive Proposed SQL & RLS Policy inspector and Vitest unit test suite.
