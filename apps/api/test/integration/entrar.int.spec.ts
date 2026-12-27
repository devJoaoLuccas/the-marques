import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DAY, HOUR, MINUTE } from '../../src/shared/clock.js';
import { LEAKED_PASSWORD, PASSWORD, TestApp } from '../support/test-app.js';

let app: TestApp;
beforeAll(async () => {
  app = await TestApp.start();
});
afterAll(() => app.stop());

describe('entrar e sair', () => {
  it('guarda a sessão em um cookie que o JavaScript não lê', async () => {
    const ana = await app.person();
    const cookie = (await ana.signIn()).headers['set-cookie']?.[0] ?? '';
    expect(cookie).toMatch(/^marques_session=[\w-]{43};/);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Path=/');
  });

  it('usa cookie __Host- e Secure quando o app está em HTTPS', async () => {
    const secure = await TestApp.start({ APP_URL: 'https://marques.teste' });
    try {
      const started = await secure.visitor().get('/auth/google/start').expect(302);
      expect(started.headers['set-cookie']?.[0]).toMatch(/^__Host-marques_oauth=.*; Secure/);
    } finally {
      await secure.stop();
    }
  });

  it('dá a mesma resposta para senha errada, e-mail desconhecido e conta não confirmada', async () => {
    const ana = await app.person();
    const pending = app.visitor();
    await pending.signUp();
    const answers = await Promise.all([
      ana.signIn({ password: 'senha errada comprida' }),
      app.visitor().signIn(),
      pending.signIn(),
    ]);
    for (const { status, body } of answers) {
      expect(status).toBe(401);
      expect(body.message).toBe(answers[0].body.message);
    }
  });

  it('sair encerra só a sessão deste aparelho', async () => {
    const ana = await app.person();
    const phone = app.visitor();
    await phone.signIn({ email: ana.email }).expect(204);
    const stolen = (await ana.signIn()).headers['set-cookie']?.[0]?.split(';')[0] ?? '';

    await ana.post('/auth/sign-out').expect(204);
    expect(await ana.isSignedIn()).toBe(false);
    expect((await app.visitor().get('/me').set('Cookie', stolen)).status).toBe(401);
    expect(await phone.isSignedIn()).toBe(true);
  });

  it('lista os aparelhos e permite desconectar os outros', async () => {
    const ana = await app.person();
    const [phone, tablet] = [app.visitor(), app.visitor()];
    await phone.signIn({ email: ana.email });
    await tablet.signIn({ email: ana.email });

    const list = (await ana.get('/me/sessions').expect(200)).body as {
      id: string;
      device: string;
      current: boolean;
    }[];
    expect(list).toHaveLength(3);
    expect(list.filter((s) => s.current)).toHaveLength(1);
    expect(list[0]?.device).toBe('Chrome em Android');

    await ana.delete(`/me/sessions/${list.find((s) => !s.current)?.id}`).expect(204);
    expect((await ana.get('/me/sessions')).body).toHaveLength(2);
    await ana.post('/me/sessions/revoke-others').expect(204);
    expect(await phone.isSignedIn()).toBe(false);
    expect(await tablet.isSignedIn()).toBe(false);
    expect(await ana.isSignedIn()).toBe(true);
  });

  it('bloqueia depois de 10 tentativas, até com a senha certa, e libera em 15 minutos', async () => {
    const ana = await app.person();
    for (let i = 0; i < 10; i += 1) await ana.signIn({ password: 'errada' }).expect(401);
    const blocked = await ana.signIn().expect(429);
    expect(blocked.body.code).toBe('too_many_attempts');
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(14 * 60);
    app.clock.advance(15 * MINUTE);
    await ana.signIn().expect(204);
  });

  it('limita igual um e-mail que não existe', async () => {
    const ghost = app.visitor();
    const statuses: number[] = [];
    for (let i = 0; i < 11; i += 1) statuses.push((await ghost.signIn()).status);
    expect(statuses).toEqual([...Array<number>(10).fill(401), 429]);
  });

  it('não deixa tentativas simultâneas passarem do limite', async () => {
    const ana = await app.person();
    const answers = await Promise.all(
      Array.from({ length: 25 }, () => ana.signIn({ password: 'errada' })),
    );
    expect(answers.filter((a) => a.status === 401)).toHaveLength(10);
  });

  it('recusa alteração que vem de outro site', async () => {
    const ana = await app.person();
    const attack = await ana.post('/auth/sign-out').set('Origin', 'https://outro.exemplo');
    expect(attack.status).toBe(403);
    expect(await ana.isSignedIn()).toBe(true);
  });

  it('mantém a sessão enquanto ela é usada e encerra após 30 dias parada', async () => {
    const ana = await app.person();
    app.clock.advance(29 * DAY);
    expect(await ana.isSignedIn()).toBe(true);
    app.clock.advance(29 * DAY);
    expect(await ana.isSignedIn()).toBe(true);
    app.clock.advance(30 * DAY);
    expect(await ana.isSignedIn()).toBe(false);
  });
});

