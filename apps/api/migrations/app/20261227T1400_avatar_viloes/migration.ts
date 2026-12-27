#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/4665df3d383794d8bb1d70f9927f0be91753a606d877174897db6b3c0533454b/contract';
import startContract from '../../snapshots/4665df3d383794d8bb1d70f9927f0be91753a606d877174897db6b3c0533454b/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/92b3c1d01fdb37045ffb33deadf8ebf5e4d957092ecfff7eed09860440ea1adf/contract';
import endContract from '../../snapshots/92b3c1d01fdb37045ffb33deadf8ebf5e4d957092ecfff7eed09860440ea1adf/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropCheckConstraint({
        schema: 'public',
        table: 'preference',
        constraint: 'preference_avatar_check_393a7470',
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'preference',
        constraint: 'preference_avatar_check_e16c126f',
        expression: sql`"avatar" IN ('batman', 'dick-grayson', 'tim-drake', 'jason-todd', 'damian-wayne', 'barbara-gordon', 'cassandra-cain', 'oraculo', 'alfred', 'azrael', 'comissario-gordon', 'coringa', 'arlequina', 'pinguim', 'charada', 'duas-caras', 'mulher-gato', 'hera-venenosa', 'bane', 'espantalho', 'senhor-frio', 'ras-al-ghul', 'talia-al-ghul', 'cara-de-barro')`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
