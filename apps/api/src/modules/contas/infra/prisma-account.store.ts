import { randomUUID } from 'node:crypto';
import type { DbSession } from '../../../prisma/db.js';
import type { KeyVault } from '../../../shared/crypto/key-vault.js';
import { APP_MODULES } from '../domain/app-module.js';
import type {
  Account,
  AccountStore,
  NewAccount,
  ProfileChanges,
  SignInMethod,
} from '../application/ports.js';

export const emailAt = (recordId: string) => ({ table: 'user', column: 'email_enc', recordId });
export const nameAt = (recordId: string) => ({ table: 'user', column: 'name_enc', recordId });

export class PrismaAccountStore implements AccountStore {
  constructor(
    private readonly db: DbSession,
    private readonly vault: KeyVault,
  ) {}

  async lockEmail(email: string): Promise<void> {
    const key = await this.emailLookup(email);
    await this.db.query(
      this.db.raw.sql`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${key}, 0))`
        .returnsRow({ locked: 'pg/int4@1' })
        .build(),
    );
  }

  async findByEmail(email: string): Promise<Account | null> {
    const emailLookup = await this.emailLookup(email);
    return this.toAccount(await this.db.orm.public.User.where({ emailLookup }).first());
  }

  async findById(id: string): Promise<Account | null> {
    return this.toAccount(await this.db.orm.public.User.first({ id }));
  }

  async findIdByGoogleSub(sub: string): Promise<string | null> {
    const identity = await this.db.orm.public.Identity.where({
      provider: 'google',
      subjectLookup: await this.subLookup(sub),
    }).first();
    return identity?.userId ?? null;
  }

  async create(input: NewAccount): Promise<Account> {
    const id = randomUUID();
    const emailLookup = await this.emailLookup(input.email);
    const cipher = this.vault.newUserCipher(id);
    await this.db.orm.public.User.create({
      id,
      emailEnc: cipher.fields.encrypt(input.email, emailAt(id)),
      emailLookup,
      nameEnc: cipher.fields.encrypt(input.name, nameAt(id)),
      emailVerifiedAt: input.confirmedAt,
    });
    await this.db.orm.public.UserKey.create({ userId: id, ...cipher.wrapped });
    await this.db.orm.public.Preference.create({ userId: id, timezone: input.timezone });
    const account = await this.findById(id);
    if (!account) throw new Error('A conta criada não foi encontrada.');
    return account;
  }

  async confirm(id: string, input: { name: string; at: Date }): Promise<void> {
    const cipher = await this.vault.userCipher(this.db, id);
    await this.db.orm.public.User.where({ id }).updateAll({
      nameEnc: cipher.encrypt(input.name, nameAt(id)),
      emailVerifiedAt: input.at,
    });
  }

  async update(id: string, { name, dayPeriods, ...plain }: ProfileChanges): Promise<void> {
    if (name !== undefined) {
      const cipher = await this.vault.userCipher(this.db, id);
      await this.db.orm.public.User.where({ id }).updateAll({
        nameEnc: cipher.encrypt(name, nameAt(id)),
      });
    }
    const preference = { ...plain, ...dayPeriods };
    if (Object.keys(preference).length > 0) {
      // Ficar com a inicial também é uma resposta: a pergunta do primeiro acesso não volta.
      const answered = preference.avatar === undefined ? {} : { avatarAnswered: true };
      await this.db.orm.public.Preference.where({ userId: id }).updateAll({
        ...preference,
        ...answered,
      });
    }
  }

  async methods(id: string): Promise<SignInMethod[]> {
    const rows = await this.db.orm.public.Identity.where({ userId: id }).select('provider').all();
    return rows.map((row) => row.provider).sort();
  }

  async passwordHash(id: string): Promise<string | null> {
    const row = await this.db.orm.public.Identity.where({
      userId: id,
      provider: 'password',
    }).first();
    return row?.passwordHash ?? null;
  }

  async setPassword(id: string, passwordHash: string): Promise<void> {
    const changed = await this.db.orm.public.Identity.where({
      userId: id,
      provider: 'password',
    }).updateAndCount({ passwordHash });
    if (changed === 0) {
      await this.db.orm.public.Identity.create({
        id: randomUUID(),
        userId: id,
        provider: 'password',
        passwordHash,
      });
    }
  }

  async linkGoogle(id: string, sub: string): Promise<void> {
    await this.db.orm.public.Identity.create({
      id: randomUUID(),
      userId: id,
      provider: 'google',
      subjectLookup: await this.subLookup(sub),
    });
  }

  async deleteUnconfirmedBefore(date: Date, now: Date): Promise<number> {
    return this.db.orm.public.User.where({ emailVerifiedAt: null })
      .where((user) => user.createdAt.lt(date))
      .where((user) => user.authTokens.none((token) => token.expiresAt.gt(now)))
      .deleteAndCount();
  }

  private async emailLookup(email: string) {
    return (await this.vault.lookupHasher()).hash('email', email);
  }

  private async subLookup(sub: string) {
    return (await this.vault.lookupHasher()).hash('google-sub', sub);
  }

  private async toAccount(
    row: { id: string; emailEnc: string; nameEnc: string; emailVerifiedAt: Date | null } | null,
  ): Promise<Account | null> {
    if (!row) return null;
    const cipher = await this.vault.userCipher(this.db, row.id);
    const preference = await this.db.orm.public.Preference.firstOrThrow({ userId: row.id });
    return {
      id: row.id,
      email: cipher.decrypt(row.emailEnc, emailAt(row.id)),
      name: cipher.decrypt(row.nameEnc, nameAt(row.id)),
      timezone: preference.timezone,
      avatar: preference.avatar,
      avatarAnswered: preference.avatarAnswered,
      // Sai sempre na ordem do menu e sem repetição, seja como for que chegou.
      modules: APP_MODULES.filter((module) => preference.modules.includes(module)),
      dayPeriods: { morningEnd: preference.morningEnd, afternoonEnd: preference.afternoonEnd },
      emailDigest: preference.emailDigest,
      confirmedAt: row.emailVerifiedAt,
    };
  }
}
