#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/40c6e475f1bfad0441925f7cd5205a29400ecb60bf57309f308d2a98a4e89ae7/contract';
import startContract from '../../snapshots/40c6e475f1bfad0441925f7cd5205a29400ecb60bf57309f308d2a98a4e89ae7/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/9c352f870afd4aeb195b378a252108cf292684bacab93d2412ac0fdb0a82d3c8/contract';
import endContract from '../../snapshots/9c352f870afd4aeb195b378a252108cf292684bacab93d2412ac0fdb0a82d3c8/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'task_category',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name_enc', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('parent_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'task',
        column: col('category_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'task_series',
        column: col('category_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'task_category',
        constraint: 'task_category_user_id_id_key',
        columns: ['user_id', 'id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'task',
        index: 'task_user_id_category_id_idx_abf9a378',
        columns: ['user_id', 'category_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'task',
        index: 'task_user_id_completed_at_idx_44db5cf2',
        columns: ['user_id', 'completed_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'task_category',
        index: 'task_category_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'task_category',
        index: 'task_category_user_id_parent_id_idx_4a996a4e',
        columns: ['user_id', 'parent_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'task_series',
        index: 'task_series_user_id_category_id_idx_abf9a378',
        columns: ['user_id', 'category_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'task_category',
        foreignKey: {
          name: 'task_category_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'user', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'task_category',
        foreignKey: {
          name: 'task_category_user_id_parent_id_fkey',
          columns: ['user_id', 'parent_id'],
          references: { schema: 'public', table: 'task_category', columns: ['user_id', 'id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'task',
        foreignKey: {
          name: 'task_user_id_category_id_fkey',
          columns: ['user_id', 'category_id'],
          references: { schema: 'public', table: 'task_category', columns: ['user_id', 'id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'task_series',
        foreignKey: {
          name: 'task_series_user_id_category_id_fkey',
          columns: ['user_id', 'category_id'],
          references: { schema: 'public', table: 'task_category', columns: ['user_id', 'id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
