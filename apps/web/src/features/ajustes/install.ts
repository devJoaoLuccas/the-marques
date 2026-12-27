import { useSyncExternalStore } from 'react';

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let pending: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const change = (next: InstallPromptEvent | null) => {
  pending = next;
  listeners.forEach((notify) => notify());
};

export const isIos = () =>
  /iPhone|iPad/.test(navigator.userAgent) ||
  // O iPad se apresenta como Mac, mas nenhum Mac tem tela de toque.
  (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);

export const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches;

/** O navegador oferece a instalação cedo, antes de a tela de Ajustes existir. */
export function listenForInstall(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    change(event as InstallPromptEvent);
  });
  window.addEventListener('appinstalled', () => change(null));
}

export const useInstallPrompt = () => {
  const event = useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => pending,
  );
  return (
    event &&
    (async () => {
      await event.prompt();
      await event.userChoice;
      change(null);
    })
  );
};
