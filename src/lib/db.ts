import Dexie, { type Table } from 'dexie';
import type {
  RevisionItem,
  ScheduleEvent,
  SourceRegistryRecord,
  SourceVerificationHistoryRecord,
  StudyGoal,
  StudySession,
  StudyTask,
  SyncQueueEntry,
  TimetableBlock,
} from '../types/domain.ts';

export interface LocalDraft {
  key: string;
  content: unknown;
  updatedAt: string;
}

export class OlympiadLocalDB extends Dexie {
  sourceRegistry!: Table<SourceRegistryRecord, string>;
  sourceVerificationHistory!: Table<SourceVerificationHistoryRecord, string>;
  timetableBlocks!: Table<TimetableBlock, string>;
  scheduleEvents!: Table<ScheduleEvent, string>;
  studyTasks!: Table<StudyTask, string>;
  studySessions!: Table<StudySession, string>;
  revisionItems!: Table<RevisionItem, string>;
  studyGoals!: Table<StudyGoal, string>;
  syncQueue!: Table<SyncQueueEntry, string>;
  drafts!: Table<LocalDraft, string>;

  constructor() {
    super('OlympiadOSLocalDB');
    this.version(1).stores({
      sourceRegistry: 'id, competitionCode, verificationStatus, year, sourceUrl, updatedAt',
      sourceVerificationHistory: 'id, sourceId, verifiedAt',
      timetableBlocks: 'id, dayOfWeek, startMinute, competitionCode, isActive',
      scheduleEvents: 'id, eventType, competitionCode, startAt, endAt',
      studyTasks: 'id, status, priority, competitionCode, deadlineAt, updatedAt',
      studySessions: 'id, taskId, competitionCode, startedAt, endedAt',
      revisionItems: 'id, status, nextDueAt, competitionCode',
      studyGoals: 'id, horizon, status, targetDate, competitionCode',
      syncQueue: 'id, table, recordId, status, createdAt',
      drafts: 'key, updatedAt',
    });
  }
}

export const localDb = new OlympiadLocalDB();

export interface LocalBackupBundle {
  schemaVersion: 1;
  exportedAt: string;
  app: 'OlympiadOS';
  data: {
    sourceRegistry: SourceRegistryRecord[];
    sourceVerificationHistory: SourceVerificationHistoryRecord[];
    timetableBlocks: TimetableBlock[];
    scheduleEvents: ScheduleEvent[];
    studyTasks: StudyTask[];
    studySessions: StudySession[];
    revisionItems: RevisionItem[];
    studyGoals: StudyGoal[];
  };
}

export async function exportLocalBackup(): Promise<LocalBackupBundle> {
  const [
    sourceRegistry,
    sourceVerificationHistory,
    timetableBlocks,
    scheduleEvents,
    studyTasks,
    studySessions,
    revisionItems,
    studyGoals,
  ] = await Promise.all([
    localDb.sourceRegistry.toArray(),
    localDb.sourceVerificationHistory.toArray(),
    localDb.timetableBlocks.toArray(),
    localDb.scheduleEvents.toArray(),
    localDb.studyTasks.toArray(),
    localDb.studySessions.toArray(),
    localDb.revisionItems.toArray(),
    localDb.studyGoals.toArray(),
  ]);

  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    app: 'OlympiadOS',
    data: {
      sourceRegistry,
      sourceVerificationHistory,
      timetableBlocks,
      scheduleEvents,
      studyTasks,
      studySessions,
      revisionItems,
      studyGoals,
    },
  };
}

export async function importLocalBackup(raw: unknown): Promise<{ counts: Record<string, number> }> {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Backup file must be a valid JSON object.');
  }
  const bundle = raw as Partial<LocalBackupBundle>;
  if (bundle.app !== 'OlympiadOS' || bundle.schemaVersion !== 1 || !bundle.data) {
    throw new Error('Unsupported or invalid OlympiadOS backup format.');
  }
  const d = bundle.data;
  const counts: Record<string, number> = {};

  await localDb.transaction(
    'rw',
    [
      localDb.sourceRegistry,
      localDb.sourceVerificationHistory,
      localDb.timetableBlocks,
      localDb.scheduleEvents,
      localDb.studyTasks,
      localDb.studySessions,
      localDb.revisionItems,
      localDb.studyGoals,
    ],
    async () => {
      if (Array.isArray(d.sourceRegistry)) {
        await localDb.sourceRegistry.bulkPut(d.sourceRegistry);
        counts.sourceRegistry = d.sourceRegistry.length;
      }
      if (Array.isArray(d.sourceVerificationHistory)) {
        await localDb.sourceVerificationHistory.bulkPut(d.sourceVerificationHistory);
        counts.sourceVerificationHistory = d.sourceVerificationHistory.length;
      }
      if (Array.isArray(d.timetableBlocks)) {
        await localDb.timetableBlocks.bulkPut(d.timetableBlocks);
        counts.timetableBlocks = d.timetableBlocks.length;
      }
      if (Array.isArray(d.scheduleEvents)) {
        await localDb.scheduleEvents.bulkPut(d.scheduleEvents);
        counts.scheduleEvents = d.scheduleEvents.length;
      }
      if (Array.isArray(d.studyTasks)) {
        await localDb.studyTasks.bulkPut(d.studyTasks);
        counts.studyTasks = d.studyTasks.length;
      }
      if (Array.isArray(d.studySessions)) {
        await localDb.studySessions.bulkPut(d.studySessions);
        counts.studySessions = d.studySessions.length;
      }
      if (Array.isArray(d.revisionItems)) {
        await localDb.revisionItems.bulkPut(d.revisionItems);
        counts.revisionItems = d.revisionItems.length;
      }
      if (Array.isArray(d.studyGoals)) {
        await localDb.studyGoals.bulkPut(d.studyGoals);
        counts.studyGoals = d.studyGoals.length;
      }
    },
  );

  return { counts };
}
