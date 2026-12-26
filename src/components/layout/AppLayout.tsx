import React, { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Menu, Moon, Search, Sun, X } from 'lucide-react';
import { APP_MODULES, MODULE_GROUPS } from '../../lib/modules.ts';
import { cn } from '../../lib/utils.ts';
import { usePreferences } from '../../contexts/PreferencesContext.tsx';
import { Button } from '../ui/button.tsx';
import { PWAInstallButton } from '../pwa/PWAInstallButton.tsx';
import { OfflineIndicator } from '../pwa/OfflineIndicator.tsx';
import { GlobalSearchDialog } from './GlobalSearchDialog.tsx';

export const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { resolvedTheme, toggleTheme, timezone } = usePreferences();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const location = useLocation();

  const currentModule =
    APP_MODULES.find((m) => m.path === location.pathname) ?? APP_MODULES[0];

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center justify-between border-b border-sidebar-border px-5 shrink-0">
        <NavLink
          to="/"
          className="font-display text-base font-bold tracking-tight text-foreground whitespace-nowrap shrink-0"
        >
          OlympiadOS
        </NavLink>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="rounded-md p-2 text-muted-foreground hover:bg-sidebar-accent lg:hidden cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav aria-label="Primary modules" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {MODULE_GROUPS.map((group) => {
          const items = APP_MODULES.filter((m) => m.group === group);
          return (
            <div key={group} className="space-y-1">
              <div className="px-2.5 pb-1 text-xs font-medium text-muted-foreground">
                {group}
              </div>
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.id}
                    to={item.path}
                    end={item.path === '/'}
                    className={({ isActive }) =>
                      cn(
                        'flex min-h-[38px] items-center justify-between gap-2 rounded-md px-2.5 py-2 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        isActive
                          ? 'bg-sidebar-accent font-medium text-foreground'
                          : 'text-sidebar-foreground hover:bg-sidebar-accent/70 hover:text-foreground',
                      )
                    }
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0 opacity-80" />
                      <span className="truncate whitespace-nowrap">{item.shortLabel}</span>
                    </span>
                    {item.status === 'blueprint' && (
                      <span className="text-[11px] text-muted-foreground shrink-0">Spec</span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="border-t border-sidebar-border px-4 py-3 text-xs text-muted-foreground shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate">Timezone</span>
          <span className="font-mono text-[11px] text-foreground truncate">{timezone}</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-[256px] lg:flex-col border-r border-sidebar-border bg-sidebar">
        {navContent}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-[280px] max-w-[85vw] flex-col border-r border-sidebar-border bg-sidebar">
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[256px]">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-border bg-card/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-10 w-10 items-center justify-center rounded-md text-foreground hover:bg-secondary lg:hidden cursor-pointer shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden sm:inline text-muted-foreground whitespace-nowrap shrink-0">
                {currentModule.group}
              </span>
              <span className="hidden sm:inline text-muted-foreground" aria-hidden="true">/</span>
              <span className="truncate font-semibold text-foreground whitespace-nowrap">
                {currentModule.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSearchOpen(true)}
              aria-label="Search OlympiadOS"
              className="gap-2 text-muted-foreground"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden md:inline rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                Ctrl K
              </kbd>
            </Button>

            <PWAInstallButton compact />

            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="h-9 w-9"
            >
              {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      <GlobalSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      <OfflineIndicator />
    </div>
  );
};
