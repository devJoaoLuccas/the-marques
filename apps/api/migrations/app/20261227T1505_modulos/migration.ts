#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/f66669cce4e81b80f9190798063dc4a322a3e170e025dd3319a9dc05f2abc2ec/contract';
import endContract from '../../snapshots/f66669cce4e81b80f9190798063dc4a322a3e170e025dd3319a9dc05f2abc2ec/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/f7295d774ed7b4960de388e0f9eff35a83ec71020485f5247779fc395cb81cf7/contract';
import startContract from '../../snapshots/f7295d774ed7b4960de388e0f9eff35a83ec71020485f5247779fc395cb81cf7/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'preference',
        column: col('modules', 'text[]', {
          notNull: true,
          default: lit([]),
          codecRef: { codecId: 'pg/text@1', many: true },
        }),
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'preference',
        constraint: 'preference_modules_elem_not_null_749d77ec',
        expression: sql`array_position("modules", NULL) IS NULL`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
