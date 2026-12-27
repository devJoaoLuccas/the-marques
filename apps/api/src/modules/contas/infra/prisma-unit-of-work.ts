import type { Db, DbSession } from '../../../prisma/db.js';
import type { KeyVault } from '../../../shared/crypto/key-vault.js';
import type { TransactionRunner } from '../../../shared/database/transaction-runner.js';
import type { PersonEvents } from '../../../shared/events/person-events.js';
import type { ContasStores, ContasUnitOfWork } from '../application/ports.js';
import { PrismaAccountStore } from './prisma-account.store.js';
import { PrismaSessionStore } from './prisma-session.store.js';
import { PrismaTokenStore } from './prisma-token.store.js';

export class PrismaContasUnitOfWork implements ContasUnitOfWork {
  readonly stores: ContasUnitOfWork['stores'];

  constructor(
    db: Db,
    private readonly runner: TransactionRunner,
    private readonly vault: KeyVault,
    private readonly events: PersonEvents,
  ) {
    this.stores = this.storesFor(db);
  }

  transaction<T>(work: (stores: ContasStores) => Promise<T>): Promise<T> {
    return this.runner.run((session, outbox) =>
      work({
        ...this.storesFor(session),
        mail: {
          send: async (userId, message, now) =>
            outbox.add(
              { userId, type: 'email', payload: message, availableAt: now },
              await this.vault.userCipher(session, userId),
            ),
        },
        announce: { settingsChanged: (userId) => this.events.settingsChanged(session, userId) },
      }),
    );
  }

  private storesFor(session: DbSession): ContasUnitOfWork['stores'] {
    return {
      accounts: new PrismaAccountStore(session, this.vault),
      tokens: new PrismaTokenStore(session, this.vault),
      sessions: new PrismaSessionStore(session, this.vault),
    };
  }
}
