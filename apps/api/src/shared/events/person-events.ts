import type { DbSession } from '../../prisma/db.js';

type Handler = (session: DbSession, userId: string) => Promise<void>;

/**
 * Avisa os outros módulos de que o fuso, os períodos do dia ou os módulos de uma pessoa mudaram.
 * Roda dentro da mesma transação: ou tudo muda junto, ou nada muda.
 */
export class PersonEvents {
  private readonly handlers: Handler[] = [];

  onSettingsChanged(handler: Handler): void {
    this.handlers.push(handler);
  }

  async settingsChanged(session: DbSession, userId: string): Promise<void> {
    for (const handler of this.handlers) await handler(session, userId);
  }
}
