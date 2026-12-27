import { createHmac } from 'node:crypto';
import { KEY_BYTES, open, seal } from './envelope.js';

const HEX_64 = /^[0-9a-f]{64}$/i;

export interface WrappedKey {
  wrappedKey: string;
  masterKeyId: string;
}

export function parseMasterKey(value: string): Buffer {
  if (!HEX_64.test(value)) {
    throw new Error('A chave mestra precisa ter 64 caracteres hexadecimais.');
  }
  return Buffer.from(value, 'hex');
}

/** Identifica a chave sem revelar nada sobre ela. */
const keyId = (key: Buffer) =>
  createHmac('sha256', key).update('the-marques/master-key-id').digest('hex').slice(0, 16);

/** Guarda a chave mestra atual e, durante uma troca, também a anterior (PRO-04). */
export class MasterKeyring {
  readonly currentId: string;
  private readonly keys: ReadonlyMap<string, Buffer>;
  private readonly current: Buffer;

  constructor(current: string, previous?: string) {
    this.current = parseMasterKey(current);
    this.currentId = keyId(this.current);
    const entries: [string, Buffer][] = [[this.currentId, this.current]];
    if (previous) {
      const key = parseMasterKey(previous);
      entries.push([keyId(key), key]);
    }
    this.keys = new Map(entries);
  }

  wrap(key: Buffer, context: readonly string[]): WrappedKey {
    return { wrappedKey: seal(this.current, key, context), masterKeyId: this.currentId };
  }

  unwrap(wrapped: WrappedKey, context: readonly string[]): Buffer {
    const master = this.keys.get(wrapped.masterKeyId);
    if (!master) {
      throw new Error(`Nenhuma chave mestra configurada abre a chave ${wrapped.masterKeyId}.`);
    }
    const key = open(master, wrapped.wrappedKey, context);
    if (key.length !== KEY_BYTES) throw new Error('A chave aberta tem tamanho inválido.');
    return key;
  }

  /** Cifra a mesma chave com a mestra atual, sem mexer nos dados que ela protege. */
  rewrap(wrapped: WrappedKey, context: readonly string[]): WrappedKey {
    return this.wrap(this.unwrap(wrapped, context), context);
  }
}
