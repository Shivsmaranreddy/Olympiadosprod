import { z } from 'zod';
import { DEFAULT_MASTERY_WEIGHTS, type MasteryWeights, type TimetableBlock, type ScheduleEvent } from '../types/domain.ts';

export const httpsUrlSchema = z
  .string()
  .trim()
  .min(1, 'Official source URL is required.')
  .refine((val) => {
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'https:' && parsed.hostname.length > 0 && !parsed.hostname.includes(' ');
    } catch {
      return false;
    }
  }, 'Source URL must be a valid https:// URL.');

export const sourceRegistryInputSchema = z.object({
  originalTitle: z.string().trim().min(2, 'Original title is required.').max(240),
  publisher: z.string().trim().min(2, 'Publisher / organizing authority is required.').max(160),
  sourceUrl: httpsUrlSchema,
  competitionCode: z.string().trim().min(2, 'Competition code is required.').max(24),
  year: z
    .number()
    .int()
    .min(1900)
    .max(2100)
    .nullable(),
  publicationDate: z.string().trim().nullable(),
  verificationStatus: z.enum(['official', 'needs_verification', 'rejected']),
  copyrightClassification: z.enum([
    'public_domain',
    'open_license',
    'official_free_access',
    'fair_use_reference',
    'restricted_do_not_copy',
    'unknown',
  ]),
  sourceType: z.enum([
    'syllabus',
    'regulations',
    'question_paper',
    'answer_key',
    'guidelines',
    'research_standard',
    'other',
  ]),
  notes: z.string().max(1000).default(''),
});

export const timetableBlockInputSchema = z
  .object({
    title: z.string().trim().min(2, 'Block title is required.').max(120),
    kind: z.enum(['daily_routine', 'school_hours', 'study_block', 'custom_recurring']),
    dayOfWeek: z.number().int().min(0).max(6),
    startMinute: z.number().int().min(0).max(1439),
    endMinute: z.number().int().min(1).max(1440),
    timezone: z.string().trim().min(1),
    competitionCode: z.string().trim().nullable(),
    allowOverlap: z.boolean(),
  })
  .refine((b) => b.endMinute > b.startMinute, {
    message: 'End time must be after start time.',
    path: ['endMinute'],
  });

export const scheduleEventInputSchema = z
  .object({
    title: z.string().trim().min(2, 'Event title is required.').max(140),
    eventType: z.enum(['exam', 'deadline', 'holiday', 'milestone', 'study', 'other']),
    competitionCode: z.string().trim().nullable(),
    startAt: z.string().datetime({ offset: true }).or(z.string().min(10)),
    endAt: z.string().datetime({ offset: true }).or(z.string().min(10)),
    timezone: z.string().trim().min(1),
    rrule: z.string().trim().nullable(),
    allowOverlap: z.boolean(),
    notes: z.string().max(1000).default(''),
  })
  .refine((e) => new Date(e.endAt).getTime() > new Date(e.startAt).getTime(), {
    message: 'Event end time must be after start time.',
    path: ['endAt'],
  });

export const studyTaskInputSchema = z.object({
  title: z.string().trim().min(2, 'Task title is required.').max(160),
  competitionCode: z.string().trim().nullable(),
  subjectName: z.string().trim().max(100).default(''),
  chapterTopic: z.string().trim().max(140).default(''),
  priority: z.enum(['low', 'medium', 'high', 'critical']),
  deadlineAt: z.string().nullable(),
  estimatedMinutes: z.number().int().min(5, 'Minimum 5 minutes.').max(1440),
  notes: z.string().max(1000).default(''),
});

/**
 * Finds recurring timetable blocks on the same day that overlap the candidate block.
 * Adjacent blocks (end === next.start) do NOT overlap.
 */
export function findOverlappingTimetableBlocks(
  candidate: Pick<TimetableBlock, 'id' | 'dayOfWeek' | 'startMinute' | 'endMinute' | 'allowOverlap'>,
  existing: TimetableBlock[],
): TimetableBlock[] {
  if (candidate.allowOverlap) return [];
  return existing.filter((block) => {
    if (block.id === candidate.id || !block.isActive) return false;
    if (block.dayOfWeek !== candidate.dayOfWeek) return false;
    if (block.allowOverlap) return false;
    return candidate.startMinute < block.endMinute && candidate.endMinute > block.startMinute;
  });
}

/**
 * Finds dated calendar events that overlap the candidate event window.
 */
export function findOverlappingEvents(
  candidate: Pick<ScheduleEvent, 'id' | 'startAt' | 'endAt' | 'allowOverlap'>,
  existing: ScheduleEvent[],
): ScheduleEvent[] {
  if (candidate.allowOverlap) return [];
  const start = new Date(candidate.startAt).getTime();
  const end = new Date(candidate.endAt).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return [];
  return existing.filter((ev) => {
    if (ev.id === candidate.id || ev.allowOverlap) return false;
    const evStart = new Date(ev.startAt).getTime();
    const evEnd = new Date(ev.endAt).getTime();
    return start < evEnd && end > evStart;
  });
}

/**
 * Computes elapsed seconds strictly from timestamps so browser tab suspension cannot drift timers.
 */
export function computeElapsedSeconds(startedAtIso: string, endedAtIso?: string | null, nowMs: number = Date.now()): number {
  const startMs = new Date(startedAtIso).getTime();
  const endMs = endedAtIso ? new Date(endedAtIso).getTime() : nowMs;
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) return 0;
  return Math.floor((endMs - startMs) / 1000);
}

/**
 * Transparent weighted mastery formula (never equates simple checkbox completion with mastery).
 */
export function calculateCompositeMastery(
  scores: {
    conceptual: number;
    formula: number;
    pyq: number;
    revision: number;
    confidence: number;
  },
  weights: MasteryWeights = DEFAULT_MASTERY_WEIGHTS,
): number {
  const totalWeight =
    weights.conceptual + weights.formula + weights.pyq + weights.revision + weights.confidence;
  if (totalWeight <= 0) return 0;
  const clamp = (n: number) => Math.max(0, Math.min(100, n));
  const weighted =
    clamp(scores.conceptual) * weights.conceptual +
    clamp(scores.formula) * weights.formula +
    clamp(scores.pyq) * weights.pyq +
    clamp(scores.revision) * weights.revision +
    clamp(scores.confidence) * weights.confidence;
  return Math.round((weighted / totalWeight) * 100) / 100;
}

/**
 * Sanitizes external URLs for safe rendering in href attributes.
 */
export function getSafeHref(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
