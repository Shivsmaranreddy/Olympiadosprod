import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';

interface PreferencesContextValue {
  theme: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  timezone: string;
  setTimezone: (tz: string) => void;
  allowOverlappingBlocks: boolean;
  setAllowOverlappingBlocks: (allow: boolean) => void;
}

const STORAGE_KEY = 'olympiados.preferences.v1';

interface PersistedPreferences {
  theme: ThemeMode;
  timezone: string;
  allowOverlappingBlocks: boolean;
}

const DEFAULT_PREFS: PersistedPreferences = {
  theme: 'dark',
  timezone: 'Asia/Kolkata',
  allowOverlappingBlocks: false,
};

function readStoredPrefs(): PersistedPreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<PersistedPreferences>;
    return {
      theme: parsed.theme === 'light' || parsed.theme === 'dark' || parsed.theme === 'system' ? parsed.theme : 'dark',
      timezone: typeof parsed.timezone === 'string' && parsed.timezone.length > 0 ? parsed.timezone : 'Asia/Kolkata',
      allowOverlappingBlocks: Boolean(parsed.allowOverlappingBlocks),
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

const PreferencesContext = createContext<PreferencesContextValue | undefined>(undefined);

export const PreferencesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [prefs, setPrefs] = useState<PersistedPreferences>(() => readStoredPrefs());
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)').matches : true,
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const resolvedTheme: 'light' | 'dark' =
    prefs.theme === 'system' ? (systemDark ? 'dark' : 'light') : prefs.theme;

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', resolvedTheme === 'dark' ? '#0b1120' : '#f8fafc');
    }
  }, [resolvedTheme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota errors
    }
  }, [prefs]);

  const value = useMemo<PreferencesContextValue>(
    () => ({
      theme: prefs.theme,
      resolvedTheme,
      setTheme: (theme) => setPrefs((prev) => ({ ...prev, theme })),
      toggleTheme: () =>
        setPrefs((prev) => ({
          ...prev,
          theme: (prev.theme === 'system' ? (systemDark ? 'light' : 'dark') : prev.theme === 'dark' ? 'light' : 'dark'),
        })),
      timezone: prefs.timezone,
      setTimezone: (timezone) => setPrefs((prev) => ({ ...prev, timezone })),
      allowOverlappingBlocks: prefs.allowOverlappingBlocks,
      setAllowOverlappingBlocks: (allowOverlappingBlocks) =>
        setPrefs((prev) => ({ ...prev, allowOverlappingBlocks })),
    }),
    [prefs, resolvedTheme, systemDark],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
};

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used within PreferencesProvider.');
  }
  return ctx;
}
