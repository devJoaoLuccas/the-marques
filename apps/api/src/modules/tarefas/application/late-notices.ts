import { addDays, todayIn, type Day } from '../domain/day.js';
import { deadlineOf, noticeAt } from '../domain/deadline.js';
import { lateNotice } from '../domain/late-notice.js';
import type { LateReminder, PersonDay, TarefasStores } from './ports.js';

type Stores = Pick<TarefasStores, 'tasks' | 'reminders'>;

const keyOf = (deadline: Day) => `atraso:${deadline}`;

/**
 * Refaz os avisos de atraso dos prazos que mudaram. Cada prazo tem um aviso só, com todas as
 * tarefas abertas dele. O que já passou fica como está: o aviso já saiu.
 */
export async function syncLateNotices(
  { tasks, reminders }: Stores,
  userId: string,
  deadlines: Iterable<Day>,
  person: PersonDay,
  now: Date,
): Promise<void> {
  const days = [...new Set(deadlines)].filter((day) => noticeAt(day, person.timezone) > now);
  if (days.length === 0) return;
  const open = person.usesTasks ? await tasks.openDueOn(userId, days) : [];
  const due = days.flatMap((day): LateReminder[] => {
    const titles = open.filter((task) => deadlineOf(task) === day).map(({ title }) => title);
    if (titles.length === 0) return [];
    return [{ key: keyOf(day), dueAt: noticeAt(day, person.timezone), ...lateNotice(titles) }];
  });
  await reminders.replace(userId, days.map(keyOf), due);
}

/** Depois de mudar o fuso ou os módulos, todos os avisos futuros são refeitos. */
export async function rebuildLateNotices(
  stores: Stores,
  userId: string,
  person: PersonDay,
  now: Date,
): Promise<void> {
  await stores.reminders.clear(userId);
  // O aviso sai no dia seguinte ao prazo, e a troca de fuso pode mudar o dia de hoje.
  const from = addDays(todayIn(person.timezone, now), -2);
  const deadlines = await stores.tasks.openDeadlinesFrom(userId, from);
  await syncLateNotices(stores, userId, deadlines, person, now);
}