describe('recuperar a senha', () => {
  const NEW_PASSWORD = 'outra frase bem comprida';

  it('troca a senha e desconecta todos os aparelhos', async () => {
    const ana = await app.person();
    await app.visitor().post('/auth/forgot-password', { email: ana.email }).expect(202);
    const token = await ana.latestToken();
    await app.visitor().post('/auth/reset-password', { token, password: NEW_PASSWORD }).expect(204);

    expect(await ana.isSignedIn()).toBe(false);
    await ana.signIn({ password: PASSWORD }).expect(401);
    await ana.signIn({ password: NEW_PASSWORD }).expect(204);
    await app.visitor().post('/auth/reset-password', { token, password: PASSWORD }).expect(400);
    expect((await ana.mails())[0]?.subject).toBe('Sua senha foi trocada');
  });

  it('recusa o link depois de 1 hora', async () => {
    const ana = await app.person();
    await ana.post('/auth/forgot-password', { email: ana.email });
    const token = await ana.latestToken();
    app.clock.advance(1 * HOUR);
    await ana.post('/auth/reset-password', { token, password: NEW_PASSWORD }).expect(400);
  });

  it('não gasta o link quando a senha nova é recusada', async () => {
    const ana = await app.person();
    await ana.post('/auth/forgot-password', { email: ana.email });
    const token = await ana.latestToken();
    await ana.post('/auth/reset-password', { token, password: 'curta' }).expect(422);
    await ana.post('/auth/reset-password', { token, password: LEAKED_PASSWORD }).expect(422);
    await ana.post('/auth/reset-password', { token, password: NEW_PASSWORD }).expect(204);
  });

  it('não aceita o link de confirmar e-mail para trocar a senha', async () => {
    const ana = app.visitor();
    await ana.signUp();
    const token = await ana.latestToken();
    await ana.post('/auth/reset-password', { token, password: NEW_PASSWORD }).expect(400);
  });

  it('responde igual para e-mail sem conta, sem enviar nada', async () => {
    const [ana, ghost] = [await app.person(), app.visitor()];
    const known = await ana.post('/auth/forgot-password', { email: ana.email });
    const unknown = await ghost.post('/auth/forgot-password', { email: ghost.email });
    expect([unknown.status, unknown.body]).toEqual([known.status, known.body]);
    expect(await ghost.mails()).toHaveLength(0);
  });

  it('libera a entrada de quem estava bloqueado por tentativas', async () => {
    const ana = await app.person();
    for (let i = 0; i < 10; i += 1) await ana.signIn({ password: 'errada' });
    await ana.signIn().expect(429);
    await ana.post('/auth/forgot-password', { email: ana.email });
    await ana.post('/auth/reset-password', {
      token: await ana.latestToken(),
      password: NEW_PASSWORD,
    });
    await ana.signIn({ password: NEW_PASSWORD }).expect(204);
  });
});
