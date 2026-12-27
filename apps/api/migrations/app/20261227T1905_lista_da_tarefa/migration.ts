#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/66d181e24b0b7e4b4b2af8be17de131bd6bfa89c85c66b36fb33cac59ae8f61d/contract';
import startContract from '../../snapshots/66d181e24b0b7e4b4b2af8be17de131bd6bfa89c85c66b36fb33cac59ae8f61d/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/bfd5e91ad9f9966984d5e6f39436e5c56c8fb8bf0846b8cf374ec26e5f4180c5/contract';
import endContract from '../../snapshots/bfd5e91ad9f9966984d5e6f39436e5c56c8fb8bf0846b8cf374ec26e5f4180c5/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'task',
        column: col('items_enc', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'task_series',
        column: col('items_enc', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
