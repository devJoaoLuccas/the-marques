import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { MINUTE } from '../../src/shared/clock.js';
import { PASSWORD, TestApp } from '../support/test-app.js';

let app: TestApp;
beforeAll(async () => {
  app = await TestApp.start();
});
afterEach(() => {
  app.google.tamper = {};
});
afterAll(() => app.stop());

const sub = () => `google-${randomUUID()}`;
const gmail = () => `pessoa.${randomUUID()}@gmail.com`;
const tokenFrom = (path: string) => path.split('#token=')[1];

/** Conta com e-mail e senha, já confirmada, para um endereço escolhido. */
async function accountFor(email: string) {
  const browser = app.visitor();
  await browser.signUp({ email });
  await browser
    .post('/auth/confirm-email', { token: await browser.latestToken(email) })
    .expect(204);
  return browser;
}

describe('entrar com Google', () => {
  it('cria a conta e entra direto com Gmail', async () => {
    const ana = app.visitor();
    const email = gmail();
    expect(await ana.google({ sub: sub(), email, name: 'Ana' })).toBe('/');
    expect((await ana.get('/me')).body).toMatchObject({
      email,
      name: 'Ana',
      signInMethods: ['google'],
    });
  });

  it('cria a conta e entra direto com Google Workspace', async () => {
    const ana = app.visitor();
    expect(await ana.google({ sub: sub(), email: ana.email, hd: 'exemplo.com' })).toBe('/');
    expect(await ana.isSignedIn()).toBe(true);
  });

  it('reconhece a pessoa pelo código do Google mesmo que o e-mail mude', async () => {
    const id = sub();
    const first = app.visitor();
    await first.google({ sub: id, email: gmail() });
    const second = app.visitor();
    await second.google({ sub: id, email: gmail() });
    expect((await second.get('/me')).body.id).toBe((await first.get('/me')).body.id);
  });

  it('exige confirmação por e-mail quando o Google não responde pelo endereço', async () => {
    const ana = app.visitor();
    const profile = { sub: sub(), email: ana.email, name: 'Ana' };
    expect(await ana.google(profile)).toBe(
      `/confirmar-email#email=${encodeURIComponent(ana.email)}`,
    );
    expect(await ana.isSignedIn()).toBe(false);
    expect((await ana.confirm()).status).toBe(204);
    expect(await ana.google(profile)).toBe('/');
  });

  it('liga o Google à conta com senha quando o Google responde pelo e-mail', async () => {
    const email = gmail();
    const ana = await accountFor(email);
    expect(await ana.google({ sub: sub(), email })).toBe('/');
    expect((await ana.get('/me')).body.signInMethods).toEqual(['google', 'password']);
    await app.visitor().signIn({ email }).expect(204);
  });

  it('pede a senha antes de ligar um Google que não responde pelo e-mail', async () => {
    const ana = await app.person();
    const profile = { sub: sub(), email: ana.email };
    const browser = app.visitor();
    const path = await browser.google(profile);
    expect(path).toMatch(/^\/ligar-google#token=/);
    expect(await browser.isSignedIn()).toBe(false);

    const token = tokenFrom(path);
    await browser.post('/auth/google/link', { token, password: 'errada' }).expect(401);
    await browser.post('/auth/google/link', { token, password: PASSWORD }).expect(204);
    expect(await browser.isSignedIn()).toBe(true);
    await browser.post('/auth/google/link', { token, password: PASSWORD }).expect(400);
    expect(await app.visitor().google(profile)).toBe('/');
  });

  it('recusa o pedido de ligação depois de 10 minutos', async () => {
    const ana = await app.person();
    const token = tokenFrom(await ana.google({ sub: sub(), email: ana.email }));
    app.clock.advance(10 * MINUTE);
    await ana.post('/auth/google/link', { token, password: PASSWORD }).expect(400);
  });

  it('entrega ao dono do Gmail o cadastro pendente e descarta a senha de quem o iniciou', async () => {
    const email = gmail();
    const intruder = app.visitor();
    await intruder.signUp({ email, name: 'Intruso' });
    const oldLink = await intruder.latestToken(email);

    const owner = app.visitor();
    expect(await owner.google({ sub: sub(), email, name: 'Dona' })).toBe('/');
    expect((await owner.get('/me')).body).toMatchObject({
      name: 'Dona',
      signInMethods: ['google'],
    });
    await intruder.signIn({ email }).expect(401);
    await intruder.post('/auth/confirm-email', { token: oldLink }).expect(400);
  });

  it('não troca o Google de uma conta que já tem outro', async () => {
    const email = gmail();
    await app.visitor().google({ sub: sub(), email });
    const other = app.visitor();
    expect(await other.google({ sub: sub(), email })).toBe('/entrar?erro=google');
    expect(await other.isSignedIn()).toBe(false);
  });

  it('recusa e-mail que o Google não verificou', async () => {
    const ana = app.visitor();
    expect(await ana.google({ sub: sub(), email: gmail(), email_verified: false })).toBe(
      '/entrar?erro=google',
    );
    expect(await ana.isSignedIn()).toBe(false);
  });

  it.each([
    ['outro aplicativo', { aud: 'outro-app' }],
    ['outro emissor', { iss: 'https://falso.exemplo' }],
    ['prazo vencido', { exp: 1 }],
    ['nonce de outra entrada', { nonce: 'outro' }],
  ])('recusa token com %s', async (_, tamper) => {
    app.google.tamper = tamper;
    const ana = app.visitor();
    expect(await ana.google({ sub: sub(), email: gmail() })).toBe('/entrar?erro=google');
    expect(await ana.isSignedIn()).toBe(false);
  });

  it('recusa a volta que não começou neste navegador', async () => {
    const [attacker, victim] = [app.visitor(), app.visitor()];
    const started = await attacker.get('/auth/google/start');
    const { code, state } = app.google.approve(started.headers['location'] ?? '', {
      sub: sub(),
      email: gmail(),
    });
    const back = await victim.get(`/auth/google/callback?code=${code}&state=${state}`).expect(302);
    expect(back.headers['location']).toContain('/entrar?erro=google');
    expect(await victim.isSignedIn()).toBe(false);
  });

  it('leva de volta à entrada quando a pessoa cancela no Google', async () => {
    const ana = app.visitor();
    await ana.get('/auth/google/start');
    const back = await ana.get('/auth/google/callback?error=access_denied').expect(302);
    expect(back.headers['location']).toContain('/entrar?erro=google');
  });

  it('esconde o botão e recusa a rota quando não há credenciais do Google', async () => {
    const plain = await TestApp.start({ GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: '' });
    try {
      const visitor = plain.visitor();
      expect((await visitor.get('/config')).body.googleSignIn).toBe(false);
      const started = await visitor.get('/auth/google/start').expect(302);
      expect(started.headers['location']).toContain('/entrar?erro=google');
    } finally {
      await plain.stop();
    }
  });
});
