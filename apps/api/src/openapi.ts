import 'reflect-metadata';
import { writeFile } from 'node:fs/promises';
import { createApp } from './create-app.js';
import { loadEnv } from './shared/config/env.js';
import { buildOpenApiDocument } from './shared/http/openapi-document.js';

// Valores de mentira: gerar o contrato não acessa banco, fila nem e-mail.
const env = loadEnv({
  NODE_ENV: 'test',
  APP_URL: 'http://localhost',
  DATABASE_URL: 'postgres://ninguem@127.0.0.1:1/nada',
  REDIS_URL: 'redis://127.0.0.1:1',
  MASTER_KEY: '0'.repeat(64),
  SMTP_URL: 'smtp://127.0.0.1:1',
  MAIL_FROM: 'nada@localhost',
  VAPID_PUBLIC_KEY: 'nada',
  VAPID_PRIVATE_KEY: 'nada',
  VAPID_SUBJECT: 'mailto:nada@localhost',
});
const app = await createApp({ env });
await app.init();
const target = new URL('../openapi.json', import.meta.url);
await writeFile(target, `${JSON.stringify(buildOpenApiDocument(app), null, 2)}\n`);
console.log('Contrato gravado em apps/api/openapi.json');
process.exit(0);
