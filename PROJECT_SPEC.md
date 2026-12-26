# OlympiadOS — Project Specification (v2.0)

## Objective
OlympiadOS is an integrated, offline-capable Progressive Web Application (PWA) supporting Android and Windows 10 through one shared React + TypeScript codebase.

Supported competitions:
- International Olympiad in Informatics (IOI)
- International Physics Olympiad (IPhO)
- International Mathematical Olympiad (IMO)
- International Olympiad in Artificial Intelligence (IOAI)
- International Science and Engineering Fair (ISEF)

## Development Phasing
Per the First Development Task gate, this milestone establishes:
1. Application foundation, routing, and 16-module navigation shell
2. Dual-theme academic design system (Light / Dark)
3. PWA manifest, service worker, PNG icon set, install prompt, and offline status tracking
4. Supabase client architecture and typed schema contract (no hardcoded keys or fake data)
5. Proposed SQL migrations (32 normalized tables) and RLS policies for validation before execution
6. Authentication architecture wired to Supabase Auth
7. Functional Source Registry backed by IndexedDB (Dexie.js) + sync queue
8. Functional Schedule module architecture (separate entities for timetable blocks, calendar events, study tasks, study sessions, revisions, and goals; `Asia/Kolkata` default timezone; overlap detection; postponement history)
9. Documentation suite and Vitest unit tests

Remaining modules (Competition Manager, Syllabus Mastery, PYQ Lab, Numerical Variant Generator, Practice Engine, Formula Library, PDF Library, Mindmap Workspace, Flowchart Workspace, Analytics, Revision Manager, ISEF Research Lab) are registered with explicit architectural blueprints awaiting validation of this foundation before implementation.
