import { existsSync } from 'node:fs';
import { defineConfig as ormConfig } from '@prisma/orm-postgres/config';
import { definePrismaConfig } from 'prisma/config';

const localEnv = '../../.env';
if (existsSync(localEnv)) process.loadEnvFile(localEnv);
const connection = process.env['DATABASE_URL'];

export default definePrismaConfig({
  orm: ormConfig({
    contract: './src/prisma/contract.prisma',
    ...(connection ? { db: { connection } } : {}),
  }),
});
