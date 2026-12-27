import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DAY, HOUR } from '../../src/shared/clock.js';
import { LEAKED_PASSWORD, PASSWORD, TestApp } from '../support/test-app.js';

let app: TestApp;
beforeAll(async () => {
  app = await TestApp.start();
});
afterAll(() => app.stop());

describe('criar conta', () => {
  it('ativa a conta pelo link recebido e só então deixa entrar', async () => {
    const ana = app.visitor();
    await ana.signUp({ name: 'Ana' }).expect(202);
    expect((await ana.signIn()).status).toBe(401);

    const [mail] = await ana.mails();
    expect(mail?.subject).toBe('Confirme seu e-mail');
    expect((await ana.confirm()).status).toBe(204);

    await ana.signIn().expect(204);
    const me = await ana.get('/me').expect(200);
    expect(me.body).toMatchObject({ name: 'Ana', email: ana.email, signInMethods: ['password'] });
  });

  it('aceita cada link uma única vez', async () => {
    const ana = app.visitor();
    await ana.signUp();
    const token = await ana.latestToken();
    await ana.post('/auth/confirm-email', { token }).expect(204);
    const again = await ana.post('/auth/confirm-email', { token }).expect(400);
    expect(again.body.code).toBe('invalid_link');
  });

  it('aceita só um de dois cliques simultâneos', async () => {
    const ana = app.visitor();
    await ana.signUp();
    const token = await ana.latestToken();
    const answers = await Promise.all(
      [1, 2, 3].map(() => app.visitor().post('/auth/confirm-email', { token })),
    );
    expect(answers.map((a) => a.status).sort()).toEqual([204, 400, 400]);
  });

  it('recusa o link depois de 24 horas', async () => {
    const ana = app.visitor();
    await ana.signUp();
    const token = await ana.latestToken();
    app.clock.advance(24 * HOUR);
    await ana.post('/auth/confirm-email', { token }).expect(400);
  });

  it('responde igual para e-mail novo e já cadastrado, e avisa só quem tem a caixa', async () => {
    const ana = await app.person();
    const curious = app.visitor();
    const taken = await curious.signUp({ email: ana.email, password: 'Outra-senha-1' });
    const fresh = await curious.signUp();
    expect(taken.status).toBe(fresh.status);
    expect(taken.body).toEqual(fresh.body);
    expect((await ana.mails())[0]?.subject).toBe('Você já tem uma conta');
    await ana.signIn({ password: 'Outra-senha-1' }).expect(401);
    await ana.signIn().expect(204);
  });

  it('trata maiúsculas e espaços como o mesmo e-mail', async () => {
    const ana = await app.person();
    await app.visitor().signUp({ email: `  ${ana.email.toUpperCase()} ` });
    expect((await ana.mails())[0]?.subject).toBe('Você já tem uma conta');
    await app.visitor().signIn({ email: ana.email.toUpperCase() }).expect(204);
  });

  it('não deixa uma senha escolhida por outra pessoa valer na conta do dono do e-mail', async () => {
    const owner = app.visitor();
    await app
      .visitor()
      .signUp({ email: owner.email, name: 'Intruso', password: 'Senha-do-intruso' });
    await owner.signUp({ name: 'Dona' });
    await owner.confirm();
    await owner.signIn({ password: 'Senha-do-intruso' }).expect(401);
    await owner.signIn().expect(204);
    expect((await owner.get('/me')).body.name).toBe('Dona');
  });

  it('cria uma só conta quando o mesmo cadastro chega duas vezes ao mesmo tempo', async () => {
    const ana = app.visitor();
    const answers = await Promise.all([ana.signUp(), ana.signUp(), ana.signUp()]);
    expect(answers.map((a) => a.status)).toEqual([202, 202, 202]);
    expect((await ana.confirm()).status).toBe(204);
  });

  it.each([
    ['curta', 'Curta!', 'weak_password'],
    ['sem maiúscula', 'the-marques!', 'weak_password'],
    ['sem caractere especial', 'TheMarques12', 'weak_password'],
    ['vazada', LEAKED_PASSWORD, 'breached_password'],
  ])('recusa senha %s e aponta o campo', async (_, password, code) => {
    const answer = await app.visitor().signUp({ password }).expect(422);
    expect(answer.body.code).toBe(code);
    expect(answer.body.fields[0].field).toBe('password');
  });

  it('guarda o ícone escolhido, aceita voltar à inicial e recusa um desconhecido', async () => {
    const ana = await app.person();
    expect((await ana.get('/me')).body.avatar).toBeNull();
    await ana.patch('/me', { avatar: 'tim-drake' }).expect(200);
    await ana.patch('/me', { name: 'Ana Maria' }).expect(200);
    expect((await ana.get('/me')).body).toMatchObject({ name: 'Ana Maria', avatar: 'tim-drake' });
    await ana.patch('/me', { avatar: 'superman' }).expect(400);
    expect((await ana.patch('/me', { avatar: null }).expect(200)).body.avatar).toBeNull();
  });

  it('pergunta o ícone até a pessoa escolher ou pular', async () => {
    const ana = await app.person();
    expect((await ana.get('/me')).body.askAvatar).toBe(true);
    expect((await ana.patch('/me', { name: 'Ana Maria' }).expect(200)).body.askAvatar).toBe(true);
    expect((await ana.patch('/me', { avatar: null }).expect(200)).body.askAvatar).toBe(false);

    const bia = await app.person();
    const chosen = await bia.patch('/me', { avatar: 'batman' }).expect(200);
    expect(chosen.body).toMatchObject({ avatar: 'batman', askAvatar: false });
  });

  it('pergunta os módulos uma vez e guarda os escolhidos na ordem do menu', async () => {
    const all = ['tarefas', 'habitos', 'financeiro', 'agenda', 'segundo-cerebro'];
    const ana = await app.person();
    expect((await ana.get('/me')).body).toMatchObject({ modules: all, askModules: true });
    const chosen = ['agenda', 'tarefas', 'agenda'];
    await ana.patch('/me', { modules: chosen }).expect(200);
    expect((await ana.get('/me')).body).toMatchObject({
      modules: ['tarefas', 'agenda'],
      askModules: false,
    });
    await ana.patch('/me', { modules: [] }).expect(400);
    await ana.patch('/me', { modules: ['cozinha'] }).expect(400);

    const bia = await app.person();
    expect((await bia.get('/me')).body.askModules).toBe(true);
  });

  it('aponta cada campo inválido no mesmo formato de erro', async () => {
    const answer = await app
      .visitor()
      .post('/auth/sign-up', {
        name: ' ',
        email: 'incompleto',
        password: PASSWORD,
        timezone: 'Lua',
      })
      .expect(400);
    expect(answer.body.code).toBe('validation_failed');
    expect(answer.body.requestId).toBe(answer.headers['x-request-id']);
    expect(answer.body.fields.map((f: { field: string }) => f.field)).toEqual([
      'name',
      'email',
      'timezone',
    ]);
  });

  it('reenvia o link sem revelar se o cadastro existe', async () => {
    const ana = app.visitor();
    await ana.signUp();
    const known = await ana.post('/auth/resend-confirmation', { email: ana.email }).expect(202);
    const unknown = await ana
      .post('/auth/resend-confirmation', { email: 'ninguem@exemplo.com' })
      .expect(202);
    expect(known.body).toEqual(unknown.body);
    expect((await ana.mails()).filter((m) => m.token)).toHaveLength(2);
    expect((await ana.confirm()).status).toBe(204);
  });

  it('apaga em 7 dias o cadastro que ninguém confirmou, e mantém os confirmados', async () => {
    const [forgotten, active] = [app.visitor(), await app.person()];
    await forgotten.signUp();
    app.clock.advance(7 * DAY + HOUR);
    const count = async () =>
      (
        await app.sql<{ n: string }>(
          'SELECT count(*) n FROM "user" WHERE email_verified_at IS NULL',
        )
      )[0]?.n;
    expect(Number(await count())).toBeGreaterThan(0);
    await app.runner.cleanup();
    expect(Number(await count())).toBe(0);
    await active.signIn().expect(204);
  });
});
