import { screen, waitFor } from '@testing-library/react';
import type { RouteObject } from 'react-router';
import { describe, expect, it } from 'vitest';
import { renderApp, stubApi, type Replies } from '../../../test/render-app';
import {
  AuthLayout,
  ConfirmEmailPage,
  NewPasswordPage,
  SignInPage,
  SignUpPage,
} from './auth-pages';
import { RequireSession, RequireVisitor } from './routes';
import { useMe } from './session';

const unauthenticated = { status: 401, body: { code: 'unauthenticated', message: '', fields: [] } };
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
const config = { body: { googleSignIn: false, vapidPublicKey: '', version: '1' } };

const Inside = () => <h1>Olá, {useMe().name}</h1>;
const routes: RouteObject[] = [
  {
    element: <AuthLayout />,
    children: [
      {
        element: <RequireVisitor />,
        children: [
          { path: '/entrar', element: <SignInPage /> },
          { path: '/criar-conta', element: <SignUpPage /> },
        ],
      },
      { path: '/confirmar-email', element: <ConfirmEmailPage /> },
      { path: '/nova-senha', element: <NewPasswordPage /> },
    ],
  },
  { element: <RequireSession />, children: [{ path: '*', element: <Inside /> }] },
];
const open = (path: string, replies: Replies = {}) => {
  const calls = stubApi({ 'GET /me': unauthenticated, 'GET /config': config, ...replies });
  return { calls, ...renderApp(routes, path) };
};

describe('entrar', () => {
  it('leva para dentro do app, no lugar que a pessoa queria', async () => {
    let signedIn = false;
    const { user, router } = open('/financeiro', {
      'GET /me': () => (signedIn ? { body: me } : unauthenticated),
      'POST /auth/sign-in': () => {
        signedIn = true;
        return { status: 204 };
      },
    });
    await user.type(await screen.findByLabelText('E-mail'), 'ana@x.com');
    await user.type(screen.getByLabelText('Senha'), 'qualquer');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText('Olá, Ana')).toBeTruthy();
    expect(router.state.location.pathname).toBe('/financeiro');
  });

  it('mostra a mensagem da API e o estado de acesso negado', async () => {
    const { user } = open('/entrar', {
      'POST /auth/sign-in': {
        status: 401,
        body: { code: 'invalid_credentials', message: 'E-mail ou senha incorretos.', fields: [] },
      },
    });
    await user.type(screen.getByLabelText('E-mail'), 'ana@x.com');
    await user.type(screen.getByLabelText('Senha'), 'errada{Enter}');
    expect((await screen.findByRole('alert')).textContent).toBe('E-mail ou senha incorretos.');
    expect(screen.getByText('Acesso negado')).toBeTruthy();
  });

  it('explica quando não há conexão', async () => {
    const { user } = open('/entrar', { 'POST /auth/sign-in': 'offline' });
    await user.type(screen.getByLabelText('E-mail'), 'ana@x.com');
    await user.type(screen.getByLabelText('Senha'), 'qualquer{Enter}');
    expect((await screen.findByRole('alert')).textContent).toMatch(/Confira sua internet/);
  });

  it('só mostra o botão do Google quando a API oferece', async () => {
    open('/entrar', {
      'GET /config': { body: { googleSignIn: true, vapidPublicKey: '', version: '1' } },
    });
    const link = await screen.findByRole('link', { name: 'Continuar com o Google' });
    expect(link.getAttribute('href')).toBe('/api/v1/auth/google/start');
  });
});

describe('criar conta', () => {
  it('não envia nada enquanto houver campo com problema', async () => {
    const { user, calls } = open('/criar-conta');
    await user.type(screen.getByLabelText('Nome'), 'Ana');
    await user.type(screen.getByLabelText('E-mail'), 'ana@x');
    await user.type(screen.getByLabelText('Senha'), 'The-Marque!{Enter}');
    expect(screen.getByText(/Digite um e-mail completo/)).toBeTruthy();
    expect(screen.getByText(/^Use 12 caracteres ou mais/)).toBeTruthy();
    expect(calls.filter((c) => c.route.startsWith('POST'))).toEqual([]);
  });

  it('só envia quando as duas senhas são iguais', async () => {
    const { user, calls } = open('/criar-conta', { 'POST /auth/sign-up': { status: 202 } });
    const posts = () => calls.filter((c) => c.route === 'POST /auth/sign-up');
    await user.type(screen.getByLabelText('Nome'), 'Ana');
    await user.type(screen.getByLabelText('E-mail'), 'ana@x.com');
    await user.type(screen.getByLabelText('Senha'), 'The-Marques!{Enter}');
    expect(screen.getByText('Repita a senha.')).toBeTruthy();
    await user.type(screen.getByLabelText('Repita a senha'), 'The-Marques?{Enter}');
    expect(screen.getByText('As senhas não são iguais.')).toBeTruthy();
    expect(posts()).toEqual([]);
    await user.type(screen.getByLabelText('Repita a senha'), '{Backspace}!{Enter}');
    await waitFor(() => expect(posts()).toHaveLength(1));
    expect(posts()[0]?.body).toMatchObject({ password: 'The-Marques!' });
  });

  it('mostra no campo o erro que só a API descobre, até a pessoa mudar a senha', async () => {
    const message = 'Esta senha já apareceu em vazamentos. Escolha outra.';
    const { user } = open('/criar-conta', {
      'POST /auth/sign-up': {
        status: 422,
        body: { code: 'breached_password', message, fields: [{ field: 'password', message }] },
      },
    });
    await user.type(screen.getByLabelText('Nome'), 'Ana');
    await user.type(screen.getByLabelText('E-mail'), 'ana@x.com');
    await user.type(screen.getByLabelText('Senha'), 'Senha@123456');
    await user.type(screen.getByLabelText('Repita a senha'), 'Senha@123456{Enter}');
    await screen.findByText(message);
    expect(screen.getByLabelText('Senha').getAttribute('aria-invalid')).toBe('true');
    await user.type(screen.getByLabelText('Senha'), '!');
    expect(screen.queryByText(message)).toBeNull();
  });
});

describe('links do e-mail', () => {
  it('confirma só depois do clique e tira o código do endereço', async () => {
    const { user, calls, router } = open('/confirmar-email#token=abc', {
      'POST /auth/confirm-email': { status: 204 },
    });
    await waitFor(() => expect(router.state.location.hash).toBe(''));
    const posts = () => calls.filter((c) => c.route === 'POST /auth/confirm-email');
    expect(posts()).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Confirmar e-mail' }));
    expect(await screen.findByText('E-mail confirmado. Agora é só entrar.')).toBeTruthy();
    expect(posts()).toEqual([{ route: 'POST /auth/confirm-email', body: { token: 'abc' } }]);
  });

  it('avisa quando o link de nova senha chega sem o código', () => {
    open('/nova-senha');
    expect(screen.getByRole('alert').textContent).toMatch(/link está incompleto/);
    expect(screen.getByRole('button', { name: 'Trocar a senha' })).toHaveProperty('disabled', true);
  });
});
