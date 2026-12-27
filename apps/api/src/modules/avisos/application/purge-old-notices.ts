import { after, DAY, type Clock } from '../../../shared/clock.js';
import type { AvisosUnitOfWork } from './ports.js';

const KEEP_NOTICES = 90 * DAY;
const KEEP_SENT_REMINDERS = 7 * DAY;

export class PurgeOldNotices {
  constructor(private readonly deps: { unitOfWork: AvisosUnitOfWork; clock: Clock }) {}

  async execute() {
    const { notices, reminders } = this.deps.unitOfWork.stores;
    const now = this.deps.clock.now();
    return {
      notices: await notices.deleteBefore(after(now, -KEEP_NOTICES)),
      reminders: await reminders.deleteSentBefore(after(now, -KEEP_SENT_REMINDERS)),
    };
  }
}
