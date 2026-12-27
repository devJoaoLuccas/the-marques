import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: { url: string; revision: string | null }[];
};

interface PushContent {
  id: string;
  title: string;
  body: string;
}

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
// Toda tela abre com o mesmo HTML, até sem internet. A API nunca passa pelo cache.
registerRoute(
  new NavigationRoute(createHandlerBoundToURL('/index.html'), { denylist: [/^\/api\//] }),
);

self.addEventListener('message', (event) => {
  if ((event.data as { type?: string } | null)?.type === 'SKIP_WAITING') void self.skipWaiting();
});

const windows = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });

async function showNotice({ id, title, body }: PushContent) {
  await self.registration.showNotification(title, {
    body,
    // Se a entrega repetir, o aviso é trocado, e não somado.
    tag: id,
    icon: '/simbolos/icone-192.png',
    badge: '/simbolos/r-512.png',
    lang: 'pt-BR',
  });
  for (const client of await windows()) client.postMessage({ type: 'aviso' });
}

self.addEventListener('push', (event) => {
  if (event.data) event.waitUntil(showNotice(event.data.json() as PushContent));
});

async function openNotices() {
  const [open] = await windows();
  if (!open) return self.clients.openWindow('/avisos');
  await open.focus();
  return open.navigate('/avisos').catch(() => self.clients.openWindow('/avisos'));
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(openNotices());
});
