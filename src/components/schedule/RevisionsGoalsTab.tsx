import React, { useMemo, useState } from 'react';
import { addDays } from 'date-fns';
import { Plus, CheckCircle2, RotateCcw, Target, BarChart3 } from 'lucide-react';
import { toast } from 'sonner';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { localDb } from '../../lib/db.ts';
import { enqueueSyncMutation } from '../../lib/sync.ts';
import { createUuid } from '../../lib/utils.ts';
import {
  SUPPORTED_COMPETITIONS,
  type GoalHorizon,
  type RevisionItem,
  type StudyGoal,
  type StudySession,
  type StudyTask,
} from '../../types/domain.ts';
import { Button } from '../ui/button.tsx';
import { Input, NativeSelect } from '../ui/input.tsx';
import { Label } from '../ui/label.tsx';

export const RevisionsTab: React.FC<{ items: RevisionItem[] }> = ({ items }) => {
  const [title, setTitle] = useState('');
  const [comp, setComp] = useState('');
  const [intervalDays, setIntervalDays] = useState('3');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const days = Math.max(1, Number.parseInt(intervalDays, 10) || 1);
    const now = new Date();
    const record: RevisionItem = {
      id: createUuid(),
      title: title.trim(),
      competitionCode: comp || null,
      topicLabel: '',
      intervalDays: days,
      nextDueAt: addDays(now, days).toISOString(),
      lastReviewedAt: null,
      status: 'scheduled',
      history: [],
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      version: 1,
    };

    await localDb.transaction('rw', [localDb.revisionItems, localDb.syncQueue], async () => {
      await localDb.revisionItems.put(record);
      await enqueueSyncMutation({
        table: 'revision_items',
        recordId: record.id,
        operation: 'insert',
        baseVersion: 0,
        payload: record as unknown as Record<string, unknown>,
      });
    });

    toast.success('Revision item scheduled.');
    setTitle('');
  };

  const handleMarkReviewed = async (item: RevisionItem) => {
    const nextInterval = Math.min(90, item.intervalDays * 2);
    const now = new Date();
    const updated: RevisionItem = {
      ...item,
      intervalDays: nextInterval,
      lastReviewedAt: now.toISOString(),
      nextDueAt: addDays(now, nextInterval).toISOString(),
      status: 'scheduled',
      history: [
        ...item.history,
        {
          reviewedAt: now.toISOString(),
          previousIntervalDays: item.intervalDays,
          nextIntervalDays: nextInterval,
          outcomeRating: null,
          notes: 'Reviewed and interval doubled.',
        },
      ],
      updatedAt: now.toISOString(),
      version: item.version + 1,
    };

    await localDb.transaction('rw', [localDb.revisionItems, localDb.syncQueue], async () => {
      await localDb.revisionItems.put(updated);
      await enqueueSyncMutation({
        table: 'revision_items',
        recordId: updated.id,
        operation: 'update',
        baseVersion: item.version,
        payload: updated as unknown as Record<string, unknown>,
      });
    });

    toast.success(`Next revision scheduled in ${nextInterval} days.`);
  };

  const sorted = [...items].sort((a, b) => a.nextDueAt.localeCompare(b.nextDueAt));

  return (
    <div className="space-y-5">
      <form onSubmit={handleAdd} className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-12 sm:items-end">
        <div className="space-y-1.5 sm:col-span-5">
          <Label htmlFor="rev-title">Revision Item</Label>
          <Input id="rev-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Topic or question reference to revisit" />
        </div>
        <div className="space-y-1.5 sm:col-span-3">
          <Label htmlFor="rev-comp">Competition</Label>
          <NativeSelect id="rev-comp" value={comp} onChange={(e) => setComp(e.target.value)}>
            <option value="">General</option>
            {SUPPORTED_COMPETITIONS.map((c) => (
              <option key={c.code} value={c.code}>{c.code}</option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="rev-int">Interval (days)</Label>
          <Input id="rev-int" type="number" min={1} max={180} value={intervalDays} onChange={(e) => setIntervalDays(e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" size="sm" className="w-full">
            <Plus className="h-3.5 w-3.5" />
            Schedule
          </Button>
        </div>
      </form>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {sorted.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <RotateCcw className="mx-auto h-6 w-6 text-muted-foreground" />
            <p className="mt-2 text-xs text-muted-foreground">No revision items scheduled yet.</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {sorted.map((item) => {
              const overdue = new Date(item.nextDueAt).getTime() < Date.now();
              return (
                <div key={item.id} className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="text-sm font-medium text-foreground">{item.title}</div>
                    <div className={`mt-0.5 text-xs tabular-nums ${overdue ? 'text-status-danger' : 'text-muted-foreground'}`}>
                      {item.competitionCode ?? 'General'} · Interval {item.intervalDays}d · Due {item.nextDueAt.slice(0, 10)}
                      {overdue ? ' · Overdue' : ''}
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => handleMarkReviewed(item)}>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark Reviewed
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export const GoalsTab: React.FC<{ goals: StudyGoal[] }> = ({ goals }) => {
  const [title, setTitle] = useState('');
  const [horizon, setHorizon] = useState<GoalHorizon>('weekly');
  const [targetValue, setTargetValue] = useState('10');
  const [unit, setUnit] = useState('hours');
  const [targetDate, setTargetDate] = useState(() => addDays(new Date(), 7).toISOString().slice(0, 10));

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const now = new Date().toISOString();
    const record: StudyGoal = {
      id: createUuid(),
      title: title.trim(),
      horizon,
      competitionCode: null,
      targetDate,
      targetValue: Math.max(1, Number(targetValue) || 1),
      currentValue: 0,
      unit: unit.trim() || 'units',
      status: 'active',
      notes: '',
      createdAt: now,
      updatedAt: now,
      version: 1,
    };

    await localDb.transaction('rw', [localDb.studyGoals, localDb.syncQueue], async () => {
      await localDb.studyGoals.put(record);
      await enqueueSyncMutation({
        table: 'goals',
        recordId: record.id,
        operation: 'insert',
        baseVersion: 0,
        payload: record as unknown as Record<string, unknown>,
      });
    });

    toast.success('Goal added.');
    setTitle('');
  };

  const handleIncrement = async (goal: StudyGoal) => {
    const nextVal = goal.currentValue + 1;
    const updated: StudyGoal = {
      ...goal,
      currentValue: nextVal,
      status: nextVal >= goal.targetValue ? 'completed' : 'active',
      updatedAt: new Date().toISOString(),
      version: goal.version + 1,
    };
    await localDb.transaction('rw', [localDb.studyGoals, localDb.syncQueue], async () => {
      await localDb.studyGoals.put(updated);
      await enqueueSyncMutation({
        table: 'goals',
        recordId: updated.id,
        operation: 'update',
        baseVersion: goal.version,
        payload: updated as unknown as Record<string, unknown>,
      });
    });
  };

  return (
    <div className="space-y-5">
      <form onSubmit={handleAdd} className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-12 sm:items-end">
        <div className="space-y-1.5 sm:col-span-4">
          <Label htmlFor="goal-title">Goal Title</Label>
          <Input id="goal-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Complete 6 proof writeups" />
        </div>
        <div className="space-y-1.5 sm:col-span-3">
          <Label htmlFor="goal-horizon">Horizon</Label>
          <NativeSelect id="goal-horizon" value={horizon} onChange={(e) => setHorizon(e.target.value as GoalHorizon)}>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="competition_milestone">Competition milestone</option>
            <option value="research_milestone">Research milestone</option>
          </NativeSelect>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="goal-target">Target</Label>
          <Input id="goal-target" type="number" min={1} value={targetValue} onChange={(e) => setTargetValue(e.target.value)} />
        </div>
        <div className="space-y-1.5 sm:col-span-1">
          <Label htmlFor="goal-unit">Unit</Label>
          <Input id="goal-unit" value={unit} onChange={(e) => setUnit(e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" size="sm" className="w-full">
            <Plus className="h-3.5 w-3.5" />
            Add Goal
          </Button>
        </div>
        <div className="space-y-1.5 sm:col-span-3">
          <Label htmlFor="goal-date">Target Date</Label>
          <Input id="goal-date" type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
        </div>
      </form>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {goals.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <Target className="mx-auto h-6 w-6 text-muted-foreground" />
            <p className="mt-2 text-xs text-muted-foreground">No goals recorded yet.</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {goals.map((g) => (
              <div key={g.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="text-sm font-medium text-foreground">{g.title}</div>
                  <div className="text-xs text-muted-foreground tabular-nums">
                    {g.horizon.replace('_', ' ')} · Target {g.targetDate} · {g.currentValue} / {g.targetValue} {g.unit} · {g.status}
                  </div>
                  <div className="h-1.5 w-full max-w-md overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${Math.min(100, (g.currentValue / Math.max(1, g.targetValue)) * 100)}%` }}
                    />
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={() => handleIncrement(g)}>
                  +1 {g.unit}
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const ScheduleAnalyticsTab: React.FC<{ tasks: StudyTask[]; sessions: StudySession[] }> = ({
  tasks,
  sessions,
}) => {
  const completedTasks = tasks.filter((t) => t.status === 'completed').length;
  const overdueTasks = tasks.filter(
    (t) => t.status !== 'completed' && t.status !== 'archived' && t.deadlineAt && new Date(t.deadlineAt).getTime() < Date.now(),
  ).length;
  const totalPlanned = sessions.reduce((acc, s) => acc + s.plannedMinutes, 0);
  const totalActual = sessions.reduce((acc, s) => acc + s.actualMinutes, 0);
  const adherence = totalPlanned > 0 ? Math.round((totalActual / totalPlanned) * 100) : null;

  const chartData = useMemo(() => {
    const map = new Map<string, { label: string; planned: number; actual: number }>();
    for (const s of sessions) {
      if (s.endedAt === null) continue;
      const key = s.competitionCode || 'General';
      const cur = map.get(key) ?? { label: key, planned: 0, actual: 0 };
      cur.planned += s.plannedMinutes;
      cur.actual += s.actualMinutes;
      map.set(key, cur);
    }
    return Array.from(map.values());
  }, [sessions]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-card p-5">
          <div className="text-xs text-muted-foreground">Planned vs Actual</div>
          <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-foreground">
            {totalActual} / {totalPlanned} min
          </div>
        </div>
        <div className="bg-card p-5">
          <div className="text-xs text-muted-foreground">Schedule Adherence</div>
          <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-foreground">
            {adherence !== null ? `${adherence}%` : '—'}
          </div>
        </div>
        <div className="bg-card p-5">
          <div className="text-xs text-muted-foreground">Tasks Completed</div>
          <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-foreground">
            {completedTasks} / {tasks.length}
          </div>
        </div>
        <div className="bg-card p-5">
          <div className="text-xs text-muted-foreground">Overdue Tasks</div>
          <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-foreground">
            {overdueTasks}
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card p-5">
        <h3 className="text-sm font-semibold text-foreground">Planned vs Actual Minutes by Competition</h3>
        <p className="text-xs text-muted-foreground">
          Computed strictly from recorded study sessions in local IndexedDB.
        </p>
        {chartData.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <BarChart3 className="h-6 w-6 text-muted-foreground" />
            <p className="mt-2 text-xs text-muted-foreground">
              Complete at least one study session to generate analytics charts.
            </p>
          </div>
        ) : (
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
                <YAxis tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border)',
                    color: 'var(--foreground)',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="planned" name="Planned (min)" fill="#64748b" radius={[3, 3, 0, 0]} />
                <Bar dataKey="actual" name="Actual (min)" fill="#2563eb" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
};
