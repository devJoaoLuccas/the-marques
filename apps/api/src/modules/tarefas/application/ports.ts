import type { Day } from '../domain/day.js';
import type { DaySettings, Plan } from '../domain/period.js';
import type { TaskCount } from '../domain/progress.js';
import type { RepeatRule } from '../domain/repeat.js';

export interface TaskContent {
  title: string;
  notes: string;
  projectId: string | null;
  /** Uma categoria ou uma subcategoria. */
  categoryId: string | null;
}

/** Liga a tarefa à repetição que a criou. O dia não muda se a pessoa levar a tarefa para outro. */
export interface Occurrence {
  seriesId: string;
  date: Day;
}

export interface Task extends TaskContent {
  id: string;
  plan: Plan;
  occurrence: Occurrence | null;
  repeat: RepeatRule | null;
  completedAt: Date | null;
  version: number;
  deletedAt: Date | null;
}

export type NewTask = TaskContent & Pick<Task, 'plan' | 'occurrence'>;
export type TaskChanges = Partial<NewTask & Pick<Task, 'completedAt' | 'deletedAt'>>;

/** Todas as listas, menos `trashed`, deixam de fora o que está na lixeira. */
export interface TaskStore {
  find(userId: string, id: string): Promise<Task | null>;
  between(userId: string, from: Day, to: Day): Promise<Task[]>;
  withoutDate(userId: string): Promise<Task[]>;
  openBefore(userId: string, day: Day): Promise<Task[]>;
  ofProject(userId: string, projectId: string): Promise<Task[]>;
  trashed(userId: string): Promise<Task[]>;
  openOn(userId: string, days: Day[]): Promise<Task[]>;
  /** Dias, a partir do informado, que têm alguma tarefa aberta. */
  openDaysFrom(userId: string, day: Day): Promise<Day[]>;
  createAll(userId: string, tasks: NewTask[], now: Date): Promise<string[]>;
  /** Toda mudança aumenta a versão. */
  update(userId: string, id: string, changes: TaskChanges): Promise<void>;
  /** Apaga as ocorrências abertas a partir do dia, menos uma, e devolve os dias delas. */
  removeOccurrences(userId: string, from: Occurrence, exceptId: string): Promise<Day[]>;
  /** Dias em que já há uma ocorrência concluída. */
  doneOccurrences(userId: string, from: Occurrence): Promise<Day[]>;
  /** A categoria de cada tarefa concluída no intervalo. O fim fica de fora. */
  doneBetween(userId: string, from: Date, before: Date): Promise<(string | null)[]>;
  /** As tarefas ainda abertas que foram planejadas para o intervalo. */
  openBetween(userId: string, from: Day, to: Day): Promise<Pick<Task, 'categoryId' | 'plan'>[]>;
  deleteTrashedBefore(date: Date): Promise<number>;
}

export interface Series extends TaskContent {
  id: string;
  userId: string;
  rule: RepeatRule;
  startsOn: Day;
  period: Plan['period'];
  time: string | null;
  generatedUntil: Day;
}

export interface SeriesStore {
  create(series: Omit<Series, 'id'>): Promise<string>;
  findActive(id: string): Promise<Series | null>;
  /** Repetições ativas que ainda não têm ocorrências até o dia. */
  behind(day: Day): Promise<{ id: string; userId: string }[]>;
  grownUntil(userId: string, id: string, day: Day): Promise<void>;
  end(userId: string, id: string, now: Date): Promise<void>;
}

export interface Project {
  id: string;
  name: string;
}

export interface ProjectStore {
  list(userId: string): Promise<Project[]>;
  find(userId: string, id: string): Promise<Project | null>;
  /** Uma repetição só conta até hoje: as próximas ocorrências não atrasam o andamento. */
  counts(userId: string, today: Day): Promise<Map<string, TaskCount>>;
  create(userId: string, name: string, now: Date): Promise<string>;
  rename(userId: string, id: string, name: string): Promise<void>;
  /** As tarefas continuam, sem projeto. */
  remove(userId: string, id: string): Promise<void>;
}

export interface Category {
  id: string;
  name: string;
  /** Preenchido quando é uma subcategoria. */
  parentId: string | null;
}

export interface CategoryStore {
  /** Todas, em ordem alfabética. */
  list(userId: string): Promise<Category[]>;
  find(userId: string, id: string): Promise<Category | null>;
  create(userId: string, category: Omit<Category, 'id'>, now: Date): Promise<string>;
  rename(userId: string, id: string, name: string): Promise<void>;
  /** As tarefas passam para a categoria de cima. Sem ela, ficam sem categoria. */
  remove(userId: string, category: Category): Promise<void>;
}

export interface LateReminder {
  key: string;
  title: string;
  body: string;
  dueAt: Date;
}

export interface LateReminders {
  /** Troca os lembretes dessas chaves. O que já foi enviado não é enviado de novo. */
  replace(userId: string, keys: string[], reminders: LateReminder[]): Promise<void>;
  clear(userId: string): Promise<void>;
}

export interface PersonDay extends DaySettings {
  /** Falso quando a pessoa tirou Tarefas do menu: ela não recebe avisos do módulo. */
  usesTasks: boolean;
}

export interface TarefasStores {
  tasks: TaskStore;
  series: SeriesStore;
  projects: ProjectStore;
  categories: CategoryStore;
  reminders: LateReminders;
  person(userId: string): Promise<PersonDay>;
}

export interface TarefasUnitOfWork {
  readonly stores: Omit<TarefasStores, 'reminders'>;
  /** As mudanças de uma mesma pessoa entram uma por vez, até o fim da transação. */
  transaction<T>(userId: string, work: (stores: TarefasStores) => Promise<T>): Promise<T>;
  deleteTrashedBefore(date: Date): Promise<number>;
}
