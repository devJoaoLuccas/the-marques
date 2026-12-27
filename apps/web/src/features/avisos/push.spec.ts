import { afterEach, expect, it, vi } from 'vitest';
import { stubApi } from '../../../test/render-app';
import { enablePush, pushState } from './push';

const json = { endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'p', auth: 'a' } };

/** Um navegador com avisos. `permission` é a resposta da pessoa ao pedido. */
function browser(permission: NotificationPermission) {
  let current: PushSubscription | null = null;
  const unsubscribe = vi.fn(async () => {
    current = null;
    return true;
  });
  const pushManager = {
    getSubscription: async () => current,
    subscribe: async () => (current = { toJSON: () => json, unsubscribe } as never),
  };
  vi.stubGlobal('navigator', {
    userAgent: 'Chrome',
    maxTouchPoints: 0,
    serviceWorker: { getRegistration: async () => ({ pushManager }) },
  });
  vi.stubGlobal('PushManager', vi.fn());
  vi.stubGlobal('Notification', { permission, requestPermission: async () => permission });
  return { unsubscribe };
}

afterEach(() => {
  Reflect.deleteProperty(window, 'PushManager');
  Reflect.deleteProperty(window, 'Notification');
});

it('registra o aparelho na API quando a pessoa permite', async () => {
  browser('granted');
  const calls = stubApi({ 'PUT /notice-devices': { body: { id: '1' } } });
  expect(await enablePush('chave')).toBe('on');
  expect(calls).toEqual([{ route: 'PUT /notice-devices', body: json }]);
  expect(await pushState()).toBe('on');
});

it('desfaz a inscrição quando a API recusa, para não parecer ligado', async () => {
  const { unsubscribe } = browser('granted');
  stubApi({ 'PUT /notice-devices': { status: 500 } });
  await expect(enablePush('chave')).rejects.toThrow();
  expect(unsubscribe).toHaveBeenCalled();
  expect(await pushState()).toBe('off');
});

it('informa o bloqueio quando a pessoa nega', async () => {
  browser('denied');
  expect(await enablePush('chave')).toBe('denied');
});

it('pede a instalação antes no iPhone', async () => {
  vi.stubGlobal('navigator', { userAgent: 'iPhone', maxTouchPoints: 5 });
  expect(await pushState()).toBe('needs-install');
});
