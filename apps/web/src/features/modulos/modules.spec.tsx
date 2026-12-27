import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderApp, stubApi, type Replies } from '../../../test/render-app';
import { MorePage, Shell } from '../../app/shell';
import { RequireSession } from '../contas/routes';
import { FirstModules } from './first-modules';
import { ModulePage } from './module-page';
import { MODULES } from './modules';
import { ModulesPanel } from './modules-panel';

const all = MODULES.map(({ id }) => id);
const me = {
  id: '1',
  name: 'Ana',
  email: 'ana@x.com',
  timezone: 'UTC',
  avatar: null,
  askAvatar: false,
  modules: all,
  askModules: false,
  dayPeriods: { morningEnd: '12:00', afternoonEnd: '18:00' },
  emailDigest: true,
  signInMethods: [],
};
const routes = [
  {
    element: <RequireSession />,
    children: [
      {
        element: <FirstModules />,
        children: [
          {
            element: <Shell />,
            children: [
              { index: true, element: <h1>Hoje</h1> },
              { path: 'ajustes', element: <ModulesPanel /> },
              { path: 'mais', element: <MorePage /> },
              ...MODULES.map((module) => ({
                path: module.path.slice(1),
                element: <ModulePage module={module} />,
              })),
            ],
          },
        ],
      },
    ],
  },
];
const open = (path: string, replies: Replies) => {
  const calls = stubApi({ 'GET /notices': { body: { items: [], unread: 0 } }, ...replies });
  return { calls, ...renderApp(routes, path) };
};
const saved = (calls: { route: string; body: unknown }[]) =>
  calls.filter((c) => c.route === 'PATCH /me').map((c) => c.body);
const barLinks = () => {
  const bar = document.querySelector<HTMLElement>('.bottom-nav');
  if (!bar) throw new Error('Sem barra de baixo.');
  return within(bar)
    .getAllByRole('link')
    .map((link) => link.textContent);
};

beforeEach(() => {
  // O jsdom não tem janela modal.
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    close: () => undefined,
  });
});

describe('módulos no primeiro acesso', () => {
  const asking = { ...me, askModules: true };

  it('guarda os escolhidos e só eles aparecem no menu', async () => {
    const { user, calls } = open('/', {
      'GET /me': { body: asking },
      'PATCH /me': { body: { ...me, modules: ['financeiro'] } },
    });
    await screen.findByRole('heading', { name: 'O que você quer usar?' });
    const confirm = screen.getByRole('button', { name: 'Continuar' });
    expect(confirm).toHaveProperty('disabled', true);
    await user.click(screen.getByRole('button', { name: /^Agenda/ }));
    await user.click(screen.getByRole('button', { name: /^Financeiro/ }));
    await user.click(screen.getByRole('button', { name: /^Agenda/ }));
    await user.click(confirm);
    expect(await screen.findByRole('heading', { name: 'Hoje' })).toBeTruthy();
    expect(saved(calls)).toEqual([{ modules: ['financeiro'] }]);
    expect(barLinks()).toEqual(['Hoje', 'Financeiro', 'Mais']);
  });

  it('segue com todos mesmo quando não dá para falar com a API', async () => {
    const { user, calls } = open('/', { 'GET /me': { body: asking }, 'PATCH /me': 'offline' });
    await user.click(await screen.findByRole('button', { name: 'Usar todos' }));
    expect(await screen.findByRole('heading', { name: 'Hoje' })).toBeTruthy();
    await waitFor(() => expect(saved(calls)).toEqual([{ modules: all }]));
  });

  it('fica na tela e explica quando a escolha não é guardada', async () => {
    const { user } = open('/', { 'GET /me': { body: asking }, 'PATCH /me': 'offline' });
    await user.click(await screen.findByRole('button', { name: /^Tarefas/ }));
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByText(/Confira sua internet/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'O que você quer usar?' })).toBeTruthy();
  });
});

describe('módulos depois do primeiro acesso', () => {
  it('muda em Ajustes, mas não deixa ficar sem nenhum', async () => {
    const { user, calls } = open('/ajustes', {
      'GET /me': { body: { ...me, modules: ['tarefas', 'agenda'] } },
      'PATCH /me': { body: { ...me, modules: ['agenda'] } },
    });
    const option = async () =>
      within(await screen.findByRole('group', { name: 'Módulos' })).getByRole('button', {
        name: /^Tarefas/,
      });
    await user.click(await option());
    const dialog = screen.getByRole('dialog', { name: 'Desativar Tarefas?' });
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(saved(calls)).toEqual([]);
    await user.click(await option());
    await user.click(screen.getByRole('button', { name: 'Desativar' }));
    await waitFor(() => expect(barLinks()).toEqual(['Hoje', 'Agenda', 'Mais']));
    await user.click(screen.getByRole('button', { name: /^Agenda/ }));
    expect(await screen.findByText('Deixe pelo menos um módulo marcado.')).toBeTruthy();
    expect(saved(calls)).toEqual([{ modules: ['agenda'] }]);
    await user.click(await option());
    expect(screen.getByRole('dialog', { name: 'Ativar Tarefas?' })).toBeTruthy();
  });

  it('pede para tentar de novo quando a API ainda é a antiga, sem os módulos', async () => {
    const { modules: _modules, askModules: _askModules, ...old } = me;
    open('/', { 'GET /me': { body: old } });
    expect(
      await screen.findByText(/O app está sendo atualizado/, {}, { timeout: 8000 }),
    ).toBeTruthy();
  }, 10_000);

  it('avisa quando o endereço é de um módulo desligado', async () => {
    open('/financeiro', { 'GET /me': { body: { ...me, modules: ['tarefas'] } } });
    expect(await screen.findByText('Módulo desligado')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ir para Ajustes' })).toBeTruthy();
  });
});
