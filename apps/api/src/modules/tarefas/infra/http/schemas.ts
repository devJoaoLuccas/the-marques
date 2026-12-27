import { z } from 'zod';
import { dateTime } from '../../../../shared/http/schemas.js';
import { CATEGORY_ICONS } from '../../domain/category-icon.js';
import { addDays } from '../../domain/day.js';
import { PERIODS } from '../../domain/period.js';
import { FREQUENCIES } from '../../domain/repeat.js';

/** Cabe um mês inteiro com as semanas das pontas. */
const LONGEST_RANGE_DAYS = 62;
const LONGEST_METRICS_DAYS = 366;

const day = z.iso
  .date('Escolha um dia válido.')
  .refine((value) => value >= '2000-01-01' && value <= '2100-12-31', 'Escolha um dia válido.');
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use um horário como 14:30.');
const title = z
  .string()
  .trim()
  .min(1, 'Digite o que precisa ser feito.')
  .max(200, 'Use no máximo 200 caracteres.');
const notes = z.string().trim().max(5_000, 'Use no máximo 5.000 caracteres.');
const projectName = z
  .string()
  .trim()
  .min(1, 'Digite o nome do projeto.')
  .max(80, 'Use no máximo 80 caracteres.');
const categoryName = z
  .string()
  .trim()
  .min(1, 'Digite o nome da categoria.')
  .max(60, 'Use no máximo 60 caracteres.');
const categoryIcon = z.enum(CATEGORY_ICONS, 'Escolha um dos ícones da lista.').nullable();
const version = z.number().int().positive();
const scope = z.enum(['one', 'following']);

const repeat = z
  .object({
    frequency: z.enum(FREQUENCIES),
    weekdays: z.array(z.number().int().min(1).max(7)).max(7),
  })
  .refine(({ frequency, weekdays }) => frequency !== 'weekly' || weekdays.length > 0, {
    path: ['weekdays'],
    error: 'Escolha pelo menos um dia da semana.',
  })
  .meta({ id: 'RepeatRule' });

const plan = {
  date: day.nullable(),
  period: z.enum(PERIODS).nullable(),
  time: time.nullable(),
};
const needsDate = {
  check: (p: { date: string | null; period: string | null; time: string | null }) =>
    p.date !== null || (p.period === null && p.time === null),
  problem: { path: ['date'], error: 'Escolha o dia para definir período ou horário.' },
};

const itemText = z
  .string()
  .trim()
  .min(1, 'Digite o nome do item.')
  .max(200, 'Use no máximo 200 caracteres.');
const itemShape = { text: z.string(), quantity: z.string(), done: z.boolean() };
/** O id fica com a API: ela cria o dos itens que chegam sem ele. */
const items = z
  .array(
    z
      .object({
        id: z.uuid('Item inválido.').optional(),
        text: itemText,
        quantity: z.string().trim().max(30, 'Use no máximo 30 caracteres.').default(''),
        done: z.boolean().default(false),
      })
      .meta({ id: 'ChecklistItemInput' }),
  )
  .max(100, 'Use no máximo 100 itens.');

const taskFields = {
  title,
  notes: notes.default(''),
  items: items.default([]),
  projectId: z.uuid('Projeto inválido.').nullable().default(null),
  categoryId: z.uuid('Categoria inválida.').nullable().default(null),
  date: plan.date.default(null),
  period: plan.period.default(null),
  time: plan.time.default(null),
  /** Sem ele, o prazo é o dia planejado. */
  dueDate: day.nullable().default(null),
  repeat: repeat.nullable().default(null),
};
export const createTaskBody = z
  .object(taskFields)
  .refine(needsDate.check, needsDate.problem)
  .meta({ id: 'CreateTaskBody' });
export const editTaskBody = z
  .object({ ...taskFields, version, scope: scope.default('one') })
  .refine(needsDate.check, needsDate.problem)
  .meta({ id: 'EditTaskBody' });
export const planTaskBody = z
  .object({ ...plan, version })
  .refine(needsDate.check, needsDate.problem)
  .meta({ id: 'PlanTaskBody' });
export const checkItemBody = z.object({ done: z.boolean() }).meta({ id: 'CheckItemBody' });
export const projectBody = z.object({ name: projectName }).meta({ id: 'ProjectBody' });

export const createCategoryBody = z
  .object({
    name: categoryName,
    parentId: z.uuid('Categoria inválida.').nullable().default(null),
    icon: categoryIcon.default(null),
  })
  .meta({ id: 'CreateCategoryBody' });
