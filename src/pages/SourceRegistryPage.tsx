import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { toast } from 'sonner';
import {
  CheckCircle2,
  AlertCircle,
  XCircle,
  Plus,
  Search,
  ExternalLink,
  History,
  Download,
  Trash2,
  ShieldCheck,
} from 'lucide-react';
import { localDb } from '../lib/db.ts';
import { enqueueSyncMutation } from '../lib/sync.ts';
import { getSafeHref, sourceRegistryInputSchema } from '../lib/validation.ts';
import { createUuid } from '../lib/utils.ts';
import {
  SUPPORTED_COMPETITIONS,
  type CopyrightClassification,
  type SourceRegistryRecord,
  type SourceType,
  type VerificationStatus,
} from '../types/domain.ts';
import { Button } from '../components/ui/button.tsx';
import { Input, NativeSelect, Textarea } from '../components/ui/input.tsx';
import { Label } from '../components/ui/label.tsx';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog.tsx';

const STATUS_LABELS: Record<VerificationStatus, string> = {
  official: 'Official',
  needs_verification: 'Needs verification',
  rejected: 'Rejected',
};

const COPYRIGHT_LABELS: Record<CopyrightClassification, string> = {
  public_domain: 'Public domain',
  open_license: 'Open license',
  official_free_access: 'Official free access',
  fair_use_reference: 'Fair-use reference',
  restricted_do_not_copy: 'Restricted (link only)',
  unknown: 'Unknown / unverified',
};

const SOURCE_TYPE_LABELS: Record<SourceType, string> = {
  syllabus: 'Syllabus',
  regulations: 'Regulations',
  question_paper: 'Question paper',
  answer_key: 'Answer key',
  guidelines: 'Guidelines',
  research_standard: 'Research standard',
  other: 'Other',
};

