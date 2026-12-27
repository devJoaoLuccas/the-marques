import type { Db } from '../../../prisma/db.js';
import type { KeyVault } from '../../../shared/crypto/key-vault.js';
import type { TransactionRunner } from '../../../shared/database/transaction-runner.js';
import {
  awaitingDigest,
  claimDigest,
  readPersonSettings,
  usedTimezones,
} from '../../contas/contas.public.js';
import type { DigestStores, DigestUnitOfWork } from '../application/ports.js';
import { usesTasks } from '../domain/uses-tasks.js';
import { PrismaTaskStore } from './prisma-task.store.js';

export class PrismaDigestUnitOfWork implements DigestUnitOfWork {
  constructor(
    private readonly db: Db,
    private readonly runner: TransactionRunner,
    private readonly vault: KeyVault,
  ) {}

  timezones = () => usedTimezones(this.db);
  awaiting = (timezone: string, day: string) => awaitingDigest(this.db, timezone, day);

  transaction(userId: string, work: (stores: DigestStores) => Promise<void>): Promise<void> {
    return this.runner.run((session, outbox) =>
      work({
        tasks: new PrismaTaskStore(session, this.vault),
        claim: async (day) => {
          const recipient = await claimDigest(session, this.vault, userId, day);
          const { modules } = await readPersonSettings(session, userId);
          return usesTasks(modules) ? recipient : null;
        },
        send: async (payload, now) =>
          outbox.add(
            { userId, type: 'email', payload, availableAt: now },
            await this.vault.userCipher(session, userId),
          ),
      }),
    );
  }
}
