import { addDays, daysBetween, instantAt, numericDay, type Day } from './day.js';
import { shorten } from './late-notice.js';

const DIGEST_TIME = '08:00';
/** Quantos dias antes do prazo a tarefa começa a aparecer em "A vencer" e no resumo. */
export const UPCOMING_DAYS = 3;
const SHOWN = 10;

export const digestAt = (day: Day, timezone: string): Date => instantAt(day, DIGEST_TIME, timezone);

export interface DigestTask {
  title: string;
  deadline: Day;
}

export interface DigestSection {
  kind: 'hoje' | 'vencer' | 'atrasadas';
  /** Todas as tarefas da seção, mesmo as que não couberam na lista. */
  total: number;
  items: { title: string; when: string }[];
}

export interface Digest {
  subject: string;
  sections: DigestSection[];
}

const inDays = (days: number) => (days === 1 ? 'amanhã' : `em ${days} dias`);
const count = (tasks: unknown[], one: string, many: string) =>
  tasks.length === 0 ? [] : [`${tasks.length} ${tasks.length === 1 ? one : many}`];

/** O resumo da manhã, ou nulo quando não há o que avisar. */
export function digestOf(tasks: readonly DigestTask[], today: Day): Digest | null {
  const sorted = [...tasks].sort((a, b) => a.deadline.localeCompare(b.deadline));
  const last = addDays(today, UPCOMING_DAYS);
  const late = sorted.filter(({ deadline }) => deadline < today);
  const due = sorted.filter(({ deadline }) => deadline === today);
  const soon = sorted.filter(({ deadline }) => deadline > today && deadline <= last);
  const section = (
    kind: DigestSection['kind'],
    group: DigestTask[],
    when: (deadline: Day) => string,
  ): DigestSection => ({
    kind,
    total: group.length,
    items: group
      .slice(0, SHOWN)
      .map(({ title, deadline }) => ({ title: shorten(title), when: when(deadline) })),
  });
  const sections = [
    section('hoje', due, () => 'hoje'),
    section('vencer', soon, (deadline) => inDays(daysBetween(today, deadline))),
    section('atrasadas', late, numericDay),
  ].filter(({ total }) => total > 0);
  if (sections.length === 0) return null;
  // O assunto aparece na tela bloqueada do celular: leva os números, e não os títulos.
  const subject = [
    ...count(due, 'tarefa vence hoje', 'tarefas vencem hoje'),
    ...count(soon, 'a vencer', 'a vencer'),
    ...count(late, 'atrasada', 'atrasadas'),
  ].join(', ');
  return { subject: `Seu dia: ${subject}`, sections };
}
