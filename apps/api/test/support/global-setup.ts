import { execFileSync } from 'node:child_process';
import { Client } from 'pg';
import { databaseUrl, services, TEMPLATE_DATABASE } from './services.js';

/** Aplica as migrações de verdade em um banco modelo. Cada arquivo de teste copia esse banco. */
export async function setup() {
  const client = new Client({ connectionString: services.database });
  await client.connect();
  const { rows } = await client.query<{ datname: string }>(
    "SELECT datname FROM pg_database WHERE datname LIKE 'marques_test_%'",
  );
  for (const { datname } of rows) await client.query(`DROP DATABASE "${datname}" WITH (FORCE)`);
  await client.query(`CREATE DATABASE ${TEMPLATE_DATABASE}`);
  await client.end();
  execFileSync('npx', ['prisma', 'db', 'migrate', '--yes', '--no-color'], {
    env: { ...process.env, DATABASE_URL: databaseUrl(TEMPLATE_DATABASE), CI: 'true' },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
}
