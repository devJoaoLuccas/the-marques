import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { vi } from 'vitest';
import { GateProvider } from '../src/features/contas/gate';
import { createQueryClient } from '../src/shared/api/query-client';
import { ToastProvider } from '../src/shared/ui/toasts';

export type Reply = { status?: number; body?: unknown } | 'offline';
export type Replies = Record<string, Reply | (() => Reply | Promise<Reply>)>;

/** Responde no lugar da API. A chave é "MÉTODO /caminho", sem o prefixo /api/v1. */
export function stubApi(replies: Replies) {
  const calls: { route: string; body: unknown }[] = [];
  vi.stubGlobal('fetch', async (request: Request) => {
    const route = `${request.method} ${new URL(request.url).pathname.replace('/api/v1', '')}`;
    const text = await request.text();
    calls.push({ route, body: text ? (JSON.parse(text) as unknown) : undefined });
    const found = replies[route];
    const reply = typeof found === 'function' ? await found() : found;
    if (reply === 'offline') throw new TypeError('Failed to fetch');
    const { status = 200, body } = reply ?? { status: 404, body: { code: 'not_found' } };
    return new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  });
  return calls;
}

export function renderApp(routes: RouteObject[], path: string, extra?: ReactNode) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={createQueryClient()}>
      <ToastProvider>
        <GateProvider>
          <RouterProvider router={router} />
          {extra}
        </GateProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );
  return { router, user: userEvent.setup() };
}
