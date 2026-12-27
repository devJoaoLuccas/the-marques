import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadEnv } from './env.js';

const valid = {
  APP_URL: 'https://marques.exemplo/',
  DATABASE_URL: 'postgres://x',
  REDIS_URL: 'redis://x',
  MASTER_KEY: 'ab'.repeat(32),
  SMTP_URL: 'smtp://x',
  MAIL_FROM: 'x@exemplo.com',
  VAPID_PUBLIC_KEY: 'x',
  VAPID_PRIVATE_KEY: 'x',
  VAPID_SUBJECT: 'mailto:x@exemplo.com',
};

describe('loadEnv', () => {
  it('guarda só a origem do endereço do app', () => {
    expect(loadEnv(valid).APP_URL).toBe('https://marques.exemplo');
  });

  it('não inicia sem a chave mestra', () => {
    expect(() => loadEnv({ ...valid, MASTER_KEY: undefined })).toThrow(/MASTER_KEY/);
  });

  it('explica o formato da chave mestra sem mostrar o valor', () => {
    const load = () => loadEnv({ ...valid, MASTER_KEY: 'chave-secreta-errada' });
    expect(load).toThrow(/MASTER_KEY: precisa ter 64 caracteres/);
    expect(load).not.toThrow(/chave-secreta-errada/);
  });

  it('lê segredos de arquivo e trata arquivo vazio como ausente', () => {
    const folder = mkdtempSync(join(tmpdir(), 'marques-'));
    const write = (name: string, content: string) => {
      writeFileSync(join(folder, name), content);
      return join(folder, name);
    };
    const env = loadEnv({
      ...valid,
      MASTER_KEY: undefined,
      MASTER_KEY_FILE: write('chave', `${'cd'.repeat(32)}\n`),
      MASTER_KEY_PREVIOUS_FILE: write('anterior', '\n'),
    });
    expect(env.MASTER_KEY).toBe('cd'.repeat(32));
    expect(env.MASTER_KEY_PREVIOUS).toBeUndefined();
  });
});
