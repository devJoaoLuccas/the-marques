import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const VERSION = 'v1';
const IV_BYTES = 12;
const TAG_BYTES = 16;
export const KEY_BYTES = 32;

export class DecryptionError extends Error {
  constructor() {
    super('O dado cifrado não pôde ser aberto.');
    this.name = 'DecryptionError';
  }
}

/** JSON separa os itens sem ambiguidade: ["ab","c"] nunca se confunde com ["a","bc"]. */
const associatedData = (context: readonly string[]) =>
  Buffer.from(JSON.stringify([VERSION, ...context]), 'utf8');

/** Cifra com AES-256-GCM. O contexto não é secreto, mas precisa ser igual na abertura. */
export function seal(key: Buffer, plaintext: Buffer, context: readonly string[]): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES });
  cipher.setAAD(associatedData(context));
  const body = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return `${VERSION}.${Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url')}`;
}

export function open(key: Buffer, sealed: string, context: readonly string[]): Buffer {
  const [version, encoded] = sealed.split('.');
  if (version !== VERSION || !encoded) throw new DecryptionError();
  const data = Buffer.from(encoded, 'base64url');
  if (data.length < IV_BYTES + TAG_BYTES) throw new DecryptionError();
  try {
    const decipher = createDecipheriv(ALGORITHM, key, data.subarray(0, IV_BYTES), {
      authTagLength: TAG_BYTES,
    });
    decipher.setAAD(associatedData(context));
    decipher.setAuthTag(data.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
    return Buffer.concat([decipher.update(data.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]);
  } catch {
    throw new DecryptionError();
  }
}
