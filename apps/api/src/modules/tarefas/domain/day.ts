import { Temporal } from 'temporal-polyfill';

/** Um dia do calendário, sem hora nem fuso, como 2026-12-27. A ordem do texto é a das datas. */
export type Day = string;

export const addDays = (day: Day, days: number): Day =>
  Temporal.PlainDate.from(day).add({ days }).toString();

export const daysBetween = (from: Day, to: Day): number =>
  Temporal.PlainDate.from(from).until(to).days;

/** De 1 (segunda) a 7 (domingo). */
export const weekdayOf = (day: Day): number => Temporal.PlainDate.from(day).dayOfWeek;

export const todayIn = (timezone: string, now: Date): Day =>
  Temporal.Instant.fromEpochMilliseconds(now.getTime())
    .toZonedDateTimeISO(timezone)
    .toPlainDate()
    .toString();

/** O instante em que o relógio da pessoa marca aquele dia e aquela hora. */
export const instantAt = (day: Day, time: string, timezone: string): Date =>
  new Date(
    Temporal.PlainDateTime.from(`${day}T${time}`).toZonedDateTime(timezone).epochMilliseconds,
  );

/** "21/12" */
export const numericDay = (day: Day): string => `${day.slice(8)}/${day.slice(5, 7)}`;

const LONG_DAY = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: '2-digit',
  month: '2-digit',
  timeZone: 'UTC',
});
/** "segunda-feira, 21/12" */
export const longDay = (day: Day): string => LONG_DAY.format(new Date(`${day}T00:00:00Z`));

const FULL_DAY = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'short',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
});
/** "seg, 21/12/2026" */
export const fullDay = (day: Day): string =>
  FULL_DAY.format(new Date(`${day}T00:00:00Z`)).replace('.', '');
