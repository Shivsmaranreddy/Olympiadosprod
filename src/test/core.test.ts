import { describe, expect, it } from 'vitest';
import {
  calculateCompositeMastery,
  computeElapsedSeconds,
  findOverlappingEvents,
  findOverlappingTimetableBlocks,
  getSafeHref,
  sourceRegistryInputSchema,
} from '../lib/validation.ts';
import { detectVersionConflict } from '../lib/sync.ts';
import type { ScheduleEvent, TimetableBlock } from '../types/domain.ts';

describe('Source Registry Policy Validation', () => {
  it('accepts valid official HTTPS source records', () => {
    const res = sourceRegistryInputSchema.safeParse({
      originalTitle: 'Official Regulations Document',
      publisher: 'Organizing Committee',
      sourceUrl: 'https://example.org/regulations',
      competitionCode: 'IOI',
      year: 2026,
      publicationDate: '2026-01-15',
      verificationStatus: 'official',
      copyrightClassification: 'official_free_access',
      sourceType: 'regulations',
      notes: '',
    });
    expect(res.success).toBe(true);
  });

  it('rejects non-HTTPS and dangerous URL schemes', () => {
    for (const badUrl of ['http://example.org', 'javascript:alert(1)', 'data:text/html,x', 'not-a-url']) {
      const res = sourceRegistryInputSchema.safeParse({
        originalTitle: 'Test',
        publisher: 'Pub',
        sourceUrl: badUrl,
        competitionCode: 'IMO',
        year: null,
        publicationDate: null,
        verificationStatus: 'needs_verification',
        copyrightClassification: 'unknown',
        sourceType: 'other',
        notes: '',
      });
      expect(res.success).toBe(false);
    }
    expect(getSafeHref('javascript:alert(1)')).toBeNull();
    expect(getSafeHref('https://example.org')).toBe('https://example.org/');
  });
});

describe('Schedule Overlap Detection', () => {
  const existingBlocks: TimetableBlock[] = [
    {
      id: 'b1',
      title: 'School Hours',
      kind: 'school_hours',
      dayOfWeek: 1,
      startMinute: 480,
      endMinute: 900,
      timezone: 'Asia/Kolkata',
      competitionCode: null,
      allowOverlap: false,
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      version: 1,
    },
  ];

  it('flags overlapping recurring blocks when allowOverlap is false', () => {
    const conflicts = findOverlappingTimetableBlocks(
      { id: 'b2', dayOfWeek: 1, startMinute: 840, endMinute: 960, allowOverlap: false },
      existingBlocks,
    );
    expect(conflicts).toHaveLength(1);
  });

  it('allows adjacent blocks and explicit overlaps', () => {
    expect(
      findOverlappingTimetableBlocks(
        { id: 'b2', dayOfWeek: 1, startMinute: 900, endMinute: 990, allowOverlap: false },
        existingBlocks,
      ),
    ).toHaveLength(0);

    expect(
      findOverlappingTimetableBlocks(
        { id: 'b2', dayOfWeek: 1, startMinute: 600, endMinute: 660, allowOverlap: true },
        existingBlocks,
      ),
    ).toHaveLength(0);
  });

  it('detects overlapping dated calendar events', () => {
    const existing: ScheduleEvent[] = [
      {
        id: 'e1',
        title: 'Mock Exam',
        eventType: 'exam',
        competitionCode: 'IPhO',
        startAt: '2026-12-27T04:00:00.000Z',
        endAt: '2026-12-27T09:00:00.000Z',
        timezone: 'Asia/Kolkata',
        rrule: null,
        allowOverlap: false,
        notes: '',
        createdAt: '2026-12-26T00:00:00.000Z',
        updatedAt: '2026-12-26T00:00:00.000Z',
        version: 1,
      },
    ];
    expect(
      findOverlappingEvents(
        { id: 'e2', startAt: '2026-12-27T08:00:00.000Z', endAt: '2026-12-27T10:00:00.000Z', allowOverlap: false },
        existing,
      ),
    ).toHaveLength(1);
  });
});

describe('Elapsed Time, Mastery & Sync Conflict Logic', () => {
  it('computes accurate elapsed seconds from timestamps even across long gaps', () => {
    expect(computeElapsedSeconds('2026-12-26T10:00:00.000Z', '2026-12-26T11:30:15.000Z')).toBe(5415);
    expect(computeElapsedSeconds('2026-12-26T12:00:00.000Z', '2026-12-26T11:00:00.000Z')).toBe(0);
  });

  it('computes bounded weighted composite mastery', () => {
    const score = calculateCompositeMastery({
      conceptual: 80,
      formula: 60,
      pyq: 50,
      revision: 100,
      confidence: 70,
    });
    expect(score).toBe(69);
  });

  it('detects stale offline updates when server version is newer', () => {
    expect(detectVersionConflict(1, 2)).toBe(true);
    expect(detectVersionConflict(2, 2)).toBe(false);
  });
});
