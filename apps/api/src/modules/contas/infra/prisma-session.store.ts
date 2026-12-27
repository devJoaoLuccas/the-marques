import { randomUUID } from 'node:crypto';
import type { DbSession } from '../../../prisma/db.js';
import type { KeyVault } from '../../../shared/crypto/key-vault.js';
import type { SessionInfo, SessionStore } from '../application/ports.js';
import { hashToken, newSecretToken } from './secret-token.js';

const deviceAt = (recordId: string) => ({ table: 'session', column: 'device_enc', recordId });
const ipAt = (recordId: string) => ({ table: 'session', column: 'ip_enc', recordId });

export class PrismaSessionStore implements SessionStore {
  constructor(
    private readonly db: DbSession,
    private readonly vault: KeyVault,
  ) {}

  async create(input: {
    userId: string;
    device: string;
    ip: string;
    now: Date;
    expiresAt: Date;
  }): Promise<string> {
    const token = newSecretToken();
    const id = randomUUID();
    const cipher = await this.vault.userCipher(this.db, input.userId);
    await this.db.orm.public.Session.create({
      id,
      userId: input.userId,
      tokenHash: hashToken(token),
      deviceEnc: cipher.encrypt(input.device, deviceAt(id)),
      ipEnc: cipher.encrypt(input.ip, ipAt(id)),
      createdAt: input.now,
      lastSeenAt: input.now,
      expiresAt: input.expiresAt,
    });
    return token;
  }

  async findValid(token: string, now: Date) {
    const row = await this.db.orm.public.Session.where({ tokenHash: hashToken(token) })
      .where((session) => session.expiresAt.gt(now))
      .select('id', 'userId', 'lastSeenAt')
      .first();
    return row && { sessionId: row.id, userId: row.userId, lastSeenAt: row.lastSeenAt };
  }

  async touch(sessionId: string, now: Date, expiresAt: Date): Promise<void> {
    await this.db.orm.public.Session.where({ id: sessionId }).updateAndCount({
      lastSeenAt: now,
      expiresAt,
    });
  }

  async list(userId: string, now: Date): Promise<SessionInfo[]> {
    const cipher = await this.vault.userCipher(this.db, userId);
    const rows = await this.db.orm.public.Session.where({ userId })
      .where((session) => session.expiresAt.gt(now))
      .orderBy((session) => session.lastSeenAt.desc())
      .all();
    return rows.map((row) => ({
      id: row.id,
      device: cipher.decrypt(row.deviceEnc, deviceAt(row.id)),
      ip: cipher.decrypt(row.ipEnc, ipAt(row.id)),
      createdAt: row.createdAt,
      lastSeenAt: row.lastSeenAt,
    }));
  }

  async revoke(userId: string, sessionId: string): Promise<boolean> {
    const removed = await this.db.orm.public.Session.where({
      id: sessionId,
      userId,
    }).deleteAndCount();
    return removed > 0;
  }

  async revokeAll(userId: string, exceptSessionId?: string): Promise<void> {
    await this.db.orm.public.Session.where({ userId })
      .with((q) => exceptSessionId !== undefined && q.where((s) => s.id.neq(exceptSessionId)))
      .deleteAndCount();
  }

  async deleteExpiredBefore(date: Date): Promise<number> {
    return this.db.orm.public.Session.where((session) =>
      session.expiresAt.lt(date),
    ).deleteAndCount();
  }
}
