import type { OpenAPIObject } from '@nestjs/swagger';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildOpenApiDocument } from '../../src/shared/http/openapi-document.js';
import { FakePushService } from '../support/push-service.js';
import { TestApp, type Browser } from '../support/test-app.js';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

/** Rotas que funcionam sem sessão. Uma rota nova só entra aqui de propósito. */
const PUBLIC = [
  'get /config',
  'post /auth/sign-up',
  'post /auth/resend-confirmation',
  'post /auth/confirm-email',
  'post /auth/sign-in',
  'post /auth/forgot-password',
  'post /auth/reset-password',
  'get /auth/google/start',
  'get /auth/google/callback',
  'post /auth/google/link',
];

/** Como a Ana cria o registro que cada rota com {id} usa. */
const OWNED: Record<string, (ana: Browser) => Promise<string>> = {
  '/me/sessions/{id}': async (ana) => (await ana.get('/me/sessions')).body[0].id,
  '/notices/{id}/read': async (ana) => {
    await ana.post('/notices/test');
    await ana.app.work();
    return (await ana.get('/notices')).body.items[0].id;
  },
  '/notice-devices/{id}': async (ana) =>
    (await ana.put('/notice-devices', new FakePushService().subscription())).body.id,
};

let app: TestApp;
let routes: { method: Method; path: string }[];
beforeAll(async () => {
  app = await TestApp.start();
  const document: OpenAPIObject = buildOpenApiDocument(app.api);
  routes = Object.entries(document.paths).flatMap(([path, item]) =>
    Object.keys(item).map((method) => ({
      method: method as Method,
      path: path.replace('/api/v1', ''),
    })),
  );
});
afterAll(() => app.stop());

const isPublic = (route: { method: string; path: string }) =>
  PUBLIC.includes(`${route.method} ${route.path}`);

describe('isolamento entre contas', () => {
  it('exige sessão em toda rota que não foi declarada pública', async () => {
    const stranger = app.visitor();
    const closed = routes.filter((route) => !isPublic(route));
    expect(closed.length).toBeGreaterThan(10);
    for (const { method, path } of closed) {
      const answer = await stranger[method](path.replace('{id}', crypto.randomUUID()));
      expect([method, path, answer.status]).toEqual([method, path, 401]);
    }
  });

  it('responde 404, e não muda nada, quando o registro é de outra conta', async () => {
    const [ana, bia] = [await app.person('Ana'), await app.person('Bia')];
    const withId = routes.filter((route) => route.path.includes('{'));
    expect(withId.map((route) => route.path).sort()).toEqual(Object.keys(OWNED).sort());
    for (const { method, path } of withId) {
      const target = path.replace('{id}', (await OWNED[path]?.(ana)) ?? '');
      const intrusion = await bia[method](target);
      expect([path, intrusion.status, intrusion.body.code]).toEqual([path, 404, 'not_found']);
      // Se a dona ainda consegue, a tentativa da outra conta não teve efeito.
      if (path !== '/me/sessions/{id}') expect((await ana[method](target)).status).toBe(204);
    }
    expect(await ana.isSignedIn()).toBe(true);
  });

  it('mostra em cada lista só o que é da própria conta', async () => {
    const [ana, bia] = [await app.person('Ana'), await app.person('Bia')];
    await ana.put('/notice-devices', new FakePushService().subscription()).expect(200);
    await ana.post('/notices/test');
    await app.work();
    expect((await bia.get('/me')).body.name).toBe('Bia');
    expect((await bia.get('/me/sessions')).body).toHaveLength(1);
    expect((await bia.get('/notices')).body).toEqual({ items: [], unread: 0 });
    expect((await bia.get('/notice-devices')).body).toEqual([]);
    await bia.post('/notices/read-all').expect(204);
    expect((await ana.get('/notices')).body.unread).toBe(1);
  });

  it('ignora uma conta enviada pelo app', async () => {
    const [ana, bia] = [await app.person('Ana'), await app.person('Bia')];
    const anaId = (await ana.get('/me')).body.id;
    await bia.patch('/me', { name: 'Invadida', id: anaId, userId: anaId }).expect(200);
    expect((await ana.get('/me')).body.name).toBe('Ana');
  });
});
