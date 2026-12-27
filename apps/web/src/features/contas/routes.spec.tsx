import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderApp, stubApi, type Reply } from '../../../test/render-app';
import { RequireSession } from './routes';

const me = {
  id: '1',
  name: 'Ana',
  email: 'ana@x.com',
  timezone: 'UTC',
  avatar: null,
  modules: ['tarefas'],
  dayPeriods: { morningEnd: '12:00', afternoonEnd: '18:00' },
  emailDigest: true,
  signInMethods: [],
};
const open = (reply: () => Reply) => {
  stubApi({ 'GET /me': reply });
  return renderApp(
    [{ element: <RequireSession />, children: [{ path: '*', element: <h1>Dentro</h1> }] }],
    '/',
  );
};
const patience = { timeout: 6_000 };

describe('abrir o app', () => {
  it('sem conexão, explica e abre quando a internet volta', { timeout: 10_000 }, async () => {
    let online = false;
    const { user } = open(() => (online ? { body: me } : 'offline'));
    await screen.findByRole('heading', { name: 'Sem conexão' }, patience);
    online = true;
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    await screen.findByRole('heading', { name: 'Dentro' });
  });

  it('com falha no servidor, mostra a mensagem da API', { timeout: 10_000 }, async () => {
    open(() => ({ status: 500, body: { code: 'internal_error', message: 'Falha de teste.' } }));
    await screen.findByRole('heading', { name: 'Algo falhou' }, patience);
    screen.getByText('Falha de teste.');
  });

  it('enquanto a resposta não chega, mostra a abertura', async () => {
    vi.stubGlobal('fetch', () => new Promise(() => undefined));
    renderApp([{ element: <RequireSession />, children: [{ path: '*', element: null }] }], '/');
    expect((await screen.findByRole('status')).textContent).toContain('Abrindo sua rotina');
  });
});
