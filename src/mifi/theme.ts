import { useEffect, useState } from 'react';

export interface Colors {
  scheme: 'light' | 'dark';
  bg: string;
  card: string;
  input: string;
  border: string;
  text: string;
  sub: string;
  faint: string;
  accent: string;
  accentSoft: string;
  onAccent: string;
  success: string;
  successSoft: string;
  warn: string;
  warnSoft: string;
  danger: string;
  dangerSoft: string;
  chart: string;
}

export const light: Colors = {
  scheme: 'light',
  bg: '#F5F6F8',
  card: '#FFFFFF',
  input: '#F1F3F6',
  border: '#E6E8EC',
  text: '#0F172A',
  sub: '#64748B',
  faint: '#94A3B8',
  accent: '#4F46E5',
  accentSoft: '#EEF2FF',
  onAccent: '#FFFFFF',
  success: '#16A34A',
  successSoft: '#DCFCE7',
  warn: '#D97706',
  warnSoft: '#FEF3C7',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  chart: '#4F46E5',
};

export const dark: Colors = {
  scheme: 'dark',
  bg: '#0A0D14',
  card: '#141924',
  input: '#1B2230',
  border: '#222A38',
  text: '#F1F5F9',
  sub: '#94A3B8',
  faint: '#64748B',
  accent: '#818CF8',
  accentSoft: '#1E2140',
  onAccent: '#0A0D14',
  success: '#34D399',
  successSoft: '#0F2A22',
  warn: '#FBBF24',
  warnSoft: '#2E2410',
  danger: '#F87171',
  dangerSoft: '#321618',
  chart: '#7C87F7',
};

export type ThemePreference = 'system' | 'light' | 'dark';

const THEME_PREF_KEY = 'mifi.theme';
const themeListeners = new Set<() => void>();

export function getThemePreference(): ThemePreference {
  try {
    const v = localStorage.getItem(THEME_PREF_KEY);
    if (v === 'light' || v === 'dark' || v === 'system') return v;
  } catch {
    // ignore
  }
  return 'dark';
}

export function setThemePreference(pref: ThemePreference): void {
  try {
    localStorage.setItem(THEME_PREF_KEY, pref);
  } catch {
    // ignore
  }
  themeListeners.forEach((fn) => fn());
}

export function resolveScheme(pref: ThemePreference): 'light' | 'dark' {
  if (pref === 'light' || pref === 'dark') return pref;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function useThemePreference(): [ThemePreference, (p: ThemePreference) => void] {
  const [pref, setPref] = useState<ThemePreference>(getThemePreference);
  useEffect(() => {
    const update = () => setPref(getThemePreference());
    themeListeners.add(update);
    return () => {
      themeListeners.delete(update);
    };
  }, []);
  return [pref, setThemePreference];
}

export function useColors(): Colors {
  const [pref] = useThemePreference();
  const [scheme, setScheme] = useState<'light' | 'dark'>(() => resolveScheme(pref));

  useEffect(() => {
    setScheme(resolveScheme(pref));
    if (pref !== 'system' || typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setScheme(resolveScheme('system'));
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [pref]);

  return scheme === 'dark' ? dark : light;
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 14, lg: 20, pill: 999 } as const;

/** Colour for a 0–4 bar signal level. */
export function signalColor(c: Colors, level: number): string {
  if (level >= 3) return c.success;
  if (level === 2) return c.warn;
  return c.danger;
}
