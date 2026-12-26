import React, { useState } from 'react';
import { Plus, Trash2, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { localDb } from '../../lib/db.ts';
import { enqueueSyncMutation } from '../../lib/sync.ts';
import { findOverlappingTimetableBlocks, timetableBlockInputSchema } from '../../lib/validation.ts';
import { createUuid, hhmmToMinutes, minutesToHHMM } from '../../lib/utils.ts';
import { SUPPORTED_COMPETITIONS, type ScheduleBlockKind, type TimetableBlock } from '../../types/domain.ts';
import { usePreferences } from '../../contexts/PreferencesContext.tsx';
import { Button } from '../ui/button.tsx';
import { Input, NativeSelect } from '../ui/input.tsx';
import { Label } from '../ui/label.tsx';
import { Switch } from '../ui/switch.tsx';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog.tsx';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const BLOCK_KIND_LABELS: Record<ScheduleBlockKind, string> = {
  daily_routine: 'Daily routine',
  school_hours: 'School hours',
  study_block: 'Study block',
  custom_recurring: 'Custom recurring',
};

export const TimetableTab: React.FC<{ blocks: TimetableBlock[] }> = ({ blocks }) => {
  const { timezone, allowOverlappingBlocks } = usePreferences();
  const [open, setOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<ScheduleBlockKind>('study_block');
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [startTime, setStartTime] = useState('18:00');
  const [endTime, setEndTime] = useState('19:30');
  const [comp, setComp] = useState('');
  const [allowOverlap, setAllowOverlap] = useState(allowOverlappingBlocks);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const startMinute = hhmmToMinutes(startTime);
    const endMinute = hhmmToMinutes(endTime);

    const parsed = timetableBlockInputSchema.safeParse({
      title,
      kind,
      dayOfWeek,
      startMinute,
      endMinute,
      timezone,
      competitionCode: comp || null,
      allowOverlap,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid timetable block.');
      return;
    }

    const id = createUuid();
    const conflicts = findOverlappingTimetableBlocks(
      { id, dayOfWeek, startMinute, endMinute, allowOverlap },
      blocks,
    );
    if (conflicts.length > 0) {
      setError(
        `Overlaps "${conflicts[0].title}" (${minutesToHHMM(conflicts[0].startMinute)}–${minutesToHHMM(conflicts[0].endMinute)}). Adjust time or allow overlap explicitly.`,
      );
      return;
    }

    const now = new Date().toISOString();
    const record: TimetableBlock = {
      id,
      ...parsed.data,
      isActive: true,
      createdAt: now,
      updatedAt: now,
      version: 1,
    };

    await localDb.transaction('rw', [localDb.timetableBlocks, localDb.syncQueue], async () => {
      await localDb.timetableBlocks.put(record);
      await enqueueSyncMutation({
        table: 'schedules',
        recordId: record.id,
        operation: 'insert',
        baseVersion: 0,
        payload: record as unknown as Record<string, unknown>,
      });
    });

    toast.success('Recurring timetable block saved.');
    setTitle('');
    setOpen(false);
  };

  const handleDelete = async (block: TimetableBlock) => {
    await localDb.transaction('rw', [localDb.timetableBlocks, localDb.syncQueue], async () => {
      await localDb.timetableBlocks.delete(block.id);
      await enqueueSyncMutation({
        table: 'schedules',
        recordId: block.id,
        operation: 'delete',
        baseVersion: block.version,
        payload: { id: block.id },
      });
    });
    toast.success('Timetable block removed.');
  };

  const orderedDays = [1, 2, 3, 4, 5, 6, 0];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          Define recurring daily routines, school hours, and study blocks ({timezone}). Overlapping blocks are rejected unless explicitly enabled.
        </p>
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          Add Block
        </Button>
      </div>

      {blocks.length === 0 ? (
        <div className="rounded-lg border border-border bg-card px-6 py-12 text-center">
          <Clock className="mx-auto h-6 w-6 text-muted-foreground" />
          <p className="mt-2 text-sm font-medium text-foreground">No recurring timetable blocks yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Create your weekly school hours and focused study blocks to track planned versus actual hours.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {orderedDays.map((dow) => {
            const dayBlocks = blocks
              .filter((b) => b.dayOfWeek === dow)
              .sort((a, b) => a.startMinute - b.startMinute);
            return (
              <div key={dow} className="rounded-lg border border-border bg-card">
                <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
                  <span className="text-xs font-semibold text-foreground">{DAY_NAMES[dow]}</span>
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    {dayBlocks.reduce((acc, b) => acc + (b.endMinute - b.startMinute), 0)} min
                  </span>
                </div>
                {dayBlocks.length === 0 ? (
                  <p className="px-4 py-5 text-xs text-muted-foreground">No blocks scheduled.</p>
                ) : (
                  <div className="divide-y divide-border">
                    {dayBlocks.map((b) => (
                      <div key={b.id} className="flex items-start justify-between gap-2 px-4 py-3">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-foreground">{b.title}</div>
                          <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                            {minutesToHHMM(b.startMinute)}–{minutesToHHMM(b.endMinute)} · {BLOCK_KIND_LABELS[b.kind]}
                            {b.competitionCode ? ` · ${b.competitionCode}` : ''}
                          </div>
                        </div>
                        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label="Remove block" onClick={() => handleDelete(b)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setError(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Timetable Block</DialogTitle>
            <DialogDescription>Recurring weekly block in {timezone}.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            {error && (
              <div role="alert" className="rounded-md border border-status-danger/40 bg-status-danger/10 px-3 py-2 text-xs text-status-danger">
                {error}
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="blk-title">Block Title *</Label>
              <Input id="blk-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Algorithms Practice" />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="blk-kind">Category</Label>
                <NativeSelect id="blk-kind" value={kind} onChange={(e) => setKind(e.target.value as ScheduleBlockKind)}>
                  {Object.entries(BLOCK_KIND_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="blk-day">Day of Week</Label>
                <NativeSelect id="blk-day" value={dayOfWeek} onChange={(e) => setDayOfWeek(Number(e.target.value))}>
                  {orderedDays.map((d) => (
                    <option key={d} value={d}>{DAY_NAMES[d]}</option>
                  ))}
                </NativeSelect>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="blk-start">Start Time</Label>
                <Input id="blk-start" type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="blk-end">End Time</Label>
                <Input id="blk-end" type="time" required value={endTime} onChange={(e) => setEndTime(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="blk-comp">Competition</Label>
                <NativeSelect id="blk-comp" value={comp} onChange={(e) => setComp(e.target.value)}>
                  <option value="">None</option>
                  {SUPPORTED_COMPETITIONS.map((c) => (
                    <option key={c.code} value={c.code}>{c.code}</option>
                  ))}
                </NativeSelect>
              </div>
            </div>
            <div className="flex items-center justify-between rounded-md border border-border px-3 py-2.5">
              <div>
                <div className="text-xs font-medium text-foreground">Allow overlap</div>
                <div className="text-[11px] text-muted-foreground">Leave off to prevent conflicting study blocks.</div>
              </div>
              <Switch checked={allowOverlap} onCheckedChange={setAllowOverlap} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit">Save Block</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
