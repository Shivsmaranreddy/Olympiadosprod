import React, { useMemo, useState } from 'react';
import { addDays, endOfMonth, format, startOfDay, startOfMonth, startOfWeek, eachDayOfInterval, isSameDay } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';
import { Plus, Trash2, Calendar as CalendarIcon } from 'lucide-react';
import { toast } from 'sonner';
import { localDb } from '../../lib/db.ts';
import { enqueueSyncMutation } from '../../lib/sync.ts';
import { findOverlappingEvents, scheduleEventInputSchema } from '../../lib/validation.ts';
import { createUuid } from '../../lib/utils.ts';
import { SUPPORTED_COMPETITIONS, type ScheduleEvent, type ScheduleEventType } from '../../types/domain.ts';
import { usePreferences } from '../../contexts/PreferencesContext.tsx';
import { Button } from '../ui/button.tsx';
import { Input, NativeSelect, Textarea } from '../ui/input.tsx';
import { Label } from '../ui/label.tsx';
import { Switch } from '../ui/switch.tsx';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog.tsx';

type CalView = 'day' | 'week' | 'month' | 'agenda';

const EVENT_TYPE_LABEL: Record<ScheduleEventType, string> = {
  exam: 'Examination',
  deadline: 'Deadline',
  holiday: 'Holiday',
  milestone: 'Milestone',
  study: 'Study Event',
  other: 'Other',
};

