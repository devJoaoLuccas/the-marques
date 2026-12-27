#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/66d181e24b0b7e4b4b2af8be17de131bd6bfa89c85c66b36fb33cac59ae8f61d/contract';
import endContract from '../../snapshots/66d181e24b0b7e4b4b2af8be17de131bd6bfa89c85c66b36fb33cac59ae8f61d/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/963d0c0c6dc24c1a81dbe2352145f947a4304884b1ceb0a1da3c3e5b02d2f2ee/contract';
import startContract from '../../snapshots/963d0c0c6dc24c1a81dbe2352145f947a4304884b1ceb0a1da3c3e5b02d2f2ee/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'task_category',
        column: col('icon', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'task_category',
        constraint: 'task_category_icon_check_c2af4d66',
        expression: sql`"icon" IN ('casa', 'carro', 'pessoal', 'trabalho', 'financeiro', 'casal', 'saude', 'estudos', 'compras', 'lazer', 'viagem', 'alimentacao')`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
