import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Search, ArrowRight, Database, ShieldCheck, CalendarClock } from 'lucide-react';
import { APP_MODULES } from '../../lib/modules.ts';
import { SCHEMA_TABLES } from '../../lib/sqlMigrations.ts';
import { localDb } from '../../lib/db.ts';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog.tsx';
import { Input } from '../ui/input.tsx';

interface SearchResult {
  id: string;
  title: string;
  meta: string;
  path: string;
  kind: 'module' | 'source' | 'task' | 'table';
}

export const GlobalSearchDialog: React.FC<{ open: boolean; onOpenChange: (open: boolean) => void }> = ({
  open,
  onOpenChange,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const navigate = useNavigate();

  const sources = useLiveQuery(() => localDb.sourceRegistry.toArray(), [], []);
  const tasks = useLiveQuery(() => localDb.studyTasks.toArray(), [], []);

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    const out: SearchResult[] = [];

    for (const mod of APP_MODULES) {
      if (!q || mod.label.toLowerCase().includes(q) || mod.summary.toLowerCase().includes(q) || mod.group.toLowerCase().includes(q)) {
        out.push({
          id: `mod-${mod.id}`,
          title: mod.label,
          meta: `Module · ${mod.group}`,
          path: mod.path,
          kind: 'module',
        });
      }
    }

    for (const src of sources) {
      if (q && (src.originalTitle.toLowerCase().includes(q) || src.publisher.toLowerCase().includes(q) || src.competitionCode.toLowerCase().includes(q))) {
        out.push({
          id: `src-${src.id}`,
          title: src.originalTitle,
          meta: `Source · ${src.competitionCode} · ${src.verificationStatus.replace('_', ' ')}`,
          path: '/sources',
          kind: 'source',
        });
      }
    }

    for (const t of tasks) {
      if (q && (t.title.toLowerCase().includes(q) || (t.competitionCode ?? '').toLowerCase().includes(q) || t.chapterTopic.toLowerCase().includes(q))) {
        out.push({
          id: `task-${t.id}`,
          title: t.title,
          meta: `Task · ${t.status.replace('_', ' ')}${t.competitionCode ? ` · ${t.competitionCode}` : ''}`,
          path: '/schedule',
          kind: 'task',
        });
      }
    }

    for (const tbl of SCHEMA_TABLES) {
      if (q && (tbl.name.toLowerCase().includes(q) || tbl.group.toLowerCase().includes(q) || tbl.description.toLowerCase().includes(q))) {
        out.push({
          id: `tbl-${tbl.name}`,
          title: tbl.name,
          meta: `PostgreSQL table · ${tbl.group}`,
          path: '/settings?tab=database',
          kind: 'table',
        });
      }
    }

    return out.slice(0, 14);
  }, [query, sources, tasks]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const handleSelect = (item: SearchResult) => {
    onOpenChange(false);
    navigate(item.path);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (results.length ? (prev + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (results.length ? (prev - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault();
      handleSelect(results[activeIndex]);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-0 overflow-hidden" onKeyDown={handleKeyDown}>
        <DialogHeader className="sr-only">
          <DialogTitle>Global Search</DialogTitle>
          <DialogDescription>Search OlympiadOS modules, sources, tasks, and database tables.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search modules, sources, tasks, or SQL tables..."
            className="border-0 bg-transparent px-1 focus-visible:ring-0"
          />
        </div>
        <div className="max-h-96 overflow-y-auto py-2">
          {results.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">
              No matching records found for &ldquo;{query}&rdquo;.
            </p>
          ) : (
            results.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item)}
                onMouseEnter={() => setActiveIndex(idx)}
                className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors cursor-pointer ${
                  idx === activeIndex ? 'bg-secondary text-foreground' : 'text-foreground hover:bg-secondary/60'
                }`}
              >
                <div className="min-w-0 flex items-center gap-3">
                  {item.kind === 'source' && <ShieldCheck className="h-4 w-4 text-muted-foreground shrink-0" />}
                  {item.kind === 'task' && <CalendarClock className="h-4 w-4 text-muted-foreground shrink-0" />}
                  {item.kind === 'table' && <Database className="h-4 w-4 text-muted-foreground shrink-0" />}
                  {item.kind === 'module' && <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />}
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{item.title}</div>
                    <div className="truncate text-xs text-muted-foreground">{item.meta}</div>
                  </div>
                </div>
                <span className="text-xs text-muted-foreground whitespace-nowrap shrink-0">Open</span>
              </button>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