export const editCategoryBody = z
  .object({ name: categoryName, icon: categoryIcon.optional() })
  .meta({ id: 'EditCategoryBody' });

const rangeUpTo = (days: number) =>
  z
    .object({ from: day, to: day })
    .refine(({ from, to }) => from <= to && to <= addDays(from, days - 1), {
      path: ['to'],
      error: `Peça no máximo ${days} dias por vez.`,
    });
export const rangeQuery = rangeUpTo(LONGEST_RANGE_DAYS);
export const metricsQuery = rangeUpTo(LONGEST_METRICS_DAYS);
export const scopeQuery = z.object({ scope: scope.default('one') });

const taskShape = {
  id: z.string(),
  title: z.string(),
  notes: z.string(),
  items: z.array(z.object({ id: z.string(), ...itemShape }).meta({ id: 'ChecklistItem' })),
  projectId: z.string().nullable(),
  categoryId: z.string().nullable(),
  date: z.string().nullable(),
  period: z.enum(PERIODS).nullable(),
  time: z.string().nullable(),
  dueDate: z.string().nullable(),
  repeat: repeat.nullable(),
  completedAt: dateTime.nullable(),
  lateAt: dateTime.nullable(),
  version: z.number().int(),
};
export const taskResponse = z.object(taskShape).meta({ id: 'Task' });
export const tasksResponse = z.array(taskResponse).meta({ id: 'Tasks' });
export const trashResponse = z
  .array(z.object({ ...taskShape, deletedAt: dateTime }).meta({ id: 'TrashedTask' }))
  .meta({ id: 'TrashedTasks' });

const projectShape = {
  id: z.string(),
  name: z.string(),
  done: z.number().int(),
  total: z.number().int(),
  progress: z.number().int(),
};
export const projectResponse = z.object(projectShape).meta({ id: 'Project' });
export const projectsResponse = z.array(projectResponse).meta({ id: 'Projects' });
export const projectDetailResponse = z
  .object({ ...projectShape, tasks: z.array(taskResponse) })
  .meta({ id: 'ProjectDetail' });

const named = { id: z.string(), name: z.string() };
export const categoryResponse = z.object(named).meta({ id: 'CategoryName' });
const categoryShape = {
  ...named,
  icon: categoryIcon,
  active: z.boolean(),
  open: z.number().int(),
  done: z.number().int(),
  /** Falso quando há tarefas: ela só pode ser inativada. */
  canDelete: z.boolean(),
};
export const categoriesResponse = z
  .array(
    z
      .object({
        ...categoryShape,
        subcategories: z.array(z.object(categoryShape).meta({ id: 'Subcategory' })),
      })
      .meta({ id: 'Category' }),
  )
  .meta({ id: 'Categories' });

const tally = { done: z.number().int(), late: z.number().int() };
const metricRow = { id: z.string().nullable(), name: z.string().nullable(), ...tally };
export const metricsResponse = z
  .object({
    ...tally,
    categories: z.array(
      z
        .object({
          ...metricRow,
          subcategories: z.array(z.object(metricRow).meta({ id: 'MetricRow' })),
        })
        .meta({ id: 'CategoryMetric' }),
    ),
  })
  .meta({ id: 'CategoryMetrics' });

export type CreateTaskBody = z.output<typeof createTaskBody>;
export type EditTaskBody = z.output<typeof editTaskBody>;
export type PlanTaskBody = z.output<typeof planTaskBody>;
export type CheckItemBody = z.output<typeof checkItemBody>;
export type ProjectBody = z.output<typeof projectBody>;
export type CreateCategoryBody = z.output<typeof createCategoryBody>;
export type EditCategoryBody = z.output<typeof editCategoryBody>;
export type CategoryResponse = z.output<typeof categoryResponse>;
export type CategoriesResponse = z.output<typeof categoriesResponse>;
export type MetricsResponse = z.output<typeof metricsResponse>;
export type RangeQuery = z.output<typeof rangeQuery>;
export type ScopeQuery = z.output<typeof scopeQuery>;
export type TaskResponse = z.output<typeof taskResponse>;
export type TrashResponse = z.output<typeof trashResponse>;
export type ProjectResponse = z.output<typeof projectResponse>;
export type ProjectDetailResponse = z.output<typeof projectDetailResponse>;
