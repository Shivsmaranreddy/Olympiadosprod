import React from 'react';
import { Link } from 'react-router-dom';
import { Database, Shield, Layers, ArrowRight } from 'lucide-react';
import type { AppModuleMeta } from '../lib/modules.ts';
import { Button } from '../components/ui/button.tsx';

export const ModuleBlueprintPage: React.FC<{ module: AppModuleMeta }> = ({ module }) => {
  const Icon = module.icon;

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 border-b border-border pb-5 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Icon className="h-4 w-4" />
            <span>{module.group} · Blueprint (Awaiting Foundation Validation)</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{module.label}</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">{module.summary}</p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/settings?tab=database">
            Inspect Proposed SQL
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-lg border border-border bg-card p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Database className="h-4 w-4 text-primary" />
            Schema Tables
          </div>
          <ul className="space-y-1.5 font-mono text-xs text-muted-foreground">
            {module.tables.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-lg border border-border bg-card p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Layers className="h-4 w-4 text-primary" />
            Module Dependencies
          </div>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            {module.dependencies.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-lg border border-border bg-card p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Shield className="h-4 w-4 text-primary" />
            Security &amp; Policy
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">{module.securityNote}</p>
        </div>
      </section>

      <section className="rounded-lg border border-border bg-card p-5 space-y-3">
        <h2 className="text-sm font-semibold text-foreground">Planned Functional Capabilities</h2>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs text-muted-foreground">
          {module.plannedCapabilities.map((cap) => (
            <li key={cap} className="rounded-md border border-border bg-secondary/30 px-3 py-2 text-foreground">
              {cap}
            </li>
          ))}
        </ul>
        <p className="pt-2 text-xs text-muted-foreground">
          Per the development protocol, no mock data or stubbed workflows are shown here. Validate the proposed PostgreSQL schema and RLS policies in{' '}
          <Link to="/settings?tab=database" className="text-primary hover:underline">
            Settings → Database &amp; RLS
          </Link>{' '}
          to proceed to implementing this module.
        </p>
      </section>
    </div>
  );
};
