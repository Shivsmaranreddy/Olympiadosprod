export type CompetitionCode = 'IOI' | 'IPhO' | 'IMO' | 'IOAI' | 'ISEF' | string;

export const SUPPORTED_COMPETITIONS: Array<{ code: CompetitionCode; name: string; domain: string }> = [
  { code: 'IOI', name: 'International Olympiad in Informatics', domain: 'Algorithms & Competitive Programming' },
  { code: 'IPhO', name: 'International Physics Olympiad', domain: 'Theoretical & Experimental Physics' },
  { code: 'IMO', name: 'International Mathematical Olympiad', domain: 'Proof-Based Mathematics' },
  { code: 'IOAI', name: 'International Olympiad in Artificial Intelligence', domain: 'Machine Learning & AI Research' },
  { code: 'ISEF', name: 'International Science and Engineering Fair', domain: 'Original Scientific Research' },
];

export type VerificationStatus = 'official' | 'needs_verification' | 'rejected';

export type CopyrightClassification =
  | 'public_domain'
  | 'open_license'
  | 'official_free_access'
  | 'fair_use_reference'
  | 'restricted_do_not_copy'
  | 'unknown';

export type SourceType =
  | 'syllabus'
  | 'regulations'
  | 'question_paper'
  | 'answer_key'
  | 'guidelines'
  | 'research_standard'
  | 'other';

export interface SourceRegistryRecord {
  id: string;
  originalTitle: string;
  publisher: string;
  sourceUrl: string;
  competitionCode: CompetitionCode;
  year: number | null;
  publicationDate: string | null;
  lastVerifiedAt: string | null;
  verificationStatus: VerificationStatus;
  copyrightClassification: CopyrightClassification;
  sourceType: SourceType;
  notes: string;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface SourceVerificationHistoryRecord {
  id: string;
  sourceId: string;
  previousStatus: VerificationStatus | null;
  newStatus: VerificationStatus;
  rationale: string;
  verifiedAt: string;
}

export type ScheduleBlockKind = 'daily_routine' | 'school_hours' | 'study_block' | 'custom_recurring';

export interface TimetableBlock {
  id: string;
  title: string;
  kind: ScheduleBlockKind;
  dayOfWeek: number; // 0 = Sunday .. 6 = Saturday
  startMinute: number; // 0..1439
  endMinute: number; // 1..1440
  timezone: string;
  competitionCode: CompetitionCode | null;
  allowOverlap: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export type ScheduleEventType = 'exam' | 'deadline' | 'holiday' | 'milestone' | 'study' | 'other';

export interface ScheduleEvent {
  id: string;
  title: string;
  eventType: ScheduleEventType;
  competitionCode: CompetitionCode | null;
  startAt: string; // ISO 8601
  endAt: string; // ISO 8601
  timezone: string;
  rrule: string | null;
  allowOverlap: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export type TaskPriority = 'low' | 'medium' | 'high' | 'critical';
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'postponed' | 'archived';

export interface PostponementEntry {
  previousDeadlineAt: string | null;
  newDeadlineAt: string;
  reason: string;
  postponedAt: string;
}

export interface StudyTask {
  id: string;
  title: string;
  competitionCode: CompetitionCode | null;
  subjectName: string;
  chapterTopic: string;
  priority: TaskPriority;
  deadlineAt: string | null;
  estimatedMinutes: number;
  status: TaskStatus;
  postponementHistory: PostponementEntry[];
  notes: string;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface StudySession {
  id: string;
  taskId: string | null;
  competitionCode: CompetitionCode | null;
  topicLabel: string;
  startedAt: string; // ISO timestamp
  endedAt: string | null; // ISO timestamp
  plannedMinutes: number;
  actualMinutes: number;
  sessionNotes: string;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface RevisionItem {
  id: string;
  title: string;
  competitionCode: CompetitionCode | null;
  topicLabel: string;
  intervalDays: number;
  nextDueAt: string;
  lastReviewedAt: string | null;
  status: 'scheduled' | 'overdue' | 'completed';
  history: Array<{
    reviewedAt: string;
    previousIntervalDays: number;
    nextIntervalDays: number;
    outcomeRating: number | null;
    notes: string;
  }>;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export type GoalHorizon = 'daily' | 'weekly' | 'monthly' | 'competition_milestone' | 'research_milestone';

export interface StudyGoal {
  id: string;
  title: string;
  horizon: GoalHorizon;
  competitionCode: CompetitionCode | null;
  targetDate: string; // YYYY-MM-DD
  targetValue: number;
  currentValue: number;
  unit: string;
  status: 'active' | 'completed' | 'missed';
  notes: string;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export type SyncEntityTable =
  | 'source_registry'
  | 'source_verification_history'
  | 'schedules'
  | 'schedule_events'
  | 'study_tasks'
  | 'study_sessions'
  | 'revision_items'
  | 'goals';

export type SyncOperation = 'insert' | 'update' | 'delete';
export type SyncItemStatus = 'pending' | 'retrying' | 'conflict' | 'failed';

export interface SyncQueueEntry {
  id: string;
  table: SyncEntityTable;
  recordId: string;
  operation: SyncOperation;
  baseVersion: number;
  payload: Record<string, unknown>;
  status: SyncItemStatus;
  retryCount: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MasteryWeights {
  conceptual: number;
  formula: number;
  pyq: number;
  revision: number;
  confidence: number;
}

export const DEFAULT_MASTERY_WEIGHTS: MasteryWeights = {
  conceptual: 0.25,
  formula: 0.2,
  pyq: 0.3,
  revision: 0.15,
  confidence: 0.1,
};

export const COMMON_TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'America/Los_Angeles',
];
