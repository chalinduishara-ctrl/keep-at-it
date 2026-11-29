import type { ThemeMode } from '../types/edux';

export function toggleThemeMode(current: ThemeMode): ThemeMode {
  return current === 'dark' ? 'light' : 'dark';
}

export function normalizeThemeMode(value: unknown): ThemeMode {
  return value === 'dark' ? 'dark' : 'light';
}

export function applyThemeClass(mode: ThemeMode, rootElement?: HTMLElement | null): void {
  const target = rootElement ?? (typeof document !== 'undefined' ? document.documentElement : null);
  if (!target) return;
  target.classList.toggle('dark', mode === 'dark');
}
