import schemaSql from '../../supabase/migrations/0001_initial_schema.sql?raw';
import rlsSql from '../../supabase/migrations/0002_rls_policies.sql?raw';
import storageSql from '../../supabase/migrations/0003_storage_buckets.sql?raw';
import triggersSql from '../../supabase/migrations/0004_functions_and_triggers.sql?raw';

export interface ProposedMigration {
  id: string;
  filename: string;
  title: string;
  summary: string;
  sql: string;
}

export const PROPOSED_MIGRATIONS: ProposedMigration[] = [
  {
    id: '0001',
    filename: '0001_initial_schema.sql',
    title: 'Normalized Schema (32 Tables)',
    summary: 'UUID PKs, foreign keys, official-vs-generated separation, check constraints, and indexes across all modules.',
    sql: schemaSql,
  },
  {
    id: '0002',
    filename: '0002_rls_policies.sql',
    title: 'Row Level Security Policies',
    summary: 'Enables RLS on all 32 tables and restricts user-owned CRUD strictly to auth.uid().',
    sql: rlsSql,
  },
  {
    id: '0003',
    filename: '0003_storage_buckets.sql',
    title: 'Private Storage & Folder RLS',
    summary: 'Creates private olympiados-documents bucket (50 MB limit) confined to {auth.uid()}/ prefixes.',
    sql: storageSql,
  },
  {
    id: '0004',
    filename: '0004_functions_and_triggers.sql',
    title: 'Versioning & Profile Triggers',
    summary: 'Maintains updated_at, optimistic version integers for offline conflict checks, and signup profile provisioning.',
    sql: triggersSql,
  },
];

export interface SchemaTableMeta {
  name: string;
  group: 'Identity' | 'Source Governance' | 'Competition & Syllabus' | 'PYQ & Practice' | 'Knowledge' | 'Scheduling' | 'Analytics' | 'ISEF Research';
  ownership: 'Owner-only' | 'Reference + Owner' | 'Public Verified + Owner' | 'Junction';
  description: string;
}

export const SCHEMA_TABLES: SchemaTableMeta[] = [
  { name: 'profiles', group: 'Identity', ownership: 'Owner-only', description: 'User profile linked to auth.users with protected role column.' },
  { name: 'user_preferences', group: 'Identity', ownership: 'Owner-only', description: 'Theme, timezone (Asia/Kolkata default), mastery weights, revision intervals.' },
  { name: 'source_registry', group: 'Source Governance', ownership: 'Public Verified + Owner', description: 'Official primary source metadata with HTTPS URL validation.' },
  { name: 'source_verification_history', group: 'Source Governance', ownership: 'Public Verified + Owner', description: 'Immutable status audit log for every source verification transition.' },
  { name: 'competitions', group: 'Competition & Syllabus', ownership: 'Reference + Owner', description: 'Official IOI/IPhO/IMO/IOAI/ISEF workspaces plus custom user competitions.' },
  { name: 'subjects', group: 'Competition & Syllabus', ownership: 'Reference + Owner', description: 'Ordered subjects scoped to a competition.' },
  { name: 'chapters', group: 'Competition & Syllabus', ownership: 'Reference + Owner', description: 'Chapter containers under subjects.' },
  { name: 'topics', group: 'Competition & Syllabus', ownership: 'Reference + Owner', description: 'Syllabus topics linked to optional primary source.' },
  { name: 'subtopics', group: 'Competition & Syllabus', ownership: 'Reference + Owner', description: 'Granular syllabus nodes under topics.' },
  { name: 'questions', group: 'PYQ & Practice', ownership: 'Reference + Owner', description: 'Official PYQs (source_id mandatory) and custom user questions.' },
  { name: 'question_topics', group: 'PYQ & Practice', ownership: 'Junction', description: 'Many-to-many link between questions and syllabus topics.' },
  { name: 'question_variants', group: 'PYQ & Practice', ownership: 'Owner-only', description: 'Parameterized numerical variants (CHECK is_official = false).' },
  { name: 'practice_sessions', group: 'PYQ & Practice', ownership: 'Owner-only', description: 'Timed/untimed sessions with timestamped laps.' },
  { name: 'session_questions', group: 'PYQ & Practice', ownership: 'Owner-only', description: 'Ordered items and per-question timing in a practice session.' },
  { name: 'attempts', group: 'PYQ & Practice', ownership: 'Owner-only', description: 'Submitted answers, bookmarks, confidence, and error reflections.' },
  { name: 'formulas', group: 'Knowledge', ownership: 'Reference + Owner', description: 'LaTeX expressions, SI units, variables, and derivations.' },
  { name: 'notes', group: 'Knowledge', ownership: 'Owner-only', description: 'Markdown study notes linked to topics or questions.' },
  { name: 'resources', group: 'Knowledge', ownership: 'Reference + Owner', description: 'Cataloged external references linked to Source Registry.' },
  { name: 'documents', group: 'Knowledge', ownership: 'Owner-only', description: 'Private PDF metadata backed by Storage bucket RLS.' },
  { name: 'mindmaps', group: 'Knowledge', ownership: 'Owner-only', description: 'React Flow node/edge graphs linked to syllabus nodes.' },
  { name: 'flowcharts', group: 'Knowledge', ownership: 'Owner-only', description: 'Mermaid diagram sources connected to topics.' },
  { name: 'schedules', group: 'Scheduling', ownership: 'Owner-only', description: 'Recurring weekly timetable blocks with overlap flags.' },
  { name: 'schedule_events', group: 'Scheduling', ownership: 'Owner-only', description: 'Dated calendar events, exams, deadlines, and holidays.' },
  { name: 'study_tasks', group: 'Scheduling', ownership: 'Owner-only', description: 'Actionable tasks with preserved postponement history.' },
  { name: 'study_sessions', group: 'Scheduling', ownership: 'Owner-only', description: 'Actual timestamped study sessions vs planned duration.' },
  { name: 'revision_items', group: 'Scheduling', ownership: 'Owner-only', description: 'Spaced-repetition queue linked to topics and questions.' },
  { name: 'revision_history', group: 'Analytics', ownership: 'Owner-only', description: 'Completed revision outcomes and interval progressions.' },
  { name: 'mastery_records', group: 'Analytics', ownership: 'Owner-only', description: 'Multi-factor topic mastery scores and manual edit audit log.' },
  { name: 'performance_snapshots', group: 'Analytics', ownership: 'Owner-only', description: 'Period rollups derived from real attempts and sessions.' },
  { name: 'research_projects', group: 'ISEF Research', ownership: 'Owner-only', description: 'Research question, hypothesis, methodology, milestones.' },
  { name: 'experiments', group: 'ISEF Research', ownership: 'Owner-only', description: 'Experiment logbook and dataset metadata (original observations).' },
  { name: 'literature_sources', group: 'ISEF Research', ownership: 'Owner-only', description: 'Published findings strictly distinguished from original observations.' },
];
