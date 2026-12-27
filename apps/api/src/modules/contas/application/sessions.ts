import { after, type Clock } from '../../../shared/clock.js';
import { notFound } from '../../../shared/errors/app-error.js';
import { SESSION_LIFETIME, SESSION_REFRESH_INTERVAL } from '../domain/lifetimes.js';
import type { ContasUnitOfWork } from './ports.js';

interface Deps {
  unitOfWork: ContasUnitOfWork;
  clock: Clock;
}

export class AuthenticateSession {
  constructor(private readonly deps: Deps) {}

  async execute(token: string): Promise<{ sessionId: string; userId: string } | null> {
    const { sessions } = this.deps.unitOfWork.stores;
    const now = this.deps.clock.now();
    const found = await sessions.findValid(token, now);
    if (!found) return null;
    if (now.getTime() - found.lastSeenAt.getTime() >= SESSION_REFRESH_INTERVAL) {
      await sessions.touch(found.sessionId, now, after(now, SESSION_LIFETIME));
    }
    return { sessionId: found.sessionId, userId: found.userId };
  }
}

export class ManageSessions {
  constructor(private readonly deps: Deps) {}

  list(userId: string) {
    return this.deps.unitOfWork.stores.sessions.list(userId, this.deps.clock.now());
  }

  async revoke(userId: string, sessionId: string): Promise<void> {
    if (!(await this.deps.unitOfWork.stores.sessions.revoke(userId, sessionId))) throw notFound();
  }

  revokeOthers(userId: string, currentSessionId: string): Promise<void> {
    return this.deps.unitOfWork.stores.sessions.revokeAll(userId, currentSessionId);
  }
}