export const SourceRegistryPage: React.FC = () => {
  const sources = useLiveQuery(
    () => localDb.sourceRegistry.orderBy('updatedAt').reverse().toArray(),
    [],
    [],
  );
  const allHistory = useLiveQuery(
    () => localDb.sourceVerificationHistory.orderBy('verifiedAt').reverse().toArray(),
    [],
    [],
  );

  const [statusFilter, setStatusFilter] = useState<'all' | VerificationStatus>('all');
  const [compFilter, setCompFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [historySource, setHistorySource] = useState<SourceRegistryRecord | null>(null);
  const [statusDialogSource, setStatusDialogSource] = useState<SourceRegistryRecord | null>(null);
  const [pendingStatus, setPendingStatus] = useState<VerificationStatus>('official');
  const [statusRationale, setStatusRationale] = useState('');

  // Form state
  const [originalTitle, setOriginalTitle] = useState('');
  const [publisher, setPublisher] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [competitionCode, setCompetitionCode] = useState('IOI');
  const [year, setYear] = useState('');
  const [publicationDate, setPublicationDate] = useState('');
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>('needs_verification');
  const [copyrightClassification, setCopyrightClassification] = useState<CopyrightClassification>('unknown');
  const [sourceType, setSourceType] = useState<SourceType>('syllabus');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sources.filter((s) => {
      if (statusFilter !== 'all' && s.verificationStatus !== statusFilter) return false;
      if (compFilter !== 'all' && s.competitionCode !== compFilter) return false;
      if (
        q &&
        !s.originalTitle.toLowerCase().includes(q) &&
        !s.publisher.toLowerCase().includes(q) &&
        !s.sourceUrl.toLowerCase().includes(q) &&
        !s.competitionCode.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [sources, statusFilter, compFilter, search]);

  const counts = useMemo(
    () => ({
      all: sources.length,
      official: sources.filter((s) => s.verificationStatus === 'official').length,
      needs_verification: sources.filter((s) => s.verificationStatus === 'needs_verification').length,
      rejected: sources.filter((s) => s.verificationStatus === 'rejected').length,
    }),
    [sources],
  );

  const resetForm = () => {
    setOriginalTitle('');
    setPublisher('');
    setSourceUrl('');
    setCompetitionCode('IOI');
    setYear('');
    setPublicationDate('');
    setVerificationStatus('needs_verification');
    setCopyrightClassification('unknown');
    setSourceType('syllabus');
    setNotes('');
    setFormError(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedYear = year.trim() ? Number.parseInt(year.trim(), 10) : null;
    const validation = sourceRegistryInputSchema.safeParse({
      originalTitle,
      publisher,
      sourceUrl,
      competitionCode,
      year: parsedYear !== null && Number.isNaN(parsedYear) ? -1 : parsedYear,
      publicationDate: publicationDate.trim() || null,
      verificationStatus,
      copyrightClassification,
      sourceType,
      notes,
    });

    if (!validation.success) {
      setFormError(validation.error.issues[0]?.message ?? 'Please check the required fields.');
      return;
    }

    const duplicate = sources.find(
      (s) =>
        s.sourceUrl.toLowerCase() === validation.data.sourceUrl.toLowerCase() &&
        s.competitionCode.toLowerCase() === validation.data.competitionCode.toLowerCase(),
    );
    if (duplicate) {
      setFormError('A source with this URL and competition code is already registered.');
      return;
    }

    const now = new Date().toISOString();
    const record: SourceRegistryRecord = {
      id: createUuid(),
      originalTitle: validation.data.originalTitle,
      publisher: validation.data.publisher,
      sourceUrl: validation.data.sourceUrl,
      competitionCode: validation.data.competitionCode,
      year: validation.data.year,
      publicationDate: validation.data.publicationDate,
      lastVerifiedAt: validation.data.verificationStatus === 'official' ? now : null,
      verificationStatus: validation.data.verificationStatus,
      copyrightClassification: validation.data.copyrightClassification,
      sourceType: validation.data.sourceType,
      notes: validation.data.notes,
      createdAt: now,
      updatedAt: now,
      version: 1,
    };

    const historyEntry = {
      id: createUuid(),
      sourceId: record.id,
      previousStatus: null,
      newStatus: record.verificationStatus,
      rationale: 'Initial registration in Source Registry.',
      verifiedAt: now,
    };

    await localDb.transaction('rw', [localDb.sourceRegistry, localDb.sourceVerificationHistory, localDb.syncQueue], async () => {
      await localDb.sourceRegistry.put(record);
      await localDb.sourceVerificationHistory.put(historyEntry);
      await enqueueSyncMutation({
        table: 'source_registry',
        recordId: record.id,
        operation: 'insert',
        baseVersion: 0,
        payload: record as unknown as Record<string, unknown>,
      });
      await enqueueSyncMutation({
        table: 'source_verification_history',
        recordId: historyEntry.id,
        operation: 'insert',
        baseVersion: 0,
        payload: historyEntry as unknown as Record<string, unknown>,
      });
    });

    toast.success('Source registered in local IndexedDB and queued for sync.');
    resetForm();
    setCreateOpen(false);
  };

  const handleStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusDialogSource) return;

    const now = new Date().toISOString();
    const updated: SourceRegistryRecord = {
      ...statusDialogSource,
      verificationStatus: pendingStatus,
      lastVerifiedAt: now,
      updatedAt: now,
      version: statusDialogSource.version + 1,
    };
    const historyEntry = {
      id: createUuid(),
      sourceId: updated.id,
      previousStatus: statusDialogSource.verificationStatus,
      newStatus: pendingStatus,
      rationale: statusRationale.trim() || 'Status updated during source review.',
      verifiedAt: now,
    };

    await localDb.transaction('rw', [localDb.sourceRegistry, localDb.sourceVerificationHistory, localDb.syncQueue], async () => {
      await localDb.sourceRegistry.put(updated);
      await localDb.sourceVerificationHistory.put(historyEntry);
      await enqueueSyncMutation({
        table: 'source_registry',
        recordId: updated.id,
        operation: 'update',
        baseVersion: statusDialogSource.version,
        payload: updated as unknown as Record<string, unknown>,
      });
      await enqueueSyncMutation({
        table: 'source_verification_history',
        recordId: historyEntry.id,
        operation: 'insert',
        baseVersion: 0,
        payload: historyEntry as unknown as Record<string, unknown>,
      });
    });

    toast.success(`Verification status set to ${STATUS_LABELS[pendingStatus]}.`);
    setStatusDialogSource(null);
    setStatusRationale('');
  };

  const handleDelete = async (record: SourceRegistryRecord) => {
    await localDb.transaction('rw', [localDb.sourceRegistry, localDb.syncQueue], async () => {
      await localDb.sourceRegistry.delete(record.id);
      await enqueueSyncMutation({
        table: 'source_registry',
        recordId: record.id,
        operation: 'delete',
        baseVersion: record.version,
        payload: { id: record.id },
      });
    });
    toast.success('Source removed locally and delete queued for sync.');
  };

  const handleExport = () => {
    const payload = JSON.stringify({ exportedAt: new Date().toISOString(), sources, history: allHistory }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `olympiados-source-registry-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Source Registry exported.');
  };

  const selectedHistory = historySource
    ? allHistory.filter((h) => h.sourceId === historySource.id)
    : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col gap-4 border-b border-border pb-5 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Source Registry</h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Primary-source governance for IOI, IPhO, IMO, IOAI, and ISEF. Every imported syllabus, regulation, or past paper must attribute a verified <span className="font-mono text-xs text-foreground">https://</span> official URL.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={handleExport} disabled={sources.length === 0}>
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </Button>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Register Source
          </Button>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-secondary p-1">
          {([
            ['all', `All (${counts.all})`],
            ['official', `Official (${counts.official})`],
            ['needs_verification', `Needs verification (${counts.needs_verification})`],
            ['rejected', `Rejected (${counts.rejected})`],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                statusFilter === key
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <NativeSelect
            aria-label="Filter by competition"
            value={compFilter}
            onChange={(e) => setCompFilter(e.target.value)}
            className="h-9 w-full sm:w-40 text-xs"
          >
            <option value="all">All competitions</option>
            {SUPPORTED_COMPETITIONS.map((c) => (
              <option key={c.code} value={c.code}>{c.code}</option>
            ))}
          </NativeSelect>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, publisher, URL..."
              className="h-9 pl-8 text-xs"
            />
          </div>
        </div>
      </section>

      {/* Records List / Table */}
      <section className="overflow-hidden rounded-lg border border-border bg-card">
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <ShieldCheck className="mx-auto h-7 w-7 text-muted-foreground" />
            <h2 className="mt-3 text-base font-semibold text-foreground">
              {sources.length === 0 ? 'No official sources registered yet' : 'No sources match the active filters'}
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground">
              {sources.length === 0
                ? 'Per the Source Policy, OlympiadOS does not pre-seed invented URLs or unofficial question banks. Add an official primary source URL to begin verification.'
                : 'Adjust your status filter, competition filter, or search query.'}
            </p>
            {sources.length === 0 && (
              <Button size="sm" className="mt-4" onClick={() => setCreateOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Register First Source
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-secondary/50 text-xs font-medium text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Source &amp; Publisher</th>
                  <th className="px-4 py-3">Competition</th>
                  <th className="px-4 py-3">Verification</th>
                  <th className="px-4 py-3">Copyright / Type</th>
                  <th className="px-4 py-3 text-right">Year</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((src) => {
                  const safeUrl = getSafeHref(src.sourceUrl);
                  return (
                    <tr key={src.id} className="hover:bg-secondary/30 transition-colors">
                      <td className="px-4 py-3.5 align-top max-w-sm">
                        <div className="font-medium text-foreground">{src.originalTitle}</div>
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          {src.publisher}
                          {src.publicationDate && (
                            <>
                              {' · '}Published {src.publicationDate}
                            </>
                          )}
                        </div>
                        {safeUrl ? (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-primary hover:underline break-all"
                          >
                            {src.sourceUrl}
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ) : (
                          <span className="mt-1 block text-xs text-status-danger">Invalid URL</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top text-xs font-medium text-foreground whitespace-nowrap">
                        {src.competitionCode}
                      </td>
                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-xs font-medium">
                          {src.verificationStatus === 'official' && (
                            <CheckCircle2 className="h-3.5 w-3.5 text-status-nominal shrink-0" />
                          )}
                          {src.verificationStatus === 'needs_verification' && (
                            <AlertCircle className="h-3.5 w-3.5 text-status-warning shrink-0" />
                          )}
                          {src.verificationStatus === 'rejected' && (
                            <XCircle className="h-3.5 w-3.5 text-status-danger shrink-0" />
                          )}
                          <span
                            className={
                              src.verificationStatus === 'official'
                                ? 'text-status-nominal'
                                : src.verificationStatus === 'needs_verification'
                                  ? 'text-status-warning'
                                  : 'text-status-danger'
                            }
                          >
                            {STATUS_LABELS[src.verificationStatus]}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                          {src.lastVerifiedAt
                            ? `Verified ${src.lastVerifiedAt.slice(0, 10)}`
                            : 'Not yet verified'}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top text-xs text-muted-foreground">
                        <div>{COPYRIGHT_LABELS[src.copyrightClassification]}</div>
                        <div className="mt-0.5">{SOURCE_TYPE_LABELS[src.sourceType]}</div>
                      </td>
                      <td className="px-4 py-3.5 align-top text-right font-mono text-xs tabular-nums text-foreground">
                        {src.year ?? '—'}
                      </td>
                      <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setStatusDialogSource(src);
                              setPendingStatus(src.verificationStatus);
                              setStatusRationale('');
                            }}
                          >
                            Review
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-9 w-9"
                            aria-label="View verification history"
                            onClick={() => setHistorySource(src)}
                          >
                            <History className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-9 w-9 text-muted-foreground hover:text-status-danger"
                            aria-label="Delete source"
                            onClick={() => handleDelete(src)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Register Source Dialog */}
      <Dialog open={createOpen} onOpenChange={(o) => { setCreateOpen(o); if (!o) setFormError(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Register Primary Source</DialogTitle>
            <DialogDescription>
              Only official organizing bodies or national selection authorities should be marked Official.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            {formError && (
              <div role="alert" className="rounded-md border border-status-danger/40 bg-status-danger/10 px-3 py-2 text-xs text-status-danger">
                {formError}
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="src-title">Original Title *</Label>
              <Input
                id="src-title"
                required
                value={originalTitle}
                onChange={(e) => setOriginalTitle(e.target.value)}
                placeholder="e.g. Official Syllabus or Regulations Document"
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="src-publisher">Publisher / Authority *</Label>
                <Input
                  id="src-publisher"
                  required
                  value={publisher}
                  onChange={(e) => setPublisher(e.target.value)}
                  placeholder="Organizing committee"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="src-comp">Competition *</Label>
                <NativeSelect
                  id="src-comp"
                  value={competitionCode}
                  onChange={(e) => setCompetitionCode(e.target.value)}
                >
                  {SUPPORTED_COMPETITIONS.map((c) => (
                    <option key={c.code} value={c.code}>{c.code} — {c.name}</option>
                  ))}
                </NativeSelect>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="src-url">Original HTTPS Source URL *</Label>
              <Input
                id="src-url"
                type="url"
                required
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://..."
                className="font-mono text-xs"
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="src-year">Year</Label>
                <Input
                  id="src-year"
                  type="number"
                  min={1900}
                  max={2100}
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  placeholder="2026"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="src-pubdate">Publication Date</Label>
                <Input
                  id="src-pubdate"
                  type="date"
                  value={publicationDate}
                  onChange={(e) => setPublicationDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="src-type">Source Type</Label>
                <NativeSelect
                  id="src-type"
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value as SourceType)}
                >
                  {Object.entries(SOURCE_TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </NativeSelect>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="src-status">Initial Status</Label>
                <NativeSelect
                  id="src-status"
                  value={verificationStatus}
                  onChange={(e) => setVerificationStatus(e.target.value as VerificationStatus)}
                >
                  <option value="needs_verification">Needs verification</option>
                  <option value="official">Official (verified)</option>
                  <option value="rejected">Rejected</option>
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="src-copy">Copyright Classification</Label>
                <NativeSelect
                  id="src-copy"
                  value={copyrightClassification}
                  onChange={(e) => setCopyrightClassification(e.target.value as CopyrightClassification)}
                >
                  {Object.entries(COPYRIGHT_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </NativeSelect>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="src-notes">Verification Notes</Label>
              <Textarea
                id="src-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Notes on licensing, scope, or provenance..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Source</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Review Status Dialog */}
      <Dialog open={Boolean(statusDialogSource)} onOpenChange={(o) => !o && setStatusDialogSource(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Update Verification Status</DialogTitle>
            <DialogDescription>{statusDialogSource?.originalTitle}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleStatusUpdate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="review-status">New Status</Label>
              <NativeSelect
                id="review-status"
                value={pendingStatus}
                onChange={(e) => setPendingStatus(e.target.value as VerificationStatus)}
              >
                <option value="official">Official (verified primary source)</option>
                <option value="needs_verification">Needs verification</option>
                <option value="rejected">Rejected (unofficial / invalid)</option>
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="review-rationale">Audit Rationale</Label>
              <Textarea
                id="review-rationale"
                value={statusRationale}
                onChange={(e) => setStatusRationale(e.target.value)}
                placeholder="Document how this source was verified or why it was rejected..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setStatusDialogSource(null)}>
                Cancel
              </Button>
              <Button type="submit">Record Decision</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Audit History Dialog */}
      <Dialog open={Boolean(historySource)} onOpenChange={(o) => !o && setHistorySource(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Verification History</DialogTitle>
            <DialogDescription>{historySource?.originalTitle}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {selectedHistory.length === 0 ? (
              <p className="text-xs text-muted-foreground">No history entries recorded.</p>
            ) : (
              selectedHistory.map((h) => (
                <div key={h.id} className="border-b border-border pb-3 last:border-0">
                  <div className="flex items-center justify-between text-xs font-medium text-foreground">
                    <span>
                      {h.previousStatus ? `${STATUS_LABELS[h.previousStatus]} → ` : ''}
                      {STATUS_LABELS[h.newStatus]}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                      {h.verifiedAt.replace('T', ' ').slice(0, 16)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{h.rationale}</p>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
