#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/40c6e475f1bfad0441925f7cd5205a29400ecb60bf57309f308d2a98a4e89ae7/contract';
import endContract from '../../snapshots/40c6e475f1bfad0441925f7cd5205a29400ecb60bf57309f308d2a98a4e89ae7/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/f66669cce4e81b80f9190798063dc4a322a3e170e025dd3319a9dc05f2abc2ec/contract';
import startContract from '../../snapshots/f66669cce4e81b80f9190798063dc4a322a3e170e025dd3319a9dc05f2abc2ec/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'project',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name_enc', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'task',
        columns: [
          col('completed_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('deleted_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('notes_enc', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('occurrence_date', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('period', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('planned_date', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('project_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('series_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('time', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('title_enc', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('version', 'int4', {
            notNull: true,
            default: lit(1),
            codecRef: { codecId: 'pg/int4@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'task_period_check_04282ff9',
            sql`"period" IN ('morning', 'afternoon', 'evening')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'task_series',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('ended_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('frequency', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('generated_until', 'date', {
            notNull: true,
            codecRef: { codecId: 'pg/date-string@1' },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('notes_enc', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('period', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('project_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('starts_on', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('time', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('title_enc', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('user_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('weekdays', 'int4[]', {
            notNull: true,
            default: lit([]),
            codecRef: { codecId: 'pg/int4@1', many: true },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'task_series_frequency_check_4c6220f7',
            sql`"frequency" IN ('daily', 'weekly', 'monthly')`,
          ),
          checkExpression(
            'task_series_period_check_04282ff9',
            sql`"period" IN ('morning', 'afternoon', 'evening')`,
          ),
          checkExpression(
            'task_series_weekdays_elem_not_null_08b1e3ec',
            sql`array_position("weekdays", NULL) IS NULL`,
          ),
        ],
      }),
      this.addColumn({
        schema: 'public',
        table: 'preference',
        column: col('afternoon_end', 'text', {
          notNull: true,
          default: lit('18:00'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'preference',
        column: col('morning_end', 'text', {
          notNull: true,
          default: lit('12:00'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'project',
        constraint: 'project_user_id_id_key',
        columns: ['user_id', 'id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'task',
        constraint: 'task_series_id_occurrence_date_key',
        columns: ['series_id', 'occurrence_date'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'task_series',
        constraint: 'task_series_user_id_id_key',
        columns: ['user_id', 'id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'project',
        index: 'project_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'task',
        index: 'task_deleted_at_idx_4179a3b2',
        columns: ['deleted_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'task',
        index: 'task_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'task',
        index: 'task_user_id_planned_date_idx_17e22abc',
        columns: ['user_id', 'planned_date'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'task',
        index: 'task_user_id_project_id_idx_3b33055b',
        columns: ['user_id', 'project_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'task',
        index: 'task_user_id_series_id_idx_2dc4934f',
        columns: ['user_id', 'series_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'task_series',
        index: 'task_series_ended_at_generated_until_idx_30b9d33e',
        columns: ['ended_at', 'generated_until'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'task_series',
        index: 'task_series_user_id_idx_6c952402',
        columns: ['user_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'task_series',
        index: 'task_series_user_id_project_id_idx_3b33055b',
        columns: ['user_id', 'project_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'project',
        foreignKey: {
          name: 'project_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'user', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'task',
        foreignKey: {
          name: 'task_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'user', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'task',
        foreignKey: {
          name: 'task_user_id_project_id_fkey',
          columns: ['user_id', 'project_id'],
          references: { schema: 'public', table: 'project', columns: ['user_id', 'id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'task',
        foreignKey: {
          name: 'task_user_id_series_id_fkey',
          columns: ['user_id', 'series_id'],
          references: { schema: 'public', table: 'task_series', columns: ['user_id', 'id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'task_series',
        foreignKey: {
          name: 'task_series_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'user', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'task_series',
        foreignKey: {
          name: 'task_series_user_id_project_id_fkey',
          columns: ['user_id', 'project_id'],
          references: { schema: 'public', table: 'project', columns: ['user_id', 'id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
