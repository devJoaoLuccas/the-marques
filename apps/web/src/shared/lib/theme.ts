import { useSyncExternalStore } from 'react';

export type ThemeChoice = 'dark' | 'light' | 'system';

const KEY = 'marques:tema';
const listeners = new Set<() => void>();
const lightSystem = () => window.matchMedia('(prefers-color-scheme: light)');

const read = (): ThemeChoice => {
  const saved = localStorage.getItem(KEY);
  return saved === 'light' || saved === 'system' ? saved : 'dark';
};

/** O escuro é o padrão do Design System. */
export function applyTheme(choice: ThemeChoice = read()): void {
  const light = choice === 'light' || (choice === 'system' && lightSystem().matches);
  document.documentElement.dataset['theme'] = light ? 'light' : 'dark';
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', light ? '#f8fafc' : '#0b0e14');
}

export function chooseTheme(choice: ThemeChoice): void {
  localStorage.setItem(KEY, choice);
  applyTheme(choice);
  listeners.forEach((notify) => notify());
}

export function followSystemTheme(): void {
  applyTheme();
  lightSystem().addEventListener('change', () => applyTheme());
}

export const useThemeChoice = () =>
  useSyncExternalStore((notify) => {
    listeners.add(notify);
    return () => listeners.delete(notify);
  }, read);
