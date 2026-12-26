import React, { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Copy, Check, Download, Upload, LogOut, Shield, Database } from 'lucide-react';
import { toast } from 'sonner';
import { exportLocalBackup, importLocalBackup, localDb } from '../lib/db.ts';
import { PROPOSED_MIGRATIONS, SCHEMA_TABLES } from '../lib/sqlMigrations.ts';
import { isSupabaseConfigured, supabaseConfigDiagnostics } from '../lib/supabase.ts';
import { usePreferences, type ThemeMode } from '../contexts/PreferencesContext.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { COMMON_TIMEZONES } from '../types/domain.ts';
import { Button } from '../components/ui/button.tsx';
import { Input, NativeSelect } from '../components/ui/input.tsx';
import { Label } from '../components/ui/label.tsx';
import { Switch } from '../components/ui/switch.tsx';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs.tsx';
import { PWAInstallButton } from '../components/pwa/PWAInstallButton.tsx';

export const SettingsAndBackupPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'general';

  const { theme, setTheme, timezone, setTimezone, allowOverlappingBlocks, setAllowOverlappingBlocks } =
    usePreferences();
  const { isConfigured, user, signIn, signUp, sendPasswordReset, signOut } = useAuth();
  const syncQueue = useLiveQuery(() => localDb.syncQueue.orderBy('createdAt').reverse().toArray(), [], []);

  // Auth form
  const [authMode, setAuthMode] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // SQL inspector
  const [selectedMigrationId, setSelectedMigrationId] = useState('0001');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedMigration = useMemo(
    () => PROPOSED_MIGRATIONS.find((m) => m.id === selectedMigrationId) ?? PROPOSED_MIGRATIONS[0],
    [selectedMigrationId],
  );

  const handleTabChange = (next: string) => {
    setSearchParams({ tab: next }, { replace: true });
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    try {
      if (authMode === 'signin') {
        const res = await signIn(email, password);
        if (res.error) toast.error(res.error);
        else toast.success('Signed in via Supabase Auth.');
      } else if (authMode === 'signup') {
        const res = await signUp(email, password, displayName);
        if (res.error) toast.error(res.error);
        else toast.success('Account created. Check your email if confirmation is enabled.');
      } else {
        const res = await sendPasswordReset(email);
        if (res.error) toast.error(res.error);
        else toast.success('Password reset email requested.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCopySql = async (id: string, sql: string) => {
    await navigator.clipboard.writeText(sql);
    setCopiedId(id);
    toast.success('SQL copied to clipboard.');
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handleDownloadSql = (filename: string, sql: string) => {
    const blob = new Blob([sql], { type: 'text/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportBackup = async () => {
    const bundle = await exportLocalBackup();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `olympiados-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Local IndexedDB backup exported.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const { counts } = await importLocalBackup(parsed);
      const total = Object.values(counts).reduce((a, b) => a + b, 0);
      toast.success(`Imported ${total} record(s) into local IndexedDB.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to import backup file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <section className="border-b border-border pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Settings and Backup</h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground leading-relaxed">
          Manage theme, timezone, Supabase authentication architecture, proposed PostgreSQL migrations &amp; RLS policies, offline sync queue, and local JSON backups.
        </p>
      </section>

      <Tabs value={initialTab} onValueChange={handleTabChange}>
        <TabsList className="w-full justify-start overflow-x-auto">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="auth">Account &amp; Auth</TabsTrigger>
          <TabsTrigger value="database">Database &amp; RLS</TabsTrigger>
          <TabsTrigger value="backup">Backup &amp; Sync</TabsTrigger>
        </TabsList>

        {/* General Preferences */}
        <TabsContent value="general" className="space-y-6">
          <div className="divide-y divide-border rounded-lg border border-border bg-card">
            <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-sm font-medium text-foreground">Appearance Theme</div>
                <p className="text-xs text-muted-foreground">Consistent dual-theme palette for desktop and mobile.</p>
              </div>
              <NativeSelect
                aria-label="Theme mode"
                value={theme}
                onChange={(e) => setTheme(e.target.value as ThemeMode)}
                className="w-full sm:w-44"
              >
                <option value="dark">Dark</option>
                <option value="light">Light</option>
                <option value="system">System default</option>
              </NativeSelect>
            </div>

            <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-sm font-medium text-foreground">Default Timezone</div>
                <p className="text-xs text-muted-foreground">Initial default is Asia/Kolkata. Applies across schedule views.</p>
              </div>
              <NativeSelect
                aria-label="Default timezone"
                value={timezone}
                onChange={(e) => {
                  setTimezone(e.target.value);
                  toast.success(`Timezone updated to ${e.target.value}.`);
                }}
                className="w-full sm:w-52 font-mono text-xs"
              >
                {COMMON_TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>{tz}</option>
                ))}
              </NativeSelect>
            </div>

            <div className="flex items-center justify-between gap-4 p-5">
              <div>
                <div className="text-sm font-medium text-foreground">Allow overlapping study blocks by default</div>
                <p className="text-xs text-muted-foreground">When disabled, conflicting timetable blocks and events are rejected.</p>
              </div>
              <Switch checked={allowOverlappingBlocks} onCheckedChange={setAllowOverlappingBlocks} />
            </div>

            <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-sm font-medium text-foreground">Progressive Web App Installation</div>
                <p className="text-xs text-muted-foreground">Install OlympiadOS on Android or Windows 10 for offline launch.</p>
              </div>
              <PWAInstallButton />
            </div>
          </div>
        </TabsContent>

        {/* Auth & Supabase Connection */}
        <TabsContent value="auth" className="space-y-6">
          <div className="rounded-lg border border-border bg-card p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Shield className="h-4 w-4 text-primary" />
              Supabase Client Configuration
            </div>
            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
              <div className="rounded-md border border-border bg-secondary/40 p-3">
                <div className="text-muted-foreground">VITE_SUPABASE_URL</div>
                <div className="mt-1 font-medium text-foreground">
                  {supabaseConfigDiagnostics.hasUrl ? 'Configured' : 'Not set'}
                </div>
              </div>
              <div className="rounded-md border border-border bg-secondary/40 p-3">
                <div className="text-muted-foreground">VITE_SUPABASE_ANON_KEY</div>
                <div className="mt-1 font-medium text-foreground">
                  {supabaseConfigDiagnostics.hasAnonKey ? 'Configured (public anon)' : 'Not set'}
                </div>
              </div>
              <div className="rounded-md border border-border bg-secondary/40 p-3">
                <div className="text-muted-foreground">Service-Role Key</div>
                <div className="mt-1 font-medium text-status-nominal">Excluded from frontend</div>
              </div>
            </div>
            {!isSupabaseConfigured && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                Provide <span className="font-mono text-foreground">VITE_SUPABASE_URL</span> and{' '}
                <span className="font-mono text-foreground">VITE_SUPABASE_ANON_KEY</span> in your environment after validating the SQL migrations below. Until connected, OlympiadOS operates purely against local IndexedDB with queued sync entries.
              </p>
            )}
          </div>

          <div className="rounded-lg border border-border bg-card p-5 max-w-lg">
            {user ? (
              <div className="space-y-4">
                <div>
                  <div className="text-sm font-semibold text-foreground">Signed In</div>
                  <p className="mt-1 text-xs text-muted-foreground font-mono">{user.email}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground font-mono">uid: {user.id}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => signOut()}>
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </Button>
              </div>
            ) : (
              <form onSubmit={handleAuthSubmit} className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-foreground">
                    {authMode === 'signin' ? 'Sign In' : authMode === 'signup' ? 'Create Account' : 'Reset Password'}
                  </h3>
                  <div className="flex items-center gap-2 text-xs">
                    {authMode !== 'signin' && (
                      <button type="button" onClick={() => setAuthMode('signin')} className="text-primary hover:underline cursor-pointer">
                        Sign in
                      </button>
                    )}
                    {authMode !== 'signup' && (
                      <button type="button" onClick={() => setAuthMode('signup')} className="text-primary hover:underline cursor-pointer">
                        Sign up
                      </button>
                    )}
                    {authMode !== 'reset' && (
                      <button type="button" onClick={() => setAuthMode('reset')} className="text-primary hover:underline cursor-pointer">
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                {authMode === 'signup' && (
                  <div className="space-y-1.5">
                    <Label htmlFor="auth-name">Display Name</Label>
                    <Input id="auth-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} disabled={!isConfigured} />
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="auth-email">Email</Label>
                  <Input id="auth-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} disabled={!isConfigured} />
                </div>
                {authMode !== 'reset' && (
                  <div className="space-y-1.5">
                    <Label htmlFor="auth-pw">Password</Label>
                    <Input id="auth-pw" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} disabled={!isConfigured} />
                  </div>
                )}
                <Button type="submit" size="sm" disabled={!isConfigured || authBusy}>
                  {authMode === 'signin' ? 'Sign In' : authMode === 'signup' ? 'Create Account' : 'Send Reset Link'}
                </Button>
                {!isConfigured && (
                  <p className="text-xs text-muted-foreground">
                    Authentication controls activate automatically once public Supabase environment variables are supplied.
                  </p>
                )}
              </form>
            )}
          </div>
        </TabsContent>

        {/* Database & RLS Migration Inspector */}
        <TabsContent value="database" className="space-y-6">
          <div className="rounded-lg border border-border bg-card p-5 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 text-primary" />
                <div>
                  <h2 className="text-sm font-semibold text-foreground">Proposed SQL Migrations (Not Yet Executed)</h2>
                  <p className="text-xs text-muted-foreground">
                    Review and validate these files before applying them to Supabase PostgreSQL.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleCopySql(selectedMigration.id, selectedMigration.sql)}
                >
                  {copiedId === selectedMigration.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  Copy SQL
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDownloadSql(selectedMigration.filename, selectedMigration.sql)}
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1 rounded-lg bg-secondary p-1">
              {PROPOSED_MIGRATIONS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMigrationId(m.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selectedMigrationId === m.id
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {m.id}. {m.title}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <div className="text-xs text-muted-foreground">
                <span className="font-mono text-foreground">supabase/migrations/{selectedMigration.filename}</span> — {selectedMigration.summary}
              </div>
              <pre className="max-h-[420px] overflow-auto rounded-md border border-border bg-secondary/40 p-4 font-mono text-xs leading-relaxed text-foreground">
                {selectedMigration.sql}
              </pre>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <div className="border-b border-border px-5 py-3.5">
              <h3 className="text-sm font-semibold text-foreground">
                Normalized Entity Map ({SCHEMA_TABLES.length} Tables)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-secondary/50 font-medium text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5">Table</th>
                    <th className="px-4 py-2.5">Domain Group</th>
                    <th className="px-4 py-2.5">RLS Ownership</th>
                    <th className="px-4 py-2.5">Purpose</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {SCHEMA_TABLES.map((t) => (
                    <tr key={t.name}>
                      <td className="px-4 py-2.5 font-mono font-medium text-foreground whitespace-nowrap">{t.name}</td>
                      <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">{t.group}</td>
                      <td className="px-4 py-2.5 text-foreground whitespace-nowrap">{t.ownership}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{t.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        {/* Backup & Sync Queue */}
        <TabsContent value="backup" className="space-y-6">
          <div className="rounded-lg border border-border bg-card p-5 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Local IndexedDB Backup</h2>
              <p className="text-xs text-muted-foreground">
                Export or restore all local sources, verification logs, timetable blocks, calendar events, tasks, sessions, revisions, and goals.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" onClick={handleExportBackup}>
                <Download className="h-3.5 w-3.5" />
                Export JSON Backup
              </Button>
              <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                <Upload className="h-3.5 w-3.5" />
                Import JSON Backup
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={handleImportFile}
              />
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Pending Synchronization Queue</h3>
                <p className="text-xs text-muted-foreground">
                  Every local mutation records its baseVersion to detect conflicts instead of overwriting newer server rows.
                </p>
              </div>
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                {syncQueue.length} queued
              </span>
            </div>
            {syncQueue.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-muted-foreground">
                Sync queue is empty. Create a source or schedule entry to inspect queued mutations.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-secondary/50 font-medium text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5">Table</th>
                      <th className="px-4 py-2.5">Operation</th>
                      <th className="px-4 py-2.5">Record ID</th>
                      <th className="px-4 py-2.5 text-right">Base Ver.</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Queued At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {syncQueue.map((q) => (
                      <tr key={q.id}>
                        <td className="px-4 py-2.5 font-mono text-foreground">{q.table}</td>
                        <td className="px-4 py-2.5 capitalize text-foreground">{q.operation}</td>
                        <td className="px-4 py-2.5 font-mono text-muted-foreground">{q.recordId.slice(0, 8)}…</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-foreground">{q.baseVersion}</td>
                        <td className="px-4 py-2.5 capitalize text-status-warning">{q.status}</td>
                        <td className="px-4 py-2.5 font-mono tabular-nums text-muted-foreground whitespace-nowrap">
                          {q.createdAt.replace('T', ' ').slice(0, 19)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};
