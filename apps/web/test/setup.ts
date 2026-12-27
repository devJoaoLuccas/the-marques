import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

// O jsdom não tem matchMedia. Movimento reduzido dispensa a espera do portão nos testes.
vi.stubGlobal('matchMedia', (query: string) => ({
  matches: query.includes('reduced-motion'),
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
}));
