import React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { localDb } from '../lib/db.ts';
import { usePreferences } from '../contexts/PreferencesContext.tsx';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs.tsx';
import { CalendarTab } from '../components/schedule/CalendarTab.tsx';
import { TimetableTab } from '../components/schedule/TimetableTab.tsx';
import { TasksTab } from '../components/schedule/TasksTab.tsx';
import { SessionsTab } from '../components/schedule/SessionsTab.tsx';
import { GoalsTab, RevisionsTab, ScheduleAnalyticsTab } from '../components/schedule/RevisionsGoalsTab.tsx';

export const SchedulePage: React.FC = () => {
  const { timezone } = usePreferences();

  const events = useLiveQuery(() => localDb.scheduleEvents.toArray(), [], []);
  const blocks = useLiveQuery(() => localDb.timetableBlocks.toArray(), [], []);
  const tasks = useLiveQuery(() => localDb.studyTasks.toArray(), [], []);
  const sessions = useLiveQuery(() => localDb.studySessions.toArray(), [], []);
  const revisions = useLiveQuery(() => localDb.revisionItems.toArray(), [], []);
  const goals = useLiveQuery(() => localDb.studyGoals.toArray(), [], []);

  return (
    <div className="space-y-6">
      <section className="border-b border-border pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Schedule</h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground leading-relaxed">
          Separate database entities for recurring timetable blocks, calendar events, study tasks with postponement history, timestamp-accurate sessions, revision scheduler, goals, and analytics. Active timezone: <span className="font-mono text-xs text-foreground">{timezone}</span>.
        </p>
      </section>

      <Tabs defaultValue="calendar" className="w-full">
        <TabsList className="w-full justify-start overflow-x-auto">
          <TabsTrigger value="calendar">Calendar</TabsTrigger>
          <TabsTrigger value="timetable">Timetable</TabsTrigger>
          <TabsTrigger value="tasks">Tasks</TabsTrigger>
          <TabsTrigger value="sessions">Sessions</TabsTrigger>
          <TabsTrigger value="revisions">Revisions</TabsTrigger>
          <TabsTrigger value="goals">Goals</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="calendar">
          <CalendarTab events={events} />
        </TabsContent>
        <TabsContent value="timetable">
          <TimetableTab blocks={blocks} />
        </TabsContent>
        <TabsContent value="tasks">
          <TasksTab tasks={tasks} />
        </TabsContent>
        <TabsContent value="sessions">
          <SessionsTab sessions={sessions} tasks={tasks} />
        </TabsContent>
        <TabsContent value="revisions">
          <RevisionsTab items={revisions} />
        </TabsContent>
        <TabsContent value="goals">
          <GoalsTab goals={goals} />
        </TabsContent>
        <TabsContent value="analytics">
          <ScheduleAnalyticsTab tasks={tasks} sessions={sessions} />
        </TabsContent>
      </Tabs>
    </div>
  );
};
