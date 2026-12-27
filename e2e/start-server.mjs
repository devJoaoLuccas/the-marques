// Sobe a API e o worker já compilados, com um banco novo só para os testes de ponta a ponta.
import { execFileSync, spawn } from 'node:child_process';
import { createECDH, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';

const api = new URL('../apps/api/', import.meta.url);
const { Client } = createRequire(api)('pg');

const base = process.env.TEST_DATABASE_URL ?? 'postgres://marques:marques@localhost:5432/marques';
const database = new URL(base);
database.pathname = '/marques_e2e';

const admin = new Client({ connectionString: base });
await admin.connect();
await admin.query('DROP DATABASE IF EXISTS marques_e2e WITH (FORCE)');
await admin.query('CREATE DATABASE marques_e2e');
await admin.end();

const vapid = createECDH('prime256v1');
vapid.generateKeys();
const env = {
  ...process.env,
  NODE_ENV: 'production',
  DATABASE_URL: database.toString(),
  REDIS_URL: `${process.env.TEST_REDIS_URL ?? 'redis://localhost:6379'}/0`,
  SMTP_URL: process.env.TEST_SMTP_URL ?? 'smtp://localhost:1025',
  MAIL_FROM: 'The Marques <avisos@marques.teste>',
  MASTER_KEY: randomBytes(32).toString('hex'),
  VAPID_PUBLIC_KEY: vapid.getPublicKey('base64url'),
  VAPID_PRIVATE_KEY: vapid.getPrivateKey('base64url'),
  VAPID_SUBJECT: 'mailto:avisos@marques.teste',
  WORKER_PORT: '3101',
  // Só para o botão aparecer. O fluxo completo é testado na API com um Google simulado.
  GOOGLE_CLIENT_ID: 'teste',
  GOOGLE_CLIENT_SECRET: 'teste',
  // Endereço que recusa na hora: os testes não dependem de um serviço da internet.
  BREACHED_PASSWORDS_URL: 'http://127.0.0.1:9/',
};
execFileSync('npx', ['prisma', 'db', 'migrate', '--yes'], { cwd: api, env, stdio: 'ignore' });

const children = ['dist/main.js', 'dist/worker.js'].map((file) =>
  spawn('node', [file], { cwd: api, env, stdio: ['ignore', 'ignore', 'inherit'] }),
);
const stop = () => {
  for (const child of children) child.kill('SIGTERM');
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
for (const child of children) child.on('exit', (code) => code && process.exit(code));
