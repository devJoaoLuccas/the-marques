import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp, stubApi, type Replies } from '../../../test/render-app';
import { RequireSession } from '../contas/routes';
import { FirstAvatar } from './first-avatar';

const me = {
  id: '1',
  name: 'Ana',
  email: 'ana@x.com',
  timezone: 'UTC',
  avatar: null as string | null,
  askAvatar: true,
  modules: ['tarefas', 'habitos', 'financeiro', 'agenda', 'segundo-cerebro'],
  askModules: false,
  dayPeriods: { morningEnd: '12:00', afternoonEnd: '18:00' },
  emailDigest: true,
  signInMethods: [],
};
const routes = [
  {
    element: <RequireSession />,
    children: [
      { element: <FirstAvatar />, children: [{ path: '*', element: <h1>Financeiro</h1> }] },
    ],
  },
];
const open = (replies: Replies) => {
  const calls = stubApi(replies);
  return { calls, ...renderApp(routes, '/financeiro') };
};
const saved = (calls: { route: string; body: unknown }[]) =>
  calls.filter((c) => c.route === 'PATCH /me').map((c) => c.body);

describe('escolha do ícone no primeiro acesso', () => {
  it('guarda o ícone e abre a tela que a pessoa queria', async () => {
    const { user, calls } = open({
      'GET /me': { body: me },
      'PATCH /me': { body: { ...me, avatar: 'coringa', askAvatar: false } },
    });
    await screen.findByRole('heading', { name: 'Escolha seu ícone' });
    const confirm = screen.getByRole('button', { name: 'Continuar' });
    expect(confirm).toHaveProperty('disabled', true);
    await user.click(screen.getByRole('button', { name: 'Coringa' }));
    await user.click(confirm);
    expect(await screen.findByRole('heading', { name: 'Financeiro' })).toBeTruthy();
    expect(saved(calls)).toEqual([{ avatar: 'coringa' }]);
  });

  it('pula mesmo quando não dá para falar com a API', async () => {
    const { user, calls } = open({ 'GET /me': { body: me }, 'PATCH /me': 'offline' });
    await user.click(await screen.findByRole('button', { name: 'Pular por enquanto' }));
    expect(await screen.findByRole('heading', { name: 'Financeiro' })).toBeTruthy();
    await waitFor(() => expect(saved(calls)).toEqual([{ avatar: null }]));
  });

  it('fica na tela e explica quando a escolha não é guardada', async () => {
    const { user } = open({ 'GET /me': { body: me }, 'PATCH /me': 'offline' });
    await user.click(await screen.findByRole('button', { name: 'Batman' }));
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByText(/Confira sua internet/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Escolha seu ícone' })).toBeTruthy();
  });

  it('não aparece para quem já respondeu', async () => {
    open({ 'GET /me': { body: { ...me, askAvatar: false } } });
    expect(await screen.findByRole('heading', { name: 'Financeiro' })).toBeTruthy();
  });
});
