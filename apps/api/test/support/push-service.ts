import { createECDH, randomBytes, randomUUID } from 'node:crypto';
import { vi } from 'vitest';

export interface PushRequest {
  endpoint: string;
  headers: Record<string, string>;
  body: Uint8Array;
}

/** Fica no lugar do serviço de avisos do navegador. As outras chamadas seguem normais. */
export class FakePushService {
  readonly received: PushRequest[] = [];
  status = 201;
  private readonly original = globalThis.fetch;

  install() {
    vi.stubGlobal('fetch', (input: string | URL | Request, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : input.toString();
      if (!url.startsWith('https://fcm.googleapis.com/')) return this.original(input, init);
      this.received.push({
        endpoint: url,
        headers: init?.headers as Record<string, string>,
        body: init?.body as Uint8Array,
      });
      return Promise.resolve(new Response(null, { status: this.status }));
    });
  }

  uninstall() {
    vi.unstubAllGlobals();
  }

  /** O que o navegador entrega ao app quando a pessoa permite avisos. */
  subscription() {
    const ecdh = createECDH('prime256v1');
    ecdh.generateKeys();
    return {
      endpoint: `https://fcm.googleapis.com/fcm/send/${randomUUID()}`,
      keys: {
        p256dh: ecdh.getPublicKey('base64url'),
        auth: randomBytes(16).toString('base64url'),
      },
    };
  }
}
