import type { Clock } from '../../../shared/clock.js';
import { compose } from '../../../shared/mail/compose.js';
import { addDays, todayIn, type Day } from '../domain/day.js';
import { deadlineOf } from '../domain/deadline.js';
import { digestAt, digestOf, UPCOMING_DAYS } from '../domain/digest.js';
import type { DigestUnitOfWork, Task } from './ports.js';

/** Um e-mail por dia, às 8h de cada pessoa, com o que vence e o que atrasou. */
export class SendDigest {
  constructor(
    private readonly deps: { unitOfWork: DigestUnitOfWork; clock: Clock; appUrl: string },
  ) {}

  /** Se o worker estava parado às 8h, o resumo sai quando ele voltar, no mesmo dia. */
  async due(): Promise<{ userId: string; day: Day }[]> {
    const { unitOfWork, clock } = this.deps;
    const now = clock.now();
    const found = await Promise.all(
      (await unitOfWork.timezones()).map(async (timezone) => {
        const day = todayIn(timezone, now);
        if (digestAt(day, timezone) > now) return [];
        return (await unitOfWork.awaiting(timezone, day)).map((userId) => ({ userId, day }));
      }),
    );
    return found.flat();
  }

  async execute({ userId, day }: { userId: string; day: Day }): Promise<void> {
    const { unitOfWork, clock, appUrl } = this.deps;
    await unitOfWork.transaction(userId, async (stores) => {
      const person = await stores.claim(day);
      if (!person) return;
      const found = await Promise.all([
        stores.tasks.pending(userId, day),
        stores.tasks.between(userId, day, day),
        stores.tasks.dueBetween(userId, addDays(day, 1), addDays(day, UPCOMING_DAYS)),
      ]);
      // Uma tarefa pode estar em mais de uma lista.
      const open = new Map<string, Task>();
      for (const task of found.flat()) if (!task.completedAt) open.set(task.id, task);
      const digest = digestOf(
        [...open.values()].flatMap((task) => {
          const deadline = deadlineOf(task);
          return deadline ? [{ title: task.title, deadline }] : [];
        }),
        day,
      );
      if (!digest) return;
      const message = compose(person.email, digest.subject, {
        title: `Olá, ${person.name}`,
        paragraphs: ['Este é o resumo das suas tarefas.'],
        sections: digest.sections,
        action: { label: 'Abrir o The Marques', url: appUrl },
        closing:
          'O resumo sai uma vez por dia, às 8h, só quando há algo a avisar. Para desligar, abra Ajustes no app.',
      });
      await stores.send(message, clock.now());
    });
  }
}
