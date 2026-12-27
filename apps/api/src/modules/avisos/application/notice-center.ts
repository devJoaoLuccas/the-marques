import type { Clock } from '../../../shared/clock.js';
import { notFound } from '../../../shared/errors/app-error.js';
import type { AvisosUnitOfWork } from './ports.js';

const PAGE = 50;

export class NoticeCenter {
  constructor(private readonly deps: { unitOfWork: AvisosUnitOfWork; clock: Clock }) {}

  async list(userId: string) {
    const { notices } = this.deps.unitOfWork.stores;
    const [items, unread] = await Promise.all([
      notices.list(userId, PAGE),
      notices.countUnread(userId),
    ]);
    return { items, unread };
  }

  async markRead(userId: string, id: string): Promise<void> {
    const { notices } = this.deps.unitOfWork.stores;
    if (!(await notices.markRead(userId, id, this.deps.clock.now()))) throw notFound();
  }

  markAllRead(userId: string): Promise<void> {
    return this.deps.unitOfWork.stores.notices.markAllRead(userId, this.deps.clock.now());
  }
}
