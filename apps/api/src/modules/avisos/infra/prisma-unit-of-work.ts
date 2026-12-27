import type { Db, DbSession } from '../../../prisma/db.js';
import type { KeyVault } from '../../../shared/crypto/key-vault.js';
import type { TransactionRunner } from '../../../shared/database/transaction-runner.js';
import type { AvisosStores, AvisosUnitOfWork } from '../application/ports.js';
import { PrismaDeviceStore } from './prisma-device.store.js';
import { PrismaNoticeStore } from './prisma-notice.store.js';
import { PrismaReminderStore } from './prisma-reminder.store.js';

export class PrismaAvisosUnitOfWork implements AvisosUnitOfWork {
  readonly stores: Omit<AvisosStores, 'push'>;

  constructor(
    db: Db,
    private readonly runner: TransactionRunner,
    private readonly vault: KeyVault,
  ) {
    this.stores = this.storesFor(db);
  }

  transaction<T>(work: (stores: AvisosStores) => Promise<T>): Promise<T> {
    return this.runner.run((session, outbox) =>
      work({
        ...this.storesFor(session),
        push: {
          add: async (userId, items, now) => {
            if (items.length === 0) return;
            const cipher = await this.vault.userCipher(session, userId);
            for (const payload of items) {
              await outbox.add({ userId, type: 'push', payload, availableAt: now }, cipher);
            }
          },
        },
      }),
    );
  }

  private storesFor(session: DbSession): Omit<AvisosStores, 'push'> {
    return {
      notices: new PrismaNoticeStore(session, this.vault),
      devices: new PrismaDeviceStore(session, this.vault),
      reminders: new PrismaReminderStore(session, this.vault),
    };
  }
}
