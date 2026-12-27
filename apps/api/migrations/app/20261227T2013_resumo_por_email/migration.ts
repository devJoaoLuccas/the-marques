#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/bfd5e91ad9f9966984d5e6f39436e5c56c8fb8bf0846b8cf374ec26e5f4180c5/contract';
import startContract from '../../snapshots/bfd5e91ad9f9966984d5e6f39436e5c56c8fb8bf0846b8cf374ec26e5f4180c5/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/ea1e0c8bd0f0bc7dd683891c4fd725dc03f2852d08fb0d0c8fd5a6b1408c2827/contract';
import endContract from '../../snapshots/ea1e0c8bd0f0bc7dd683891c4fd725dc03f2852d08fb0d0c8fd5a6b1408c2827/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'preference',
        column: col('digest_day', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'preference',
        column: col('email_digest', 'bool', {
          notNull: true,
          default: lit(true),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
