#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/92b3c1d01fdb37045ffb33deadf8ebf5e4d957092ecfff7eed09860440ea1adf/contract';
import startContract from '../../snapshots/92b3c1d01fdb37045ffb33deadf8ebf5e4d957092ecfff7eed09860440ea1adf/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/f7295d774ed7b4960de388e0f9eff35a83ec71020485f5247779fc395cb81cf7/contract';
import endContract from '../../snapshots/f7295d774ed7b4960de388e0f9eff35a83ec71020485f5247779fc395cb81cf7/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'preference',
        column: col('avatar_answered', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
