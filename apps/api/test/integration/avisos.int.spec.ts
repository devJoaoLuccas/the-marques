import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DAY, HOUR, MINUTE } from '../../src/shared/clock.js';
import { WorkQueue } from '../../src/shared/queue/work-queue.js';
import { FakePushService } from '../support/push-service.js';
import { TestApp, type Browser } from '../support/test-app.js';

let app: TestApp;
let push: FakePushService;
beforeAll(async () => {
  app = await TestApp.start();
});
beforeEach(() => {
  push = new FakePushService();
  push.install();
});
afterEach(() => push.uninstall());
afterAll(() => app.stop());

const allowNotices = (browser: Browser, subscription = push.subscription()) =>
  browser.put('/notice-devices', subscription);
const notices = async (browser: Browser) => (await browser.get('/notices').expect(200)).body;

describe('avisos', () => {
  it('leva o aviso de teste a todos os aparelhos e à central', async () => {
    const ana = await app.person();
    const phone = app.visitor();
    await phone.signIn({ email: ana.email });
    await allowNotices(ana).expect(200);
    await allowNotices(phone).expect(200);

    await ana.post('/notices/test').expect(202);
    await app.work();

    expect(push.received).toHaveLength(2);
    expect(push.received[0]?.headers['Authorization']).toMatch(/^vapid t=/);
    expect(Buffer.from(push.received[0]?.body ?? []).toString()).not.toContain('teste');
    const center = await notices(ana);
    expect(center.unread).toBe(1);
    expect(center.items[0]).toMatchObject({ title: 'Aviso de teste', readAt: null });
  });

  it('não repete o envio quando dois workers pegam o mesmo lembrete', async () => {
    const ana = await app.person();
    await allowNotices(ana);
    await ana.post('/notices/test');
    await Promise.all([app.work(), app.work(), app.work()]);
    await app.work();
    expect(push.received).toHaveLength(1);
    expect((await notices(ana)).items).toHaveLength(1);
  });

  it('marca como lido, um ou todos', async () => {
    const ana = await app.person();
    for (let i = 0; i < 3; i += 1) await ana.post('/notices/test');
    await app.work();
    const { items } = await notices(ana);
    await ana.post(`/notices/${items[0].id}/read`).expect(204);
    expect((await notices(ana)).unread).toBe(2);
    await ana.post('/notices/read-all').expect(204);
    expect((await notices(ana)).unread).toBe(0);
  });

  it('esquece o aparelho quando o navegador cancela o registro', async () => {
    const ana = await app.person();
    await allowNotices(ana);
    push.status = 410;
    await ana.post('/notices/test');
    await app.work();
    expect((await ana.get('/notice-devices')).body).toEqual([]);
  });

  it('tenta de novo mais tarde quando o serviço falha', async () => {
    const ana = await app.person();
    await allowNotices(ana);
    push.status = 503;
    await ana.post('/notices/test');
    await app.work();
    await app.work();
    expect(push.received).toHaveLength(1);
    push.status = 201;
    app.clock.advance(MINUTE);
    await app.work();
    expect(push.received).toHaveLength(2);
    app.clock.advance(HOUR);
    await app.work();
    expect(push.received).toHaveLength(2);
  });

  it('desiste depois de 8 tentativas e apaga o envio em uma semana', async () => {
    const ana = await app.person();
    await allowNotices(ana);
    push.status = 500;
    await ana.post('/notices/test');
    for (let i = 0; i < 12; i += 1) {
      await app.work();
      app.clock.advance(HOUR);
    }
    expect(push.received).toHaveLength(8);
    const failed = () => app.sql('SELECT id FROM outbox WHERE failed_at IS NOT NULL');
    expect(await failed()).toHaveLength(1);
    app.clock.advance(8 * DAY);
    await app.runner.cleanup();
    expect(await failed()).toHaveLength(0);
  });

  it('não toca o aparelho por um lembrete atrasado mais de 1 hora', async () => {
    const ana = await app.person();
    await allowNotices(ana);
    await ana.post('/notices/test');
    app.clock.advance(2 * HOUR);
    await app.work();
    expect(push.received).toHaveLength(0);
    expect((await notices(ana)).items).toHaveLength(1);
  });

  it('registra o mesmo navegador uma vez só, e para a conta que está nele', async () => {
    const [ana, bia] = [await app.person(), await app.person()];
    const subscription = push.subscription();
    await Promise.all([1, 2, 3].map(() => allowNotices(ana, subscription).expect(200)));
    const mine = (await ana.get('/notice-devices')).body;
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ device: 'Chrome em Android', current: true });

    await allowNotices(bia, subscription).expect(200);
    expect((await ana.get('/notice-devices')).body).toHaveLength(0);
    expect((await bia.get('/notice-devices')).body).toHaveLength(1);
  });

  it('para de avisar um aparelho desconectado', async () => {
    const ana = await app.person();
    const phone = app.visitor();
    await phone.signIn({ email: ana.email });
    await allowNotices(phone);
    await ana.post('/me/sessions/revoke-others').expect(204);
    await ana.post('/notices/test');
    await app.work();
    expect(push.received).toHaveLength(0);
  });

  it.each([
    'https://169.254.169.254/latest/meta-data',
    'https://postgres/x',
    'http://fcm.googleapis.com/x',
    'https://fcm.googleapis.com.outro.exemplo/x',
  ])('recusa um endereço de entrega desconhecido: %s', async (endpoint) => {
    const ana = await app.person();
    const answer = await allowNotices(ana, { ...push.subscription(), endpoint }).expect(422);
    expect(answer.body.code).toBe('push_endpoint_rejected');
  });
});

describe('worker', () => {
  it('entrega pela fila, sem esperar a procura', async () => {
    const queue = app.api.get(WorkQueue);
    await vi.waitFor(() => queue.ping(), 5_000);
    const other = await TestApp.start();
    other.runner.start();
    try {
      const ana = other.visitor();
      await new Promise((resolve) => setTimeout(resolve, 1_000));
      await ana.signUp();
      const { mailsTo } = await import('../support/mailbox.js');
      await vi.waitFor(async () => expect(await mailsTo(ana.email)).toHaveLength(1), {
        timeout: 5_000,
        interval: 100,
      });
    } finally {
      await other.stop();
    }
  });

  it('segue atendendo sem Redis e entrega pela procura no banco', async () => {
    const offline = await TestApp.start({ REDIS_URL: 'redis://127.0.0.1:1' });
    try {
      const ana = offline.visitor();
      await ana.signUp().expect(202);
      expect(await ana.mails()).toHaveLength(1);
      const health = await ana.agent.get('/health');
      expect([health.status, health.body.status]).toEqual([200, 'degraded']);
    } finally {
      await offline.stop();
    }
  });
});
