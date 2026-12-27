import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from './contract.d.ts';
import contractJson from './contract.json' with { type: 'json' };

const contract = contractFromJson<Contract>(contractJson);

export function createDb(url: string, options: { maxConnections?: number } = {}) {
  return postgres({
    contract,
    url,
    poolOptions: { max: options.maxConnections ?? 10, connectionTimeoutMillis: 5_000 },
  });
}

export type Db = ReturnType<typeof createDb>;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
/** Aceita tanto o cliente quanto uma transação aberta. */
export type DbSession = Pick<Tx, 'orm' | 'sql' | 'raw' | 'query' | 'execute'>;
