import { addDays, todayIn, type Day } from '../domain/day.js';
import { lateNotice } from '../domain/late-notice.js';
import { deadlinePeriod, PERIODS, periodEndsAt, type Period } from '../domain/period.js';
import type { LateReminder, PersonDay, TarefasStores } from './ports.js';

type Stores = Pick<TarefasStores, 'tasks' | 'reminders'>;

const keyOf = (day: Day, period: Period) => `atraso:${day}:${period}`;

/**
 * Refaz os avisos de atraso dos dias que mudaram. Cada período tem um aviso só, com todas as
 * tarefas abertas dele. O que já terminou fica como está: o aviso já saiu.
 */
export async function syncLateNotices(
  { tasks, reminders }: Stores,
  userId: string,
  days: Iterable<Day>,
  person: PersonDay,
  now: Date,
): Promise<void> {
  const slots = [...new Set(days)]
    .flatMap((day) =>
      PERIODS.map((period) => ({ day, period, dueAt: periodEndsAt(day, period, person) })),
    )
    .filter(({ dueAt }) => dueAt > now);
  if (slots.length === 0) return;
  const open = person.usesTasks
    ? await tasks.openOn(userId, [...new Set(slots.map(({ day }) => day))])
    : [];
  const due = slots.flatMap(({ day, period, dueAt }): LateReminder[] => {
    const titles = open
      .filter((t) => t.plan.date === day && deadlinePeriod(t.plan, person.periods) === period)
      .map((t) => t.title);
    return titles.length === 0
      ? []
      : [{ key: keyOf(day, period), dueAt, ...lateNotice(titles, period) }];
  });
  await reminders.replace(
    userId,
    slots.map(({ day, period }) => keyOf(day, period)),
    due,
  );
}

/** Depois de mudar o fuso, os períodos ou os módulos, todos os avisos futuros são refeitos. */
export async function rebuildLateNotices(
  stores: Stores,
  userId: string,
  person: PersonDay,
  now: Date,
): Promise<void> {
  await stores.reminders.clear(userId);
  // Um dia de folga: a troca de fuso pode fazer ontem ainda ser hoje.
  const from = addDays(todayIn(person.timezone, now), -1);
  await syncLateNotices(stores, userId, await stores.tasks.openDaysFrom(userId, from), person, now);
}