export const CalendarTab: React.FC<{ events: ScheduleEvent[] }> = ({ events }) => {
  const { timezone, allowOverlappingBlocks } = usePreferences();
  const [view, setView] = useState<CalView>('week');
  const [anchor, setAnchor] = useState<Date>(() => startOfDay(new Date()));
  const [open, setOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [eventType, setEventType] = useState<ScheduleEventType>('study');
  const [comp, setComp] = useState('');
  const [startInput, setStartInput] = useState(() => {
    const d = new Date();
    d.setMinutes(0, 0, 0);
    return format(d, "yyyy-MM-dd'T'HH:mm");
  });
  const [endInput, setEndInput] = useState(() => {
    const d = new Date();
    d.setHours(d.getHours() + 1, 0, 0, 0);
    return format(d, "yyyy-MM-dd'T'HH:mm");
  });
  const [rrule, setRrule] = useState('');
  const [allowOverlap, setAllowOverlap] = useState(allowOverlappingBlocks);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const daysToDisplay = useMemo(() => {
    if (view === 'day') return [anchor];
    if (view === 'week') {
      const start = startOfWeek(anchor, { weekStartsOn: 1 });
      return eachDayOfInterval({ start, end: addDays(start, 6) });
    }
    const mStart = startOfMonth(anchor);
    const mEnd = endOfMonth(anchor);
    return eachDayOfInterval({ start: mStart, end: mEnd });
  }, [anchor, view]);

  const sortedEvents = useMemo(
    () => [...events].sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime()),
    [events],
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const startIso = new Date(startInput).toISOString();
    const endIso = new Date(endInput).toISOString();

    const parsed = scheduleEventInputSchema.safeParse({
      title,
      eventType,
      competitionCode: comp || null,
      startAt: startIso,
      endAt: endIso,
      timezone,
      rrule: rrule.trim() || null,
      allowOverlap,
      notes,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid event details.');
      return;
    }

    const id = createUuid();
    const conflicts = findOverlappingEvents(
      { id, startAt: startIso, endAt: endIso, allowOverlap },
      events,
    );
    if (conflicts.length > 0) {
      setError(`Overlaps with "${conflicts[0].title}". Enable "Allow overlap" to schedule concurrently.`);
      return;
    }

    const now = new Date().toISOString();
    const record: ScheduleEvent = {
      id,
      title: parsed.data.title,
      eventType: parsed.data.eventType,
      competitionCode: parsed.data.competitionCode,
      startAt: parsed.data.startAt,
      endAt: parsed.data.endAt,
      timezone,
      rrule: parsed.data.rrule,
      allowOverlap: parsed.data.allowOverlap,
      notes: parsed.data.notes,
      createdAt: now,
      updatedAt: now,
      version: 1,
    };

    await localDb.transaction('rw', [localDb.scheduleEvents, localDb.syncQueue], async () => {
      await localDb.scheduleEvents.put(record);
      await enqueueSyncMutation({
        table: 'schedule_events',
        recordId: record.id,
        operation: 'insert',
        baseVersion: 0,
        payload: record as unknown as Record<string, unknown>,
      });
    });

    toast.success('Calendar event added.');
    setTitle('');
    setNotes('');
    setRrule('');
    setOpen(false);
  };

  const handleDelete = async (ev: ScheduleEvent) => {
    await localDb.transaction('rw', [localDb.scheduleEvents, localDb.syncQueue], async () => {
      await localDb.scheduleEvents.delete(ev.id);
      await enqueueSyncMutation({
        table: 'schedule_events',
        recordId: ev.id,
        operation: 'delete',
        baseVersion: ev.version,
        payload: { id: ev.id },
      });
    });
    toast.success('Event removed.');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex items-center gap-1 rounded-lg bg-secondary p-1 w-fit">
          {(['day', 'week', 'month', 'agenda'] as CalView[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                view === v ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {v}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {view !== 'agenda' && (
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setAnchor((d) => addDays(d, view === 'day' ? -1 : view === 'week' ? -7 : -30))
                }
              >
                Prev
              </Button>
              <Button variant="outline" size="sm" onClick={() => setAnchor(startOfDay(new Date()))}>
                Today
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setAnchor((d) => addDays(d, view === 'day' ? 1 : view === 'week' ? 7 : 30))
                }
              >
                Next
              </Button>
            </div>
          )}
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add Event
          </Button>
        </div>
      </div>

      {view === 'agenda' ? (
        <div className="rounded-lg border border-border bg-card">
          {sortedEvents.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <CalendarIcon className="mx-auto h-6 w-6 text-muted-foreground" />
              <p className="mt-2 text-sm font-medium text-foreground">No calendar events yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Add verified examination dates, deadlines, holidays, or study events in {timezone}.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {sortedEvents.map((ev) => (
                <div key={ev.id} className="flex items-start justify-between gap-4 px-5 py-3.5">
                  <div>
                    <div className="text-sm font-medium text-foreground">{ev.title}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                      {EVENT_TYPE_LABEL[ev.eventType]}
                      {ev.competitionCode ? ` · ${ev.competitionCode}` : ''}
                      {' · '}
                      {formatInTimeZone(new Date(ev.startAt), timezone, 'dd MMM yyyy HH:mm')} –{' '}
                      {formatInTimeZone(new Date(ev.endAt), timezone, 'HH:mm')} ({timezone})
                    </div>
                    {ev.notes && <p className="mt-1 text-xs text-muted-foreground">{ev.notes}</p>}
                  </div>
                  <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label="Delete event" onClick={() => handleDelete(ev)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className={`grid gap-px overflow-hidden rounded-lg border border-border bg-border ${
          view === 'day' ? 'grid-cols-1' : view === 'week' ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-7' : 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-7'
        }`}>
          {daysToDisplay.map((day) => {
            const dayEvents = sortedEvents.filter((ev) => isSameDay(new Date(ev.startAt), day));
            return (
              <div key={day.toISOString()} className="min-h-[116px] bg-card p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground tabular-nums">
                    {format(day, view === 'month' ? 'd MMM' : 'EEE d')}
                  </span>
                  {dayEvents.length > 0 && (
                    <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                      {dayEvents.length}
                    </span>
                  )}
                </div>
                <div className="mt-2 space-y-1.5">
                  {dayEvents.map((ev) => (
                    <div key={ev.id} className="rounded-md border border-border bg-secondary/60 px-2 py-1.5 text-xs">
                      <div className="font-medium text-foreground truncate">{ev.title}</div>
                      <div className="text-[11px] text-muted-foreground tabular-nums">
                        {formatInTimeZone(new Date(ev.startAt), timezone, 'HH:mm')} · {ev.eventType}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setError(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Calendar Event</DialogTitle>
            <DialogDescription>Stored independently from tasks and actual study sessions ({timezone}).</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            {error && (
              <div role="alert" className="rounded-md border border-status-danger/40 bg-status-danger/10 px-3 py-2 text-xs text-status-danger">
                {error}
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="ev-title">Event Title *</Label>
              <Input id="ev-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Mock proof session" />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ev-type">Event Type</Label>
                <NativeSelect id="ev-type" value={eventType} onChange={(e) => setEventType(e.target.value as ScheduleEventType)}>
                  {Object.entries(EVENT_TYPE_LABEL).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ev-comp">Competition</Label>
                <NativeSelect id="ev-comp" value={comp} onChange={(e) => setComp(e.target.value)}>
                  <option value="">General / Unlinked</option>
                  {SUPPORTED_COMPETITIONS.map((c) => (
                    <option key={c.code} value={c.code}>{c.code}</option>
                  ))}
                </NativeSelect>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ev-start">Start *</Label>
                <Input id="ev-start" type="datetime-local" required value={startInput} onChange={(e) => setStartInput(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ev-end">End *</Label>
                <Input id="ev-end" type="datetime-local" required value={endInput} onChange={(e) => setEndInput(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ev-rrule">Recurrence Rule (Optional RRULE)</Label>
              <Input id="ev-rrule" value={rrule} onChange={(e) => setRrule(e.target.value)} placeholder="e.g. FREQ=WEEKLY;BYDAY=MO,WE" className="font-mono text-xs" />
            </div>
            <div className="flex items-center justify-between rounded-md border border-border px-3 py-2.5">
              <div>
                <div className="text-xs font-medium text-foreground">Allow overlapping event</div>
                <div className="text-[11px] text-muted-foreground">Prevented by default to avoid schedule collisions.</div>
              </div>
              <Switch checked={allowOverlap} onCheckedChange={setAllowOverlap} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ev-notes">Notes</Label>
              <Textarea id="ev-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit">Save Event</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
