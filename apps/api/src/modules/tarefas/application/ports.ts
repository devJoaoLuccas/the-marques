import type { MailMessage } from '../../../shared/mail/mailer.js';
import type { CategoryIcon } from '../domain/category-icon.js';
import type { ChecklistItem } from '../domain/checklist.js';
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
  /** Vazia quando a tarefa não tem lista. */
  items: ChecklistItem[];
}

/** Liga a tarefa à repetição que a criou. O dia não muda se a pessoa levar a tarefa para outro. */
export interface Occurrence {
  seriesId: string;
  date: Day;
}

export interface Task extends TaskContent {
  id: string;
  plan: Plan;
  /** O prazo escolhido. Sem ele, o prazo é o dia planejado. */
  dueDate: Day | null;
  occurrence: Occurrence | null;
  repeat: RepeatRule | null;
  completedAt: Date | null;
  version: number;
  deletedAt: Date | null;
}

export type NewTask = TaskContent & Pick<Task, 'plan' | 'dueDate' | 'occurrence'>;
export type TaskChanges = Partial<NewTask & Pick<Task, 'completedAt' | 'deletedAt'>>;

export interface CategoryDeadline {
  categoryId: string | null;
  deadline: Day;
}

/** Todas as listas, menos `trashed`, deixam de fora o que está na lixeira. */
export interface TaskStore {
  find(userId: string, id: string): Promise<Task | null>;
  between(userId: string, from: Day, to: Day): Promise<Task[]>;
  /** As planejadas para esses dias e as abertas com o prazo neles. */
  inCalendar(userId: string, from: Day, to: Day): Promise<Task[]>;
  withoutDate(userId: string): Promise<Task[]>;
  /** Abertas com o prazo escolhido nesses dias, na ordem do prazo. */
  dueBetween(userId: string, from: Day, to: Day): Promise<Task[]>;
  /** Abertas de dias anteriores ou com o prazo até hoje, menos as planejadas para hoje. */
  pending(userId: string, today: Day): Promise<Task[]>;
  ofProject(userId: string, projectId: string): Promise<Task[]>;
  trashed(userId: string): Promise<Task[]>;
  openDueOn(userId: string, deadlines: Day[]): Promise<Task[]>;
  /** Prazos, a partir do dia informado, que têm alguma tarefa aberta. */
  openDeadlinesFrom(userId: string, day: Day): Promise<Day[]>;
  createAll(userId: string, tasks: NewTask[], now: Date): Promise<string[]>;
  /** Toda mudança aumenta a versão. */
  update(userId: string, id: string, changes: TaskChanges): Promise<void>;
  /** Apaga as ocorrências abertas a partir do dia, menos uma, e devolve os prazos delas. */
  removeOccurrences(userId: string, from: Occurrence, exceptId: string): Promise<Day[]>;
  /** Dias em que já há uma ocorrência concluída. */
  doneOccurrences(userId: string, from: Occurrence): Promise<Day[]>;
  /** A categoria de cada tarefa concluída no intervalo. O fim fica de fora. */
  doneBetween(userId: string, from: Date, before: Date): Promise<(string | null)[]>;
  /** As tarefas ainda abertas com o prazo no intervalo. */
  openDueBetween(userId: string, from: Day, to: Day): Promise<CategoryDeadline[]>;
  deleteTrashedBefore(date: Date): Promise<number>;
}

export interface Series extends TaskContent {
  id: string;
  userId: string;
  rule: RepeatRule;
  startsOn: Day;
  period: Plan['period'];
  time: string | null;
  /** Dias entre cada ocorrência e o prazo dela. */
  dueAfter: number | null;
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
  icon: CategoryIcon | null;
  /** Inativa, ela não recebe tarefas novas e continua no histórico. */
  active: boolean;
}

export type NewCategory = Pick<Category, 'name' | 'parentId' | 'icon'>;
/** Sem `icon`, o ícone atual continua. */
export type CategoryChange = Pick<Category, 'name'> & { icon?: CategoryIcon | null | undefined };

export interface CategoryUse {
  /** Uma repetição só conta até hoje, como no andamento dos projetos. */
  open: number;
  done: number;
  /** Todas as tarefas fora da lixeira, com as próximas repetições. */
  linked: number;
}

export interface CategoryStore {
  /** Todas, em ordem alfabética. */
  list(userId: string): Promise<Category[]>;
  find(userId: string, id: string): Promise<Category | null>;
  create(userId: string, category: NewCategory, now: Date): Promise<string>;
  edit(userId: string, id: string, change: CategoryChange): Promise<void>;
  setActive(userId: string, id: string, active: boolean): Promise<void>;
  /** As tarefas de cada categoria, sem somar as das subcategorias. */
  uses(userId: string, today: Day): Promise<Map<string, CategoryUse>>;
  /** Leva as subcategorias junto. Só tarefas da lixeira ainda podem apontar para ela. */
  remove(userId: string, category: Category): Promise<void>;
}

export interface PrintedChecklist {
  title: string;
  /** O que aparece abaixo do título, como o prazo. */
  facts: { name: string; value: string }[];
  items: Pick<ChecklistItem, 'text' | 'quantity' | 'done'>[];
}

export interface ChecklistPrinter {
  /** Devolve o PDF pronto. */
  print(list: PrintedChecklist): Promise<Buffer>;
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

export interface DigestStores {
  tasks: TaskStore;
  /** Marca o dia como tratado. Nulo quando a pessoa não recebe o resumo ou ele já foi tratado. */
  claim(day: Day): Promise<{ name: string; email: string } | null>;
  send(message: MailMessage, now: Date): Promise<void>;
}

export interface DigestUnitOfWork {
  timezones(): Promise<string[]>;
  /** Quem está nesse fuso e ainda não teve o resumo desse dia tratado. */
  awaiting(timezone: string, day: Day): Promise<string[]>;
  transaction(userId: string, work: (stores: DigestStores) => Promise<void>): Promise<void>;
}
