import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../../src/prisma/db.js';
import { PrismaAccountStore } from '../../src/modules/contas/infra/prisma-account.store.js';
import { KeyVault } from '../../src/shared/crypto/key-vault.js';
import { MasterKeyring } from '../../src/shared/crypto/master-keyring.js';
import { FakePushService } from '../support/push-service.js';
import { APP_URL, PASSWORD, TestApp } from '../support/test-app.js';

let app: TestApp;
beforeAll(async () => {
  app = await TestApp.start();
});
afterAll(() => app.stop());

/** Todas as linhas de todas as tabelas, como em uma cópia do banco. */
async function databaseCopy(): Promise<string> {
  const tables = await app.sql<{ name: string }>(
    `SELECT quote_ident(table_schema) || '.' || quote_ident(table_name) AS name
     FROM information_schema.tables WHERE table_type = 'BASE TABLE'
     AND table_schema NOT IN ('pg_catalog', 'information_schema')`,
  );
  const parts = await Promise.all(
    tables.map(({ name }) => app.sql(`SELECT row_to_json(t)::text AS row FROM ${name} t`)),
  );
  return JSON.stringify(parts);
}

describe('criptografia', () => {
  it('não deixa nenhum texto da pessoa legível em uma cópia do banco', async () => {
    const mark = `MARCA${randomUUID().slice(0, 8)}`;
    const ana = app.visitor();
    const email = `${mark}@gmail.com`;
    const push = new FakePushService();
    const subscription = push.subscription();

    await ana.signUp({ name: `Nome ${mark}`, email });
    const pending = await databaseCopy();
    const token = await ana.latestToken(email.toLowerCase());
    await ana.post('/auth/confirm-email', { token }).expect(204);
    await ana.signIn({ email }).expect(204);
    await ana.google({ sub: `sub-${mark}`, email });
    await ana.patch('/me', { name: `Outro ${mark}` }).expect(200);
    await ana.put('/notice-devices', subscription).expect(200);
    const { id: projectId } = (await ana.post('/projects', { name: `Projeto ${mark}` })).body;
    const { date } = (await ana.get('/today')).body;
    await ana
      .post('/tasks', {
        title: `Tarefa ${mark}`,
        notes: `Notas ${mark}`,
        items: [{ text: `Item ${mark}`, quantity: mark }],
        projectId,
        date,
        repeat: { frequency: 'daily', weekdays: [] },
      })
      .expect(201);
    await ana.post('/notices/test');
    await app.work();
    await ana.post('/auth/forgot-password', { email });

    const copy = pending + (await databaseCopy());
    expect(copy).toContain('v1.');
    for (const secret of [
      mark,
      subscription.endpoint,
      subscription.keys.auth,
      token,
      PASSWORD,
      ana.ip,
      'Android',
      'Aviso de teste',
      APP_URL,
    ]) {
      expect(copy.toLowerCase()).not.toContain(secret.toLowerCase());
    }
  });

  it('não abre um dado copiado de uma conta para outra', async () => {
    const [ana, bia] = [await app.person('Ana'), await app.person('Bia')];
    const [{ id: from }, { id: to }] = [(await ana.get('/me')).body, (await bia.get('/me')).body];
    await app.sql(
      'UPDATE "user" SET name_enc = (SELECT name_enc FROM "user" WHERE id = $1) WHERE id = $2',
      [from, to],
    );
    const answer = await bia.get('/me').expect(500);
    expect(JSON.stringify(answer.body)).not.toContain('Ana');
  });

  it('troca a chave mestra e mantém tudo legível, mesmo se a troca parar no meio', async () => {
    const people = [await app.person('Ana'), await app.person('Bia'), await app.person('Caio')];
    const newKey = randomBytes(32).toString('hex');
    const db = createDb(app.env.DATABASE_URL, { maxConnections: 2 });
    try {
      const during = new KeyVault(new MasterKeyring(newKey, app.env.MASTER_KEY), db);
      const names = async (vault: KeyVault) => {
        const accounts = new PrismaAccountStore(db, vault);
        return Promise.all(people.map(async (p) => (await accounts.findByEmail(p.email))?.name));
      };
      const before = await app.sql('SELECT name_enc FROM "user" ORDER BY id');
      expect(await names(during)).toEqual(['Ana', 'Bia', 'Caio']);

      expect(await during.rotate(2)).toBeGreaterThan(3);
      expect(await during.rotate()).toBe(0);

      const after = new KeyVault(new MasterKeyring(newKey), db);
      expect(await names(after)).toEqual(['Ana', 'Bia', 'Caio']);
      await expect(names(new KeyVault(new MasterKeyring(app.env.MASTER_KEY), db))).rejects.toThrow(
        /Nenhuma chave mestra/,
      );
      expect(await app.sql('SELECT name_enc FROM "user" ORDER BY id')).toEqual(before);
    } finally {
      await db.close();
    }
  });
});
