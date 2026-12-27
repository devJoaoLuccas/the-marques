import type { Page } from '@playwright/test';
import { APP_URL } from '../environment.ts';
import { expect, test } from '../app.ts';

const workerReady = (page: Page) =>
  page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });

test('oferece tudo o que o navegador pede para instalar', async ({ ana, page }) => {
  await ana.open('/entrar', 'Entrar');
  const client = await page.context().newCDPSession(page);
  const { errors } = await client.send('Page.getAppManifest');
  expect(errors).toEqual([]);
  await workerReady(page);
  const { installabilityErrors } = await client.send('Page.getInstallabilityErrors');
  // O navegador de teste abre em janela anônima, onde nenhum app pode ser instalado.
  expect(installabilityErrors.filter((e) => e.errorId !== 'in-incognito')).toEqual([]);
});

test('abre sem internet com os últimos dados', async ({ ana, page, context }) => {
  await ana.enter('Ana');
  await workerReady(page);
  await page.reload();
  await expect(page.getByText('Olá, Ana')).toBeVisible();
  await page.waitForTimeout(500);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('Olá, Ana')).toBeVisible();
  await expect(
    page.getByText(/Você está sem internet\. Mostrando os dados de \d\d:\d\d/),
  ).toBeVisible();
  await page.goto('/ajustes');
  await expect(page.getByRole('button', { name: 'Enviar aviso de teste' })).toBeDisabled();

  await context.setOffline(false);
  await expect(page.getByText('Você está sem internet.')).toBeHidden();
});

test('mostra o aviso com o app fechado', async ({ ana, page, context }) => {
  await context.grantPermissions(['notifications'], { origin: APP_URL });
  await ana.open('/entrar', 'Entrar');
  await workerReady(page);
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));

  const tools = await context.newPage();
  const client = await context.newCDPSession(tools);
  const registered = new Promise<string>((resolve) => {
    client.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
      const found = registrations.find((r) => r.scopeURL.startsWith(APP_URL));
      if (found) resolve(found.registrationId);
    });
  });
  await client.send('ServiceWorker.enable');
  const registrationId = await registered;
  // Consultar os avisos enquanto o Chromium ainda mostra um pode apagá-lo: antes, espera ele aparecer.
  const displayed = new Promise<void>((resolve) => {
    client.on('BackgroundService.backgroundServiceEventReceived', ({ backgroundServiceEvent }) => {
      if (backgroundServiceEvent.eventName === 'Notification displayed') resolve();
    });
  });
  await client.send('BackgroundService.startObserving', { service: 'notifications' });
  await client.send('BackgroundService.setRecording', {
    shouldRecord: true,
    service: 'notifications',
  });
  await page.close();

  await client.send('ServiceWorker.deliverPushMessage', {
    origin: APP_URL,
    registrationId,
    data: JSON.stringify({ id: 'a1', title: 'Pagar a luz', body: 'Vence hoje' }),
  });
  await displayed;
  const shown = await worker.evaluate(async () => {
    const scope = globalThis as unknown as { registration: ServiceWorkerRegistration };
    const notices = await scope.registration.getNotifications();
    return notices.map(({ title, body, tag }) => ({ title, body, tag }));
  });
  expect(shown).toEqual([{ title: 'Pagar a luz', body: 'Vence hoje', tag: 'a1' }]);
});

test('leva o aviso de teste até a central', async ({ ana, page }) => {
  await ana.enter();
  await ana.open('/ajustes', 'Ajustes');
  await ana.click('Enviar aviso de teste');
  await expect(page.getByText('Aviso de teste enviado.')).toBeVisible();
  await expect(async () => {
    await ana.open('/avisos', 'Avisos');
    await expect(page.getByRole('main').getByText('1 sem ler')).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 10_000 });
  await ana.click('Marcar tudo como lido');
  await expect(page.getByText('Tudo lido')).toBeVisible();
});
