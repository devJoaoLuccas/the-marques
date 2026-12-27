import { randomBytes, randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Client } from 'pg';
import request from 'supertest';
import { generateVAPIDKeys } from 'web-push';
import { createApp } from '../../src/create-app.js';
import type { Db } from '../../src/prisma/db.js';
import { loadEnv, type Env } from '../../src/shared/config/env.js';
import { DB } from '../../src/shared/tokens.js';
import { WorkRunner } from '../../src/worker/work-runner.js';
import { WorkerModule } from '../../src/worker/worker.module.js';
import { FakeClock } from './fake-clock.js';
import { FakeGoogle, type FakeProfile } from './fake-google.js';
import { mailsTo } from './mailbox.js';
import { databaseUrl, services, TEMPLATE_DATABASE } from './services.js';

export const APP_URL = 'http://marques.teste';
export const PASSWORD = 'uma frase bem comprida';
export const LEAKED_PASSWORD = 'senha vazada em algum lugar';

/** Responde como o Have I Been Pwned: só conhece LEAKED_PASSWORD. */
async function startBreachedPasswords(): Promise<Server> {
  const { createHash } = await import('node:crypto');
  const digest = createHash('sha1').update(LEAKED_PASSWORD).digest('hex').toUpperCase();
  const server = createServer((req, res) => {
    const matches = req.url === `/${digest.slice(0, 5)}`;
    res.end(`${'0'.repeat(35)}:0\r\n${matches ? `${digest.slice(5)}:42` : ''}`);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return server;
}

const urlOf = (server: Server) => `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;

async function admin(sql: string) {
  const client = new Client({ connectionString: services.database });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

/** A API e o worker completos, com PostgreSQL, Redis e e-mail de verdade e banco próprio. */
export class TestApp {
  private constructor(
    readonly env: Env,
    readonly clock: FakeClock,
    readonly google: FakeGoogle,
    readonly api: NestExpressApplication,
    readonly worker: INestApplicationContext,
    private readonly breached: Server,
    private readonly database: string,
  ) {}

  static async start(overrides: Record<string, string> = {}): Promise<TestApp> {
    const database = `marques_test_${randomUUID().slice(0, 8)}`;
    // Dois arquivos ao mesmo tempo não podem copiar o banco modelo: um espera o outro.
    for (let attempt = 0; ; attempt += 1) {
      try {
        await admin(`CREATE DATABASE "${database}" TEMPLATE ${TEMPLATE_DATABASE}`);
        break;
      } catch (error) {
        if (attempt > 50) throw error;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    const google = await FakeGoogle.start();
    const breached = await startBreachedPasswords();
    const vapid = generateVAPIDKeys();
    const env = loadEnv({
      NODE_ENV: 'test',
      APP_URL,
      DATABASE_URL: databaseUrl(database),
      REDIS_URL: `${services.redis}/${1 + (Number(process.env['VITEST_POOL_ID'] ?? 0) % 15)}`,
      MASTER_KEY: randomBytes(32).toString('hex'),
      SMTP_URL: services.smtp,
      MAIL_FROM: 'The Marques <avisos@marques.teste>',
      VAPID_PUBLIC_KEY: vapid.publicKey,
      VAPID_PRIVATE_KEY: vapid.privateKey,
      VAPID_SUBJECT: 'mailto:avisos@marques.teste',
      GOOGLE_CLIENT_ID: google.clientId,
      GOOGLE_CLIENT_SECRET: google.clientSecret,
      GOOGLE_ISSUER: google.issuer,
      BREACHED_PASSWORDS_URL: urlOf(breached),
      ...overrides,
    });
    const clock = new FakeClock();
    const api = await createApp({ env, clock });
    await api.init();
    const worker = await NestFactory.createApplicationContext(
      WorkerModule.register({ env, clock }),
      { logger: ['error'] },
    );
    return new TestApp(env, clock, google, api, worker, breached, database);
  }

  async stop(): Promise<void> {
    await this.api.close();
    await this.worker.close();
    this.google.stop();
    this.breached.close();
    await admin(`DROP DATABASE IF EXISTS "${this.database}" WITH (FORCE)`);
  }

  get db(): Db {
    return this.api.get<Db>(DB);
  }

  get runner(): WorkRunner {
    return this.worker.get(WorkRunner);
  }

  /** Faz o que o worker faria: envia e-mails e avisos pendentes. */
  work(): Promise<void> {
    return this.runner.scan();
  }

  async sql<T extends object>(text: string, values: unknown[] = []): Promise<T[]> {
    const client = new Client({ connectionString: this.env.DATABASE_URL });
    await client.connect();
    try {
      return (await client.query<T>(text, values)).rows;
    } finally {
      await client.end();
    }
  }

  visitor(): Browser {
    return new Browser(this);
  }

  /** Uma pessoa com conta confirmada e já dentro do app. */
  async person(name = 'Pessoa'): Promise<Browser> {
    const browser = this.visitor();
    await browser.signUp({ name });
    await browser.confirm();
    await browser.signIn().expect(204);
    return browser;
  }
}

let visitors = 0;

/** Um navegador: guarda cookies, tem um IP e envia a origem certa. */
export class Browser {
  readonly email = `pessoa-${randomUUID()}@exemplo.com`;
  readonly ip = `203.0.${Math.floor((visitors += 1) / 250)}.${visitors % 250}`;
  readonly agent;

  constructor(readonly app: TestApp) {
    this.agent = request.agent(app.api.getHttpServer());
  }

  private send(method: 'get' | 'post' | 'patch' | 'put' | 'delete', path: string) {
    return this.agent[method](`/api/v1${path}`)
      .set('Origin', APP_URL)
      .set('X-Forwarded-For', this.ip)
      .set('User-Agent', 'Mozilla/5.0 (Linux; Android 15) Chrome/140.0 Mobile Safari/537.36');
  }

  get = (path: string) => this.send('get', path);
  delete = (path: string) => this.send('delete', path);
  post = (path: string, body?: object) => this.send('post', path).send(body);
  put = (path: string, body?: object) => this.send('put', path).send(body);
  patch = (path: string, body?: object) => this.send('patch', path).send(body);

  signUp(data: { name?: string; email?: string; password?: string } = {}) {
    return this.post('/auth/sign-up', {
      name: data.name ?? 'Pessoa',
      email: data.email ?? this.email,
      password: data.password ?? PASSWORD,
      timezone: 'America/Sao_Paulo',
    });
  }

  signIn(data: { email?: string; password?: string } = {}) {
    return this.post('/auth/sign-in', {
      email: data.email ?? this.email,
      password: data.password ?? PASSWORD,
    });
  }

  /** Abre a caixa de entrada e usa o link mais novo. */
  async confirm() {
    return this.post('/auth/confirm-email', { token: await this.latestToken() });
  }

  async mails(email = this.email) {
    await this.app.work();
    return mailsTo(email);
  }

  async latestToken(email = this.email): Promise<string> {
    const token = (await this.mails(email)).find((mail) => mail.token)?.token;
    if (!token) throw new Error('Nenhum link chegou por e-mail.');
    return token;
  }

  /** Vai ao Google, aprova com o perfil dado e volta. Devolve para onde o app levou. */
  async google(profile: FakeProfile): Promise<string> {
    const started = await this.get('/auth/google/start').expect(302);
    const { code, state } = this.app.google.approve(started.headers['location'] ?? '', profile);
    const back = await this.get(`/auth/google/callback?code=${code}&state=${state}`).expect(302);
    return (back.headers['location'] ?? '').replace(APP_URL, '');
  }

  isSignedIn = async () => (await this.get('/me')).status === 200;
}
