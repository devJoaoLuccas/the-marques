#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/4665df3d383794d8bb1d70f9927f0be91753a606d877174897db6b3c0533454b/contract';
import endContract from '../../snapshots/4665df3d383794d8bb1d70f9927f0be91753a606d877174897db6b3c0533454b/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/ab0a9fe027cd478a888eb893430bf4d4b7f965ddb3ca9aad15cb497c95098620/contract';
import startContract from '../../snapshots/ab0a9fe027cd478a888eb893430bf4d4b7f965ddb3ca9aad15cb497c95098620/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'preference',
        column: col('avatar', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'preference',
        constraint: 'preference_avatar_check_393a7470',
        expression: sql`"avatar" IN ('batman', 'dick-grayson', 'tim-drake', 'jason-todd', 'damian-wayne', 'barbara-gordon', 'cassandra-cain', 'oraculo', 'alfred', 'azrael', 'comissario-gordon')`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
