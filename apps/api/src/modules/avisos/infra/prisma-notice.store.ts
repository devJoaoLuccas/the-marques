import { randomUUID } from 'node:crypto';
import type { DbSession } from '../../../prisma/db.js';
import type { FieldCipher } from '../../../shared/crypto/field-cipher.js';
import type { KeyVault } from '../../../shared/crypto/key-vault.js';
import type { Notice, NoticeContent, NoticeStore } from '../application/ports.js';

const at = (column: 'title_enc' | 'body_enc', recordId: string) => ({
  table: 'notification',
  column,
  recordId,
});

interface Row {
  id: string;
  titleEnc: string;
  bodyEnc: string;
  createdAt: Date;
  readAt: Date | null;
}

const toNotice = (row: Row, cipher: FieldCipher): Notice => ({
  id: row.id,
  title: cipher.decrypt(row.titleEnc, at('title_enc', row.id)),
  body: cipher.decrypt(row.bodyEnc, at('body_enc', row.id)),
  createdAt: row.createdAt,
  readAt: row.readAt,
});

export class PrismaNoticeStore implements NoticeStore {
  constructor(
    private readonly db: DbSession,
    private readonly vault: KeyVault,
  ) {}

  async create(userId: string, content: NoticeContent, now: Date): Promise<string> {
    const id = randomUUID();
    const cipher = await this.vault.userCipher(this.db, userId);
    await this.db.orm.public.Notification.create({
      id,
      userId,
      titleEnc: cipher.encrypt(content.title, at('title_enc', id)),
      bodyEnc: cipher.encrypt(content.body, at('body_enc', id)),
      createdAt: now,
    });
    return id;
  }

  async list(userId: string, limit: number): Promise<Notice[]> {
    const cipher = await this.vault.userCipher(this.db, userId);
    const rows = await this.db.orm.public.Notification.where({ userId })
      .orderBy((n) => n.createdAt.desc())
      .limit(limit)
      .all();
    return rows.map((row) => toNotice(row, cipher));
  }

  async find(userId: string, id: string): Promise<Notice | null> {
    const row = await this.db.orm.public.Notification.where({ id, userId }).first();
    return row && toNotice(row, await this.vault.userCipher(this.db, userId));
  }

  async countUnread(userId: string): Promise<number> {
    const { total } = await this.db.orm.public.Notification.where({
      userId,
      readAt: null,
    }).aggregate((a) => ({ total: a.count() }));
    return Number(total);
  }

  async markRead(userId: string, id: string, now: Date): Promise<boolean> {
    if (!(await this.db.orm.public.Notification.where({ id, userId }).select('id').first())) {
      return false;
    }
    await this.db.orm.public.Notification.where({ id, userId, readAt: null }).updateAndCount({
      readAt: now,
    });
    return true;
  }

  async markAllRead(userId: string, now: Date): Promise<void> {
    await this.db.orm.public.Notification.where({ userId, readAt: null }).updateAndCount({
      readAt: now,
    });
  }

  async deleteBefore(date: Date): Promise<number> {
    return this.db.orm.public.Notification.where((n) => n.createdAt.lt(date)).deleteAndCount();
  }
}
