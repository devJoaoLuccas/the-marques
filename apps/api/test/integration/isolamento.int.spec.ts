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

const newTask = async (ana: Browser) =>
  (await ana.post('/tasks', { title: 'Só da Ana' }).expect(201)).body.id as string;
const newListTask = async (ana: Browser) =>
  (await ana.post('/tasks', { title: 'Só da Ana', items: [{ text: 'Café' }] }).expect(201)).body;
const newProject = async (ana: Browser) =>
  (await ana.post('/projects', { name: 'Só da Ana' }).expect(201)).body.id as string;
const newCategory = async (ana: Browser) =>
  (await ana.post('/task-categories', { name: 'Só da Ana' }).expect(201)).body.id as string;

/** O corpo das rotas com {id} que pedem um. */
const BODIES: Record<string, object> = {
  'put /tasks/{id}': { title: 'Invadida', version: 1 },
  'patch /tasks/{id}/plan': { date: null, period: null, time: null, version: 1 },
  'patch /tasks/{id}/items/{itemId}': { done: true },
  'put /projects/{id}': { name: 'Invadido' },
  'put /task-categories/{id}': { name: 'Invadida' },
};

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
  '/tasks/{id}': newTask,
  '/tasks/{id}/plan': newTask,
  '/tasks/{id}/items/{itemId}': async (ana) => {
    const { id, items } = await newListTask(ana);
    return `${id}/items/${items[0].id}`;
  },
  '/tasks/{id}/checklist': async (ana) => (await newListTask(ana)).id,
  '/tasks/{id}/complete': newTask,
  '/tasks/{id}/reopen': newTask,
  '/tasks/{id}/restore': async (ana) => {
    const id = await newTask(ana);
    await ana.delete(`/tasks/${id}`).expect(204);
    return id;
  },
  '/projects/{id}': newProject,
  '/task-categories/{id}': newCategory,
  '/task-categories/{id}/activate': newCategory,
  '/task-categories/{id}/deactivate': newCategory,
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
      const answer = await stranger[method](path.replace(/\{\w+\}/g, crypto.randomUUID()));
      expect([method, path, answer.status]).toEqual([method, path, 401]);
    }
  });

  it('responde 404, e não muda nada, quando o registro é de outra conta', async () => {
    const [ana, bia] = [await app.person('Ana'), await app.person('Bia')];
    const withId = routes.filter((route) => route.path.includes('{'));
    expect([...new Set(withId.map((route) => route.path))].sort()).toEqual(
      Object.keys(OWNED).sort(),
    );
    for (const { method, path } of withId) {
      // Quem usa dois registros já devolve o trecho com os dois.
      const target = path.replace(/\{id\}(\/items\/\{itemId\})?/, (await OWNED[path]?.(ana)) ?? '');
      const send = (browser: Browser) =>
        method === 'get' || method === 'delete'
          ? browser[method](target)
          : browser[method](target, BODIES[`${method} ${path}`]);
      const intrusion = await send(bia);
      expect([path, intrusion.status, intrusion.body.code]).toEqual([path, 404, 'not_found']);
      // Se a dona ainda consegue, a tentativa da outra conta não teve efeito.
      if (path !== '/me/sessions/{id}') {
        expect([method, path, (await send(ana)).ok]).toEqual([method, path, true]);
      }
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
    const project = await newProject(ana);
    const date = (await ana.get('/today')).body.date as string;
    await ana.post('/tasks', { title: 'Só da Ana', date, projectId: project }).expect(201);
    const undated = await newTask(ana);
    await ana.delete(`/tasks/${undated}`).expect(204);
    await newTask(ana);
    for (const path of [`/tasks?from=${date}&to=${date}`, '/tasks/without-date', '/tasks/trash']) {
      expect((await ana.get(path)).body).toHaveLength(1);
      expect((await bia.get(path)).body).toEqual([]);
    }
    expect((await bia.get('/projects')).body).toEqual([]);
    expect((await bia.get('/today')).body).toMatchObject({ pending: [], tasks: [] });
    const stolen = await bia.post('/tasks', { title: 'Minha', projectId: project }).expect(422);
    expect(stolen.body.fields[0].field).toBe('projectId');
    const categoryId = await newCategory(ana);
    expect((await bia.get('/task-categories')).body).toEqual([]);
    const metrics = await bia.get(`/task-categories/metrics?from=${date}&to=${date}`);
    expect(metrics.body).toEqual({ done: 0, late: 0, categories: [] });
    const taken = await bia.post('/tasks', { title: 'Minha', categoryId }).expect(422);
    expect(taken.body.fields[0].field).toBe('categoryId');
    const inside = { name: 'Minha', parentId: categoryId };
    expect((await bia.post('/task-categories', inside)).status).toBe(422);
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
