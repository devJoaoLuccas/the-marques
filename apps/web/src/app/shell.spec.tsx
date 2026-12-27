import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderApp, stubApi } from '../../test/render-app';
import { RequireSession } from '../features/contas/routes';
import { Shell } from './shell';

const me = {
  id: '1',
  name: 'Ana',
  email: 'ana@x.com',
  timezone: 'UTC',
  avatar: null,
  askAvatar: false,
  modules: ['tarefas', 'habitos', 'financeiro', 'agenda', 'segundo-cerebro'],
  askModules: false,

  dayPeriods: { morningEnd: '12:00', afternoonEnd: '18:00' },
  emailDigest: true,
  signInMethods: [],
};
const routes = [
  {
    element: <RequireSession />,
    children: [{ element: <Shell />, children: [{ path: '*', element: <h1>Hoje</h1> }] }],
  },
  { path: '/entrar', element: <h1>Entrar</h1> },
];
const open = (path = '/') => {
  // O jsdom não tem popover nem janela modal.
  Object.assign(HTMLElement.prototype, { hidePopover: () => undefined });
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    close: () => undefined,
  });
  const calls = stubApi({
    'POST /auth/sign-out': { status: 204 },
    'GET /me': { body: me },
    'GET /notices': { body: { items: [], unread: 0 } },
  });
  return { calls, ...renderApp(routes, path) };
};

describe('menu lateral', () => {
  beforeEach(() => localStorage.clear());

  it('recolhe, mantém os nomes para o leitor de tela e abre de novo', async () => {
    const { user } = open();
    const collapse = await screen.findByRole('button', { name: 'Recolher menu' });
    expect(collapse.getAttribute('aria-expanded')).toBe('true');
    await user.click(collapse);
    const expand = screen.getByRole('button', { name: 'Abrir menu' });
    expect(expand.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getAllByRole('link', { name: 'Agenda' })).toHaveLength(1);
    await user.click(expand);
    expect(screen.getByRole('button', { name: 'Recolher menu' })).toBeTruthy();
  });

  it('põe os avisos antes de Hoje e o recolher logo acima da pessoa', async () => {
    open();
    const button = await screen.findByRole('button', { name: 'Recolher menu' });
    const sidebar = button.closest('nav');
    if (!sidebar) throw new Error('O botão saiu do menu lateral.');
    expect(within(sidebar).getAllByRole('link')[1]?.textContent).toBe('Avisos');
    expect(within(sidebar).getAllByRole('link')[2]?.textContent).toBe('Hoje');
    expect(button.nextElementSibling?.className).toBe('person');
    // Ajustes fica só nas opções da pessoa.
    expect(within(sidebar).queryByRole('link', { name: 'Ajustes' })).toBeNull();
  });

  it('abre as páginas de Tarefas com um clique, sem botão de criar', async () => {
    const { user, router } = open();
    const group = await screen.findByRole('button', { name: 'Tarefas' });
    const sidebar = within(group.closest('nav') as HTMLElement);
    expect(sidebar.queryByRole('button', { name: 'Nova tarefa' })).toBeNull();
    expect(group.getAttribute('aria-expanded')).toBe('false');
    expect(sidebar.queryByRole('link', { name: 'Projetos' })).toBeNull();
    await user.click(group);
    await user.click(sidebar.getByRole('link', { name: 'Projetos' }));
    expect(router.state.location.pathname).toBe('/tarefas/projetos');
    expect(group.getAttribute('aria-expanded')).toBe('true');
    expect(sidebar.getByRole('link', { name: 'Tarefas' }).getAttribute('aria-current')).toBeNull();
  });

  it.each(['aberto', 'recolhido'])('mostra as páginas com ícone no menu %s', async (menu) => {
    localStorage.setItem('marques:menu', menu);
    const { user, router } = open();
    const group = await screen.findByRole('button', { name: 'Tarefas' });
    const sidebar = within(group.closest('nav') as HTMLElement);
    expect(sidebar.queryByRole('link', { name: 'Projetos' })).toBeNull();
    await user.click(group);
    for (const name of ['Tarefas', 'Projetos', 'Categorias']) {
      const page = sidebar.getByRole('link', { name });
      expect(page.querySelector('.icon')).toBeTruthy();
      // Sem o nome à vista, ele aparece ao passar o mouse.
      expect(page.getAttribute('title')).toBe(menu === 'recolhido' ? name : null);
    }
    await user.click(sidebar.getByRole('link', { name: 'Categorias' }));
    expect(router.state.location.pathname).toBe('/tarefas/categorias');
    expect(group.getAttribute('aria-expanded')).toBe('true');
    await user.click(group);
    expect(sidebar.queryByRole('link', { name: 'Categorias' })).toBeNull();
  });

  it('fecha a lista de páginas ao sair do módulo', async () => {
    const { user } = open();
    const group = await screen.findByRole('button', { name: 'Tarefas' });
    const sidebar = within(group.closest('nav') as HTMLElement);
    await user.click(group);
    await user.click(sidebar.getByRole('link', { name: 'Projetos' }));
    await user.click(sidebar.getByRole('link', { name: 'Agenda' }));
    expect(group.getAttribute('aria-expanded')).toBe('false');
    await user.click(group);
    expect(group.getAttribute('aria-expanded')).toBe('true');
  });

  it('volta para Hoje pelo símbolo do Robin', async () => {
    const { user, router } = open('/agenda');
    await user.click(await screen.findByRole('link', { name: 'The Marques' }));
    expect(router.state.location.pathname).toBe('/');
  });

  it('lembra a escolha neste aparelho', async () => {
    localStorage.setItem('marques:menu', 'recolhido');
    open();
    expect(await screen.findByRole('button', { name: 'Abrir menu' })).toBeTruthy();
  });
});

describe('opções da pessoa', () => {
  const signOuts = (calls: { route: string }[]) =>
    calls.filter((c) => c.route === 'POST /auth/sign-out').length;

  it('só sai depois de confirmar', async () => {
    const { user, calls } = open();
    const leave = await screen.findByRole('button', { name: 'Sair do aplicativo', hidden: true });
    await user.click(leave);
    await user.click(screen.getByRole('button', { name: 'Ficar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(signOuts(calls)).toBe(0);

    await user.click(leave);
    expect(screen.getByRole('dialog', { name: 'Sair do aplicativo?' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Sair' }));
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeTruthy();
    expect(signOuts(calls)).toBe(1);
  });

  it.each([
    ['Perfil', '/perfil'],
    ['Ajustes', '/ajustes'],
  ])('leva a %s', async (name, path) => {
    const { user, router } = open();
    await user.click(await screen.findByRole('link', { name, hidden: true }));
    expect(router.state.location.pathname).toBe(path);
  });
});
