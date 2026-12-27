import { screen } from '@testing-library/react';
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
  signInMethods: [],
};
const routes = [
  {
    element: <RequireSession />,
    children: [{ element: <Shell />, children: [{ path: '*', element: <h1>Hoje</h1> }] }],
  },
];
const open = () => {
  stubApi({ 'GET /me': { body: me }, 'GET /notices': { body: { items: [], unread: 0 } } });
  return renderApp(routes, '/');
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

  it('lembra a escolha neste aparelho', async () => {
    localStorage.setItem('marques:menu', 'recolhido');
    open();
    expect(await screen.findByRole('button', { name: 'Abrir menu' })).toBeTruthy();
  });
});
