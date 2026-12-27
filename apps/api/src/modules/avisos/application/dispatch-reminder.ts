import type { Clock } from '../../../shared/clock.js';
import { stillWorthPushing } from '../domain/push-window.js';
import type { AvisosUnitOfWork } from './ports.js';

/** Transforma um lembrete vencido em aviso na central e em um envio por aparelho. */
export class DispatchReminder {
  constructor(private readonly deps: { unitOfWork: AvisosUnitOfWork; clock: Clock }) {}

  dueIds(limit = 500): Promise<string[]> {
    return this.deps.unitOfWork.stores.reminders.dueIds(this.deps.clock.now(), limit);
  }

  async execute(id: string): Promise<void> {
    await this.deps.unitOfWork.transaction(async ({ reminders, notices, devices, push }) => {
      const now = this.deps.clock.now();
      const reminder = await reminders.claim(id, now);
      if (!reminder) return;
      const { userId, title, body, dueAt } = reminder;
      const notificationId = await notices.create(userId, { title, body }, now);
      if (!stillWorthPushing(dueAt, now)) return;
      const targets = await devices.list(userId);
      await push.add(
        userId,
        targets.map((device) => ({ notificationId, subscriptionId: device.id })),
        now,
      );
    });
  }
}
