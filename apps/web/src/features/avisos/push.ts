import { api, call } from '../../shared/api/api';
import { isInstalled, isIos } from '../ajustes/install';

export type PushState = 'needs-install' | 'unsupported' | 'denied' | 'on' | 'off';

const supported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const registration = async () =>
  supported() ? await navigator.serviceWorker.getRegistration() : undefined;

const subscription = async () => (await registration())?.pushManager.getSubscription() ?? null;

/** O iPhone só oferece avisos ao app instalado na Tela de Início. */
export async function pushState(): Promise<PushState> {
  if (!supported()) return isIos() && !isInstalled() ? 'needs-install' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  return (await subscription()) ? 'on' : 'off';
}

async function register(found: PushSubscription): Promise<void> {
  const { endpoint, keys } = found.toJSON();
  await call(
    api.PUT('/api/v1/notice-devices', {
      body: {
        endpoint: endpoint ?? '',
        keys: { p256dh: keys?.['p256dh'] ?? '', auth: keys?.['auth'] ?? '' },
      },
    }),
  );
}

/** Precisa sair de um clique: o navegador só mostra a permissão depois de um gesto. */
export async function enablePush(vapidPublicKey: string): Promise<PushState> {
  if ((await Notification.requestPermission()) !== 'granted') return pushState();
  const worker = await registration();
  if (!worker)
    throw new Error('O app ainda está se preparando. Recarregue a página e tente de novo.');
  let found: PushSubscription;
  try {
    found = await worker.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: vapidPublicKey,
    });
  } catch {
    throw new Error('O navegador não conseguiu ativar os avisos. Tente de novo.');
  }
  try {
    await register(found);
  } catch (error) {
    await found.unsubscribe();
    throw error;
  }
  return 'on';
}

/** O navegador troca de endereço sem avisar. Conferir ao abrir mantém os avisos chegando. */
export async function syncPush(): Promise<void> {
  if (!supported() || Notification.permission !== 'granted') return;
  const found = await subscription();
  if (found) await register(found);
}

export async function disablePush(): Promise<PushState> {
  const devices = await call(api.GET('/api/v1/notice-devices'));
  const current = devices.find((device) => device.current);
  if (current) {
    await call(api.DELETE('/api/v1/notice-devices/{id}', { params: { path: { id: current.id } } }));
  }
  await (await subscription())?.unsubscribe();
  return 'off';
}

/** Ao sair da conta, este navegador para de receber avisos dela. */
export async function leaveDevice(): Promise<void> {
  try {
    await (await subscription())?.unsubscribe();
  } catch {
    // A API também apaga o registro junto com a sessão.
  }
}
