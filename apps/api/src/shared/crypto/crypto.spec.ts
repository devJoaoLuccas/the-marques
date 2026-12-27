import { randomBytes } from 'node:crypto';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DecryptionError, open, seal } from './envelope.js';
import { AccountFieldCipher } from './field-cipher.js';
import { LookupHasher } from './lookup-hasher.js';
import { MasterKeyring, parseMasterKey } from './master-keyring.js';

const hexKey = () => randomBytes(32).toString('hex');
const at = { table: 'user', column: 'name_enc', recordId: '1' };

describe('envelope', () => {
  const key = randomBytes(32);

  it('devolve qualquer texto como entrou', () => {
    void fc.assert(
      fc.property(fc.string({ unit: 'binary' }), fc.array(fc.string()), (text, context) => {
        const plain = Buffer.from(text, 'utf8');
        expect(open(key, seal(key, plain, context), context)).toEqual(plain);
      }),
    );
  });

  it('cifra o mesmo texto de um jeito diferente a cada vez', () => {
    const plain = Buffer.from('igual');
    expect(seal(key, plain, [])).not.toBe(seal(key, plain, []));
  });

  it('recusa qualquer byte alterado', () => {
    const sealed = seal(key, Buffer.from('saldo: 10'), ['a']);
    const bytes = Buffer.from(sealed.slice(3), 'base64url');
    for (let i = 0; i < bytes.length; i += 1) {
      const changed = Buffer.from(bytes);
      changed[i] = (changed[i] ?? 0) ^ 1;
      expect(() => open(key, `v1.${changed.toString('base64url')}`, ['a'])).toThrow(
        DecryptionError,
      );
    }
  });

  it.each(['', 'v1.', 'v2.AAAA', 'texto puro', 'v1.AAAA'])('recusa o formato %j', (value) => {
    expect(() => open(key, value, [])).toThrow(DecryptionError);
  });

  it('não confunde contextos parecidos', () => {
    const sealed = seal(key, Buffer.from('x'), ['ab', 'c']);
    expect(() => open(key, sealed, ['a', 'bc'])).toThrow(DecryptionError);
  });
});

describe('AccountFieldCipher', () => {
  const key = randomBytes(32);
  const cipher = new AccountFieldCipher('ana', key);
  const sealed = cipher.encrypt('segredo', at);

  it.each([
    ['conta', new AccountFieldCipher('bia', key), at],
    ['chave', new AccountFieldCipher('ana', randomBytes(32)), at],
    ['tabela', cipher, { ...at, table: 'session' }],
    ['coluna', cipher, { ...at, column: 'email_enc' }],
    ['registro', cipher, { ...at, recordId: '2' }],
  ])('não abre o dado em outra %s', (_, other, location) => {
    expect(() => other.decrypt(sealed, location)).toThrow(DecryptionError);
  });
});

describe('MasterKeyring', () => {
  it.each(['', 'a'.repeat(63), 'a'.repeat(65), 'g'.repeat(64)])('recusa a chave %j', (value) => {
    expect(() => parseMasterKey(value)).toThrow(/64 caracteres/);
  });

  it('abre com a chave anterior e regrava com a atual', () => {
    const [oldKey, newKey] = [hexKey(), hexKey()];
    const accountKey = randomBytes(32);
    const wrapped = new MasterKeyring(oldKey).wrap(accountKey, ['ana']);
    const rewrapped = new MasterKeyring(newKey, oldKey).rewrap(wrapped, ['ana']);
    expect(new MasterKeyring(newKey).unwrap(rewrapped, ['ana'])).toEqual(accountKey);
    expect(() => new MasterKeyring(newKey).unwrap(wrapped, ['ana'])).toThrow(/Nenhuma chave/);
  });
});

describe('LookupHasher', () => {
  it('é estável, depende da chave e separa os escopos', () => {
    const [a, b] = [new LookupHasher(randomBytes(32)), new LookupHasher(randomBytes(32))];
    expect(a.hash('email', 'x')).toBe(a.hash('email', 'x'));
    expect(a.hash('email', 'x')).not.toBe(b.hash('email', 'x'));
    expect(a.hash('email', 'x')).not.toBe(a.hash('throttle', 'x'));
  });
});
