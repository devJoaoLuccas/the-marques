import { generateRequestDetails } from 'web-push';
import type { Env } from '../../../shared/config/env.js';
import type { PushAddress, PushSender } from '../application/ports.js';

const TIME_TO_LIVE_SECONDS = 3_600;
const GONE = new Set([404, 410]);

/** O conteúdo sai cifrado para o navegador: o serviço de entrega não consegue ler o aviso. */
export class WebPushSender implements PushSender {
  constructor(private readonly env: Env) {}

  async send(address: PushAddress, payload: string): Promise<'sent' | 'gone'> {
    const { endpoint, method, headers, body } = generateRequestDetails(address, payload, {
      vapidDetails: {
        subject: this.env.VAPID_SUBJECT,
        publicKey: this.env.VAPID_PUBLIC_KEY,
        privateKey: this.env.VAPID_PRIVATE_KEY,
      },
      TTL: TIME_TO_LIVE_SECONDS,
      urgency: 'high',
    });
    const response = await fetch(endpoint, {
      method,
      headers: Object.fromEntries(
        Object.entries(headers).filter(([name]) => name.toLowerCase() !== 'content-length'),
      ) as Record<string, string>,
      body: new Uint8Array(body),
      // Um desvio poderia levar o pedido para dentro da nossa rede.
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });
    await response.body?.cancel();
    if (GONE.has(response.status)) return 'gone';
    if (!response.ok) throw new PushRejected(response.status);
    return 'sent';
  }
}

export class PushRejected extends Error {
  readonly code: string;

  constructor(status: number) {
    super(`O serviço de avisos respondeu ${status}.`);
    this.name = 'PushRejected';
    this.code = `push_http_${status}`;
  }
}
