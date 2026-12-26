import React, { useState } from 'react';
import { Plus, CheckCircle2, CalendarArrowUp, History, ListTodo } from 'lucide-react';
import { toast } from 'sonner';
import { localDb } from '../../lib/db.ts';
import { enqueueSyncMutation } from '../../lib/sync.ts';
import { studyTaskInputSchema } from '../../lib/validation.ts';
import { createUuid } from '../../lib/utils.ts';
import { SUPPORTED_COMPETITIONS, type StudyTask, type TaskPriority, type TaskStatus } from '../../types/domain.ts';
import { Button } from '../ui/button.tsx';
import { Input, NativeSelect, Textarea } from '../ui/input.tsx';
import { Label } from '../ui/label.tsx';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog.tsx';

export const TasksTab: React.FC<{ tasks: StudyTask[] }> = ({ tasks }) => {
  const [createOpen, setCreateOpen] = useState(false);
  const [postponeTask, setPostponeTask] = useState<StudyTask | null>(null);
  const [historyTask, setHistoryTask] = useState<StudyTask | null>(null);

  const [title, setTitle] = useState('');
  const [comp, setComp] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [chapterTopic, setChapterTopic] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [deadline, setDeadline] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState('60');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [newDeadline, setNewDeadline] = useState('');
  const [postponeReason, setPostponeReason] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = studyTaskInputSchema.safeParse({
      title,
      competitionCode: comp || null,
      subjectName,
      chapterTopic,
      priority,
      deadlineAt: deadline ? new Date(deadline).toISOString() : null,
      estimatedMinutes: Number.parseInt(estimatedMinutes, 10) || 45,
      notes,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid task fields.');
      return;
    }

    const now = new Date().toISOString();
    const record: StudyTask = {
      id: createUuid(),
      ...parsed.data,
      status: 'pending',
      postponementHistory: [],
      createdAt: now,
      updatedAt: now,
      version: 1,
    };

    await localDb.transaction('rw', [localDb.studyTasks, localDb.syncQueue], async () => {
      await localDb.studyTasks.put(record);
      await enqueueSyncMutation({
        table: 'study_tasks',
        recordId: record.id,
        operation: 'insert',
        baseVersion: 0,
        payload: record as unknown as Record<string, unknown>,
      });
    });

    toast.success('Study task created.');
    setTitle('');
    setSubjectName('');
    setChapterTopic('');
    setDeadline('');
    setNotes('');
    setCreateOpen(false);
  };

  const handleStatusChange = async (task: StudyTask, nextStatus: TaskStatus) => {
    const updated: StudyTask = {
      ...task,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
      version: task.version + 1,
    };
    await localDb.transaction('rw', [localDb.studyTasks, localDb.syncQueue], async () => {
      await localDb.studyTasks.put(updated);
      await enqueueSyncMutation({
        table: 'study_tasks',
        recordId: updated.id,
        operation: 'update',
        baseVersion: task.version,
        payload: updated as unknown as Record<string, unknown>,
      });
    });
    toast.success(`Task marked ${nextStatus.replace('_', ' ')}.`);
  };

  const handlePostpone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postponeTask || !newDeadline) return;
    const now = new Date().toISOString();
    const nextIso = new Date(newDeadline).toISOString();
    const updated: StudyTask = {
      ...postponeTask,
      deadlineAt: nextIso,
      status: 'postponed',
      postponementHistory: [
        ...postponeTask.postponementHistory,
        {
          previousDeadlineAt: postponeTask.deadlineAt,
          newDeadlineAt: nextIso,
          reason: postponeReason.trim() || 'Rescheduled by user.',
          postponedAt: now,
        },
      ],
      updatedAt: now,
      version: postponeTask.version + 1,
    };

    await localDb.transaction('rw', [localDb.studyTasks, localDb.syncQueue], async () => {
      await localDb.studyTasks.put(updated);
      await enqueueSyncMutation({
        table: 'study_tasks',
        recordId: updated.id,
        operation: 'update',
        baseVersion: postponeTask.version,
        payload: updated as unknown as Record<string, unknown>,
      });
    });

    toast.success('Task postponed with audit history preserved.');
    setPostponeTask(null);
    setNewDeadline('');
    setPostponeReason('');
  };

  const sorted = [...tasks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          Tasks are never silently deleted or rescheduled. Postponing preserves the original deadline inside an audit trail.
        </p>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          Add Task
        </Button>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {sorted.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <ListTodo className="mx-auto h-6 w-6 text-muted-foreground" />
            <p className="mt-2 text-sm font-medium text-foreground">No study tasks created yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Add competition-linked tasks with priority, deadline, and estimated duration.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-secondary/50 text-xs font-medium text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Task &amp; Topic</th>
                  <th className="px-4 py-3">Priority / Status</th>
                  <th className="px-4 py-3">Deadline</th>
                  <th className="px-4 py-3 text-right">Est.</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sorted.map((task) => {
                  const isOverdue =
                    task.status !== 'completed' &&
                    task.status !== 'archived' &&
                    task.deadlineAt &&
                    new Date(task.deadlineAt).getTime() < Date.now();
                  return (
                    <tr key={task.id} className="hover:bg-secondary/30 transition-colors">
                      <td className="px-4 py-3.5 align-top">
                        <div className={`font-medium ${task.status === 'completed' ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                          {task.title}
                        </div>
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          {task.competitionCode ?? 'General'}
                          {task.subjectName ? ` · ${task.subjectName}` : ''}
                          {task.chapterTopic ? ` · ${task.chapterTopic}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top text-xs whitespace-nowrap">
                        <div className="capitalize font-medium text-foreground">{task.priority}</div>
                        <div className={`mt-0.5 capitalize ${isOverdue ? 'text-status-danger' : 'text-muted-foreground'}`}>
                          {task.status.replace('_', ' ')}
                          {isOverdue ? ' · overdue' : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top text-xs tabular-nums text-muted-foreground whitespace-nowrap">
                        {task.deadlineAt ? task.deadlineAt.slice(0, 16).replace('T', ' ') : '—'}
                        {task.postponementHistory.length > 0 && (
                          <div className="text-[11px] text-status-warning">
                            Postponed {task.postponementHistory.length}×
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top text-right font-mono text-xs tabular-nums text-foreground">
                        {task.estimatedMinutes}m
                      </td>
                      <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {task.status !== 'completed' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleStatusChange(task, 'completed')}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Complete
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-9 w-9"
                            aria-label="Postpone task"
                            onClick={() => {
                              setPostponeTask(task);
                              setNewDeadline('');
                              setPostponeReason('');
                            }}
                          >
                            <CalendarArrowUp className="h-4 w-4" />
                          </Button>
                          {task.postponementHistory.length > 0 && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-9 w-9"
                              aria-label="View postponement history"
                              onClick={() => setHistoryTask(task)}
                            >
                              <History className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Task Dialog */}
      <Dialog open={createOpen} onOpenChange={(o) => { setCreateOpen(o); if (!o) setError(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Study Task</DialogTitle>
            <DialogDescription>Separate from calendar events and recorded study sessions.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            {error && (
              <div role="alert" className="rounded-md border border-status-danger/40 bg-status-danger/10 px-3 py-2 text-xs text-status-danger">
                {error}
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="task-title">Task Title *</Label>
              <Input id="task-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Derive rotational inertia identities" />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="task-comp">Competition</Label>
                <NativeSelect id="task-comp" value={comp} onChange={(e) => setComp(e.target.value)}>
                  <option value="">General</option>
                  {SUPPORTED_COMPETITIONS.map((c) => (
                    <option key={c.code} value={c.code}>{c.code}</option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="task-priority">Priority</Label>
                <NativeSelect id="task-priority" value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </NativeSelect>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="task-subj">Subject</Label>
                <Input id="task-subj" value={subjectName} onChange={(e) => setSubjectName(e.target.value)} placeholder="e.g. Mechanics" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="task-topic">Chapter / Topic</Label>
                <Input id="task-topic" value={chapterTopic} onChange={(e) => setChapterTopic(e.target.value)} placeholder="e.g. Rigid Bodies" />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="task-deadline">Deadline</Label>
                <Input id="task-deadline" type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="task-est">Estimated Duration (min)</Label>
                <Input id="task-est" type="number" min={5} max={1440} value={estimatedMinutes} onChange={(e) => setEstimatedMinutes(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-notes">Notes</Label>
              <Textarea id="task-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit">Create Task</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Postpone Dialog */}
      <Dialog open={Boolean(postponeTask)} onOpenChange={(o) => !o && setPostponeTask(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Postpone Task</DialogTitle>
            <DialogDescription>Preserves the previous deadline inside postponement history.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePostpone} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="pp-deadline">New Deadline *</Label>
              <Input id="pp-deadline" type="datetime-local" required value={newDeadline} onChange={(e) => setNewDeadline(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pp-reason">Reason</Label>
              <Textarea id="pp-reason" value={postponeReason} onChange={(e) => setPostponeReason(e.target.value)} placeholder="Why is this task being moved?" />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setPostponeTask(null)}>Cancel</Button>
              <Button type="submit">Save Postponement</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Postponement History Dialog */}
      <Dialog open={Boolean(historyTask)} onOpenChange={(o) => !o && setHistoryTask(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Postponement History</DialogTitle>
            <DialogDescription>{historyTask?.title}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {historyTask?.postponementHistory.map((p, i) => (
              <div key={i} className="border-b border-border pb-3 last:border-0 text-xs">
                <div className="font-medium text-foreground tabular-nums">
                  {p.previousDeadlineAt ? p.previousDeadlineAt.slice(0, 10) : 'No deadline'} → {p.newDeadlineAt.slice(0, 10)}
                </div>
                <p className="mt-1 text-muted-foreground">{p.reason}</p>
                <div className="mt-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
                  Logged {p.postponedAt.replace('T', ' ').slice(0, 16)}
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
