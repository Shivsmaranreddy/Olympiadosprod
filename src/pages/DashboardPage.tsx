import React from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowRight, CalendarClock, Database, ShieldCheck, Settings } from 'lucide-react';
import { localDb } from '../lib/db.ts';
import { SUPPORTED_COMPETITIONS } from '../types/domain.ts';
import { PROPOSED_MIGRATIONS, SCHEMA_TABLES } from '../lib/sqlMigrations.ts';
import { isSupabaseConfigured } from '../lib/supabase.ts';
import { usePreferences } from '../contexts/PreferencesContext.tsx';
import { Button } from '../components/ui/button.tsx';

export const DashboardPage: React.FC = () => {
  const { timezone } = usePreferences();

  const sources = useLiveQuery(() => localDb.sourceRegistry.toArray(), [], []);
  const tasks = useLiveQuery(() => localDb.studyTasks.toArray(), [], []);
  const sessions = useLiveQuery(() => localDb.studySessions.toArray(), [], []);
  const events = useLiveQuery(() => localDb.scheduleEvents.toArray(), [], []);
  const revisions = useLiveQuery(() => localDb.revisionItems.toArray(), [], []);
  const syncQueue = useLiveQuery(() => localDb.syncQueue.toArray(), [], []);

  const officialSourcesCount = sources.filter((s) => s.verificationStatus === 'official').length;
  const openTasksCount = tasks.filter((t) => t.status === 'pending' || t.status === 'in_progress' || t.status === 'postponed').length;
  const totalLoggedMinutes = sessions.reduce((acc, s) => acc + (s.actualMinutes || 0), 0);
  const pendingSyncCount = syncQueue.filter((q) => q.status !== 'failed').length;
  const nowMs = Date.now();
  const overdueRevisionsCount = revisions.filter((r) => r.status !== 'completed' && new Date(r.nextDueAt).getTime() < nowMs).length;
  const upcomingEvents = [...events]
    .filter((e) => new Date(e.endAt).getTime() >= nowMs)
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())
    .slice(0, 4);

  return (
    <div className="space-y-8">
      {/* Header Region */}
      <section className="flex flex-col gap-5 border-b border-border pb-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            Foundation Milestone · IOI · IPhO · IMO · IOAI · ISEF
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            OlympiadOS Workspace Foundation
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Local-first architecture backed by IndexedDB with proposed PostgreSQL migrations, strict Row Level Security policies, primary-source verification, and timezone-aware scheduling ({timezone}). Zero fabricated or mock production records are loaded.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button asChild size="sm">
            <Link to="/settings?tab=database">
              <Database className="h-3.5 w-3.5" />
              Review SQL &amp; RLS
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/sources">
              <ShieldCheck className="h-3.5 w-3.5" />
              Source Registry
            </Link>
          </Button>
        </div>
      </section>

      {/* Live Local Metrics Strip (Real IndexedDB State Only) */}
      <section aria-label="Workspace counts" className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-card p-5">
          <div className="text-xs font-medium text-muted-foreground">Verified Official Sources</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {officialSourcesCount}
          </div>
          <div className="mt-1 text-xs text-muted-foreground tabular-nums">
            {sources.length} total registered
          </div>
        </div>
        <div className="bg-card p-5">
          <div className="text-xs font-medium text-muted-foreground">Open Study Tasks</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {openTasksCount}
          </div>
          <div className="mt-1 text-xs text-muted-foreground tabular-nums">
            {overdueRevisionsCount} overdue revisions
          </div>
        </div>
        <div className="bg-card p-5">
          <div className="text-xs font-medium text-muted-foreground">Logged Study Time</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {totalLoggedMinutes} min
          </div>
          <div className="mt-1 text-xs text-muted-foreground tabular-nums">
            {sessions.length} recorded sessions
          </div>
        </div>
        <div className="bg-card p-5">
          <div className="text-xs font-medium text-muted-foreground">Pending Sync Queue</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {pendingSyncCount}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {isSupabaseConfigured ? 'Supabase env detected' : 'Awaiting Supabase config'}
          </div>
        </div>
      </section>

      {/* Primary Two-Column Layout */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Foundation Validation Checklist */}
        <div className="rounded-lg border border-border bg-card lg:col-span-7">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-foreground">Foundation Validation Scope</h2>
              <p className="text-xs text-muted-foreground">
                Review these deliverables before enabling remaining module implementations.
              </p>
            </div>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">
              {PROPOSED_MIGRATIONS.length} SQL files
            </span>
          </div>
          <div className="divide-y divide-border">
            {[
              {
                title: 'Normalized PostgreSQL Schema',
                detail: `${SCHEMA_TABLES.length} tables with UUID keys, check constraints, and official-vs-generated separation.`,
                to: '/settings?tab=database',
                cta: 'Inspect',
              },
              {
                title: 'Row Level Security & Private Storage',
                detail: 'auth.uid() ownership policies across all exposed tables and folder-confined PDF Storage bucket.',
                to: '/settings?tab=database',
                cta: 'Review RLS',
              },
              {
                title: 'Primary-Source Registry Module',
                detail: 'HTTPS validation, official/needs-verification/rejected workflow, and verification history log.',
                to: '/sources',
                cta: 'Open',
              },
              {
                title: 'Schedule & Timezone Architecture',
                detail: 'Separate Timetable, Events, Tasks (postponement log), Sessions (timestamp timer), Revisions, and Goals.',
                to: '/schedule',
                cta: 'Open',
              },
              {
                title: 'Supabase Client, Auth & Backup',
                detail: 'Public env var architecture, sign-in/up UI, offline sync queue, PWA install, and JSON export/import.',
                to: '/settings',
                cta: 'Configure',
              },
            ].map((item) => (
              <div key={item.title} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-0.5">
                  <div className="text-sm font-medium text-foreground">{item.title}</div>
                  <p className="text-xs text-muted-foreground leading-relaxed">{item.detail}</p>
                </div>
                <Link
                  to={item.to}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline whitespace-nowrap shrink-0"
                >
                  {item.cta}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Supported Competitions & Upcoming Events */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-lg border border-border bg-card">
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-base font-semibold text-foreground">Supported Competitions</h2>
              <p className="text-xs text-muted-foreground">
                Live counts from your local registry. No unverified dates or URLs pre-seeded.
              </p>
            </div>
            <div className="divide-y divide-border">
              {SUPPORTED_COMPETITIONS.map((comp) => {
                const srcCount = sources.filter((s) => s.competitionCode === comp.code).length;
                const taskCount = tasks.filter((t) => t.competitionCode === comp.code && t.status !== 'completed' && t.status !== 'archived').length;
                return (
                  <div key={comp.code} className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground">{comp.code}</div>
                      <div className="truncate text-xs text-muted-foreground">{comp.name}</div>
                    </div>
                    <div className="text-right text-xs tabular-nums text-muted-foreground whitespace-nowrap shrink-0">
                      {srcCount} sources · {taskCount} tasks
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h2 className="text-base font-semibold text-foreground">Upcoming Schedule Events</h2>
              <Link to="/schedule" className="text-xs font-medium text-primary hover:underline whitespace-nowrap shrink-0">
                Manage
              </Link>
            </div>
            {upcomingEvents.length === 0 ? (
              <div className="px-5 py-8 text-center">
                <CalendarClock className="mx-auto h-5 w-5 text-muted-foreground" />
                <p className="mt-2 text-xs text-muted-foreground">
                  No upcoming events scheduled yet.
                </p>
                <Button asChild variant="outline" size="sm" className="mt-3">
                  <Link to="/schedule">Add Schedule Event</Link>
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {upcomingEvents.map((ev) => (
                  <div key={ev.id} className="px-5 py-3">
                    <div className="text-sm font-medium text-foreground">{ev.title}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                      {ev.eventType} · {new Date(ev.startAt).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Bottom Notice */}
      <section className="flex flex-col gap-3 rounded-lg border border-border bg-card px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground leading-relaxed">
          Remaining 12 modules display architectural blueprints until you validate the proposed PostgreSQL schema and RLS policies.
        </p>
        <Button asChild variant="outline" size="sm">
          <Link to="/settings">
            <Settings className="h-3.5 w-3.5" />
            Settings &amp; Backup
          </Link>
        </Button>
      </section>
    </div>
  );
};
