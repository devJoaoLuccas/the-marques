/** Um dia do calendário, sem hora nem fuso, como 2026-12-27. A ordem do texto é a das datas. */
export type Day = string;

const asDate = (day: Day) => new Date(`${day}T00:00:00Z`);
const asDay = (date: Date): Day => date.toISOString().slice(0, 10);
const format = (day: Day, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('pt-BR', { ...options, timeZone: 'UTC' }).format(asDate(day));
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const isDay = (value: string | null): value is Day =>
  value !== null &&
  /^20\d\d-\d\d-\d\d$/.test(value) &&
  !Number.isNaN(asDate(value).getTime()) &&
  asDay(asDate(value)) === value;

export const todayIn = (timeZone: string, now = new Date()): Day =>
  // O sueco escreve as datas como AAAA-MM-DD.
  new Intl.DateTimeFormat('sv-SE', { timeZone }).format(now);

export function addDays(day: Day, days: number): Day {
  const date = asDate(day);
  date.setUTCDate(date.getUTCDate() + days);
  return asDay(date);
}

/** Quantos dias faltam de um dia até outro. */
export const daysBetween = (from: Day, to: Day) =>
  Math.round((asDate(to).getTime() - asDate(from).getTime()) / 86_400_000);

/** O mesmo dia em outro mês, ou o último dia dele quando o mês é mais curto. */
export function addMonths(day: Day, months: number): Day {
  const first = asDate(`${day.slice(0, 7)}-01`);
  first.setUTCMonth(first.getUTCMonth() + months);
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0));
  first.setUTCDate(Math.min(Number(day.slice(8)), last.getUTCDate()));
  return asDay(first);
}

const DAY_STEPS: Record<string, (day: Day) => Day> = {
  ArrowLeft: (day) => addDays(day, -1),
  ArrowRight: (day) => addDays(day, 1),
  ArrowUp: (day) => addDays(day, -7),
  ArrowDown: (day) => addDays(day, 7),
  PageUp: (day) => addMonths(day, -1),
  PageDown: (day) => addMonths(day, 1),
};
/** Para onde uma tecla leva em um calendário, ou nulo se ela não anda entre os dias. */
export const stepDay = (day: Day, key: string): Day | null => DAY_STEPS[key]?.(day) ?? null;

/** De 1 (segunda) a 7 (domingo). */
export const weekdayOf = (day: Day) => asDate(day).getUTCDay() || 7;

const daysFrom = (start: Day, count: number) =>
  Array.from({ length: count }, (_, i) => addDays(start, i));

const mondayOf = (day: Day) => addDays(day, 1 - weekdayOf(day));

/** De segunda a domingo. */
export const weekOf = (day: Day): Day[] => daysFrom(mondayOf(day), 7);

/** As semanas que cobrem o mês inteiro, com os dias dos meses vizinhos nas pontas. */
export function monthWeeks(day: Day): Day[][] {
  const month = day.slice(0, 7);
  const weeks: Day[][] = [];
  for (
    let monday = mondayOf(`${month}-01`);
    monday.slice(0, 7) <= month;
    monday = addDays(monday, 7)
  ) {
    weeks.push(daysFrom(monday, 7));
  }
  return weeks;
}

export const dayNumber = (day: Day) => String(Number(day.slice(8)));
/** "seg" */
export const shortWeekday = (day: Day) => format(day, { weekday: 'short' }).replace('.', '');
/** "Segunda-feira, 21 de dezembro" */
export const longDay = (day: Day) =>
  capitalize(format(day, { weekday: 'long', day: 'numeric', month: 'long' }));
/** "21 de dezembro" */
export const dayAndMonth = (day: Day) => format(day, { day: 'numeric', month: 'long' });
/** "21/12" */
export const numericDay = (day: Day) => format(day, { day: '2-digit', month: '2-digit' });
/** "seg, 21/12" */
export const shortDay = (day: Day) => `${shortWeekday(day)}, ${numericDay(day)}`;
/** "seg, 21/12/2026" */
export const fullDay = (day: Day) => `${shortDay(day)}/${day.slice(0, 4)}`;
/** "dez" */
export const shortMonth = (day: Day) => format(day, { month: 'short' }).replace('.', '');
/** "Dezembro de 2026" */
export const monthName = (day: Day) => capitalize(format(day, { month: 'long', year: 'numeric' }));

/** "21 a 27 de dezembro" ou "28 de dezembro a 3 de janeiro" */
export function rangeName(from: Day, to: Day): string {
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  return `${sameMonth ? dayNumber(from) : dayAndMonth(from)} a ${dayAndMonth(to)}`;
}
