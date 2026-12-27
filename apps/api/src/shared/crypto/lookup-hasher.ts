import { createHmac } from 'node:crypto';

export type LookupScope = 'email' | 'google-sub' | 'push-endpoint' | 'throttle';

/** Localiza um registro sem guardar o valor legível. O escopo evita cruzar colunas. */
export class LookupHasher {
  constructor(private readonly key: Buffer) {}

  hash(scope: LookupScope, value: string): string {
    return createHmac('sha256', this.key)
      .update(JSON.stringify([scope, value]))
      .digest('base64url');
  }
}
