# Modules Matrix & Status

| # | Module | Route | Status (v2.0 Foundation) | Primary Tables |
|---|---|---|---|---|
| 1 | Dashboard | `/` | Foundation Ready (live local metrics) | aggregates |
| 2 | Competition Manager | `/competitions` | Blueprint (awaiting validation) | `competitions`, `subjects`, `resources` |
| 3 | Syllabus Mastery | `/syllabus` | Blueprint (awaiting validation) | `chapters`, `topics`, `subtopics`, `mastery_records` |
| 4 | PYQ Laboratory | `/pyq-lab` | Blueprint (awaiting validation) | `questions`, `question_topics`, `attempts` |
| 5 | Practice Engine | `/practice` | Blueprint (awaiting validation) | `practice_sessions`, `session_questions`, `attempts` |
| 6 | Numerical Variant Generator | `/variants` | Blueprint (awaiting validation) | `question_variants` |
| 7 | Formula Library | `/formulas` | Blueprint (awaiting validation) | `formulas` |
| 8 | PDF Library | `/pdf-library` | Blueprint (awaiting validation) | `documents` + private Storage |
| 9 | Mindmap Workspace | `/mindmaps` | Blueprint (awaiting validation) | `mindmaps` |
| 10 | Flowchart Workspace | `/flowcharts` | Blueprint (awaiting validation) | `flowcharts` |
| 11 | Analytics | `/analytics` | Blueprint (awaiting validation) | `performance_snapshots`, `attempts`, `study_sessions` |
| 12 | Schedule | `/schedule` | Implemented (local IndexedDB + sync queue) | `schedules`, `schedule_events`, `study_tasks`, `study_sessions`, `revision_items`, `goals` |
| 13 | Revision Manager | `/revision` | Blueprint (linked to Schedule revision tab) | `revision_items`, `revision_history` |
| 14 | ISEF Research Lab | `/research` | Blueprint (awaiting validation) | `research_projects`, `experiments`, `literature_sources` |
| 15 | Source Registry | `/sources` | Implemented (local IndexedDB + sync queue) | `source_registry`, `source_verification_history` |
| 16 | Settings & Backup | `/settings` | Implemented (Theme, Timezone, Auth, SQL Review, Backup, Sync, PWA) | `profiles`, `user_preferences` |
