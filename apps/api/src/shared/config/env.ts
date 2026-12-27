import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { parseMasterKey } from '../crypto/master-keyring.js';

const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined);

const masterKey = z.string().superRefine((value, ctx) => {
  try {
    parseMasterKey(value);
  } catch {
    // A mensagem não repete o valor: ele é o segredo.
    ctx.addIssue({ code: 'custom', message: 'precisa ter 64 caracteres hexadecimais' });
  }
});

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_VERSION: z.string().default('dev'),
  APP_URL: z.url().transform((value) => new URL(value).origin),
  PORT: z.coerce.number().int().default(3000),
  WORKER_PORT: z.coerce.number().int().default(3001),
  TRUST_PROXY: z.string().default('loopback, linklocal, uniquelocal'),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  MASTER_KEY: masterKey,
  MASTER_KEY_PREVIOUS: masterKey.optional(),
  SMTP_URL: z.string().min(1),
  MAIL_FROM: z.string().min(1),
  VAPID_PUBLIC_KEY: z.string().min(1),
  VAPID_PRIVATE_KEY: z.string().min(1),
  VAPID_SUBJECT: z.string().min(1),
  PUSH_ALLOWED_HOSTS: z
    .string()
    .default(
      'fcm.googleapis.com,.push.services.mozilla.com,.push.apple.com,.notify.windows.com',
    )
    .transform((value) => value.split(',').map((host) => host.trim().toLowerCase())),
  GOOGLE_CLIENT_ID: optionalText,
  GOOGLE_CLIENT_SECRET: optionalText,
  GOOGLE_ISSUER: z.url().default('https://accounts.google.com'),
  BREACHED_PASSWORDS_URL: z.url().default('https://api.pwnedpasswords.com/range/'),
});

export type Env = z.output<typeof schema>;

const SECRET_FILES = [
  'MASTER_KEY',
  'MASTER_KEY_PREVIOUS',
  'DATABASE_URL',
  'REDIS_URL',
  'SMTP_URL',
  'VAPID_PRIVATE_KEY',
  'GOOGLE_CLIENT_SECRET',
];

/** Lê `NOME_FILE` quando existir, para os segredos ficarem em arquivo e fora do ambiente. */
function resolveSecretFiles(source: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const resolved = { ...source };
  for (const name of SECRET_FILES) {
    const path = source[`${name}_FILE`];
    if (!path) continue;
    const content = readFileSync(path, 'utf8').trim();
    resolved[name] = content === '' ? undefined : content;
  }
  return resolved;
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = schema.safeParse(resolveSecretFiles(source));
  if (result.success) return result.data;
  const problems = result.error.issues.map((issue) => `- ${issue.path.join('.')}: ${issue.message}`);
  throw new Error(`Configuração inválida:\n${problems.join('\n')}`);
}
