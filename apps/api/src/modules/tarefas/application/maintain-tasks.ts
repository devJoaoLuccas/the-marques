import { after, DAY, type Clock } from '../../../shared/clock.js';
import { addDays, todayIn } from '../domain/day.js';
import { HORIZON_DAYS, horizonFor, occurrencesBetween } from '../domain/repeat.js';
import { syncLateNotices } from './late-notices.js';
import type { TarefasUnitOfWork } from './ports.js';

const KEEP_IN_TRASH = 30 * DAY;

/** O trabalho de rotina do worker: criar as próximas ocorrências e esvaziar a lixeira. */
export class MaintainTasks {
  constructor(private readonly deps: { unitOfWork: TarefasUnitOfWork; clock: Clock }) {}

  async execute() {
    const { unitOfWork, clock } = this.deps;
    return {
      occurrences: await this.growSeries(),
      trashedTasks: await unitOfWork.deleteTrashedBefore(after(clock.now(), -KEEP_IN_TRASH)),
    };
  }

  private async growSeries(): Promise<number> {
    // O fuso mais adiantado já está no dia seguinte ao de UTC.
    const furthest = addDays(todayIn('UTC', this.deps.clock.now()), HORIZON_DAYS + 1);
    let created = 0;
    for (const { id, userId } of await this.deps.unitOfWork.stores.series.behind(furthest)) {
      created += await this.grow(userId, id);
    }
    return created;
  }

  private grow(userId: string, id: string): Promise<number> {
    return this.deps.unitOfWork.transaction(userId, async (stores) => {
      const series = await stores.series.findActive(id);
      if (!series) return 0;
      const now = this.deps.clock.now();
      const person = await stores.person(userId);
      const {
        startsOn,
        generatedUntil,
        rule,
        period,
        time,
        dueAfter,
        title,
        notes,
        items,
        projectId,
        categoryId,
      } = series;
      const until = horizonFor(startsOn, todayIn(person.timezone, now));
      const days = occurrencesBetween(rule, startsOn, addDays(generatedUntil, 1), until);
      if (until <= generatedUntil) return 0;
      await stores.tasks.createAll(
        userId,
        days.map((date) => ({
          title,
          notes,
          items,
          projectId,
          categoryId,
          plan: { date, period, time },
          dueDate: dueAfter === null ? null : addDays(date, dueAfter),
          occurrence: { seriesId: id, date },
        })),
        now,
      );
      await stores.series.grownUntil(userId, id, until);
      const deadlines = days.map((date) => addDays(date, dueAfter ?? 0));
      await syncLateNotices(stores, userId, deadlines, person, now);
      return days.length;
    });
  }
}
