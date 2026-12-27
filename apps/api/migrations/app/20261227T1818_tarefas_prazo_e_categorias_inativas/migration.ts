#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/963d0c0c6dc24c1a81dbe2352145f947a4304884b1ceb0a1da3c3e5b02d2f2ee/contract';
import endContract from '../../snapshots/963d0c0c6dc24c1a81dbe2352145f947a4304884b1ceb0a1da3c3e5b02d2f2ee/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/9c352f870afd4aeb195b378a252108cf292684bacab93d2412ac0fdb0a82d3c8/contract';
import startContract from '../../snapshots/9c352f870afd4aeb195b378a252108cf292684bacab93d2412ac0fdb0a82d3c8/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'task',
        column: col('due_date', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'task_category',
        column: col('active', 'bool', {
          notNull: true,
          default: lit(true),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'task_series',
        column: col('due_after', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.createIndex({
        schema: 'public',
        table: 'task',
        index: 'task_user_id_due_date_idx_76ac0b33',
        columns: ['user_id', 'due_date'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
