import React, { useEffect, useState } from 'react';
import { Play, Square, Timer } from 'lucide-react';
import { toast } from 'sonner';
import { localDb } from '../../lib/db.ts';
import { enqueueSyncMutation } from '../../lib/sync.ts';
import { computeElapsedSeconds } from '../../lib/validation.ts';
import { createUuid, formatDuration } from '../../lib/utils.ts';
import { SUPPORTED_COMPETITIONS, type StudySession, type StudyTask } from '../../types/domain.ts';
import { Button } from '../ui/button.tsx';
import { Input, NativeSelect, Textarea } from '../ui/input.tsx';
import { Label } from '../ui/label.tsx';

export const SessionsTab: React.FC<{ sessions: StudySession[]; tasks: StudyTask[] }> = ({
  sessions,
  tasks,
}) => {
  const activeSession = sessions.find((s) => s.endedAt === null) ?? null;
  const [tick, setTick] = useState(() => Date.now());

  const [taskId, setTaskId] = useState('');
  const [comp, setComp] = useState('');
  const [topicLabel, setTopicLabel] = useState('');
  const [plannedMinutes, setPlannedMinutes] = useState('45');
  const [stopNotes, setStopNotes] = useState('');

  useEffect(() => {
    if (!activeSession) return;
    const id = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeSession]);

  const elapsedSeconds = activeSession
    ? computeElapsedSeconds(activeSession.startedAt, null, tick)
    : 0;

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activeSession) return;
    const linkedTask = tasks.find((t) => t.id === taskId) ?? null;
    const now = new Date().toISOString();
    const record: StudySession = {
      id: createUuid(),
      taskId: linkedTask?.id ?? null,
      competitionCode: comp || linkedTask?.competitionCode || null,
      topicLabel: topicLabel.trim() || linkedTask?.chapterTopic || linkedTask?.title || 'Study session',
      startedAt: now,
      endedAt: null,
      plannedMinutes: Math.max(0, Number.parseInt(plannedMinutes, 10) || 0),
      actualMinutes: 0,
      sessionNotes: '',
      createdAt: now,
      updatedAt: now,
      version: 1,
    };

    await localDb.transaction('rw', [localDb.studySessions, localDb.syncQueue], async () => {
      await localDb.studySessions.put(record);
      await enqueueSyncMutation({
        table: 'study_sessions',
        recordId: record.id,
        operation: 'insert',
        baseVersion: 0,
        payload: record as unknown as Record<string, unknown>,
      });
    });

    toast.success('Study session started (timestamp-accurate).');
    setTopicLabel('');
  };

  const handleStop = async () => {
    if (!activeSession) return;
    const endedAt = new Date().toISOString();
    const actualSeconds = computeElapsedSeconds(activeSession.startedAt, endedAt);
    const actualMinutes = Math.max(1, Math.round(actualSeconds / 60));

    const updated: StudySession = {
      ...activeSession,
      endedAt,
      actualMinutes,
      sessionNotes: stopNotes.trim(),
      updatedAt: endedAt,
      version: activeSession.version + 1,
    };

    await localDb.transaction('rw', [localDb.studySessions, localDb.syncQueue], async () => {
      await localDb.studySessions.put(updated);
      await enqueueSyncMutation({
        table: 'study_sessions',
        recordId: updated.id,
        operation: 'update',
        baseVersion: activeSession.version,
        payload: updated as unknown as Record<string, unknown>,
      });
    });

    setStopNotes('');
    toast.success(`Logged ${actualMinutes} minutes.`);
  };

  const completedSessions = [...sessions]
    .filter((s) => s.endedAt !== null)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-border bg-card p-5">
        {activeSession ? (
          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-xs font-medium text-muted-foreground">Active Session · Elapsed from Timestamp</div>
                <div className="mt-1 text-base font-semibold text-foreground">{activeSession.topicLabel}</div>
                <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                  {activeSession.competitionCode ?? 'General'} · Planned {activeSession.plannedMinutes} min · Started {activeSession.startedAt.replace('T', ' ').slice(0, 16)}
                </div>
              </div>
              <div className="font-mono text-3xl font-semibold tabular-nums text-foreground">
                {formatDuration(elapsedSeconds)}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="session-notes">Session Notes</Label>
              <Textarea
                id="session-notes"
                value={stopNotes}
                onChange={(e) => setStopNotes(e.target.value)}
                placeholder="Summarize what you solved, derivations checked, or questions to revisit..."
              />
            </div>
            <div className="flex justify-end">
              <Button variant="destructive" size="sm" onClick={handleStop}>
                <Square className="h-3.5 w-3.5" />
                End &amp; Save Session
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleStart} className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Start Study Session</h3>
              <p className="text-xs text-muted-foreground">
                Elapsed time is computed from ISO start/end timestamps so browser tab suspension cannot lose accuracy.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="ss-task">Link Task (Optional)</Label>
                <NativeSelect id="ss-task" value={taskId} onChange={(e) => setTaskId(e.target.value)}>
                  <option value="">No linked task</option>
                  {tasks.filter((t) => t.status !== 'completed' && t.status !== 'archived').map((t) => (
                    <option key={t.id} value={t.id}>{t.title}</option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ss-comp">Competition</Label>
                <NativeSelect id="ss-comp" value={comp} onChange={(e) => setComp(e.target.value)}>
                  <option value="">General</option>
                  {SUPPORTED_COMPETITIONS.map((c) => (
                    <option key={c.code} value={c.code}>{c.code}</option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ss-topic">Topic Label</Label>
                <Input id="ss-topic" value={topicLabel} onChange={(e) => setTopicLabel(e.target.value)} placeholder="e.g. Graph DP" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ss-plan">Planned Minutes</Label>
                <Input id="ss-plan" type="number" min={0} max={720} value={plannedMinutes} onChange={(e) => setPlannedMinutes(e.target.value)} />
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="submit" size="sm">
                <Play className="h-3.5 w-3.5" />
                Start Timer
              </Button>
            </div>
          </form>
        )}
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="border-b border-border px-5 py-3.5 text-sm font-semibold text-foreground">
          Recorded Study Sessions
        </div>
        {completedSessions.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <Timer className="mx-auto h-6 w-6 text-muted-foreground" />
            <p className="mt-2 text-xs text-muted-foreground">No completed sessions logged yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-secondary/50 text-xs font-medium text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Topic &amp; Notes</th>
                  <th className="px-4 py-3">Competition</th>
                  <th className="px-4 py-3">Started</th>
                  <th className="px-4 py-3 text-right">Planned</th>
                  <th className="px-4 py-3 text-right">Actual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {completedSessions.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">{s.topicLabel}</div>
                      {s.sessionNotes && <div className="mt-0.5 text-xs text-muted-foreground">{s.sessionNotes}</div>}
                    </td>
                    <td className="px-4 py-3 text-xs text-foreground">{s.competitionCode ?? 'General'}</td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-muted-foreground whitespace-nowrap">
                      {s.startedAt.replace('T', ' ').slice(0, 16)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-muted-foreground">{s.plannedMinutes}m</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-foreground">{s.actualMinutes}m</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
