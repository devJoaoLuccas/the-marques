import { randomUUID } from 'node:crypto';
import type { DbSession } from '../../../prisma/db.js';
import type { KeyVault } from '../../../shared/crypto/key-vault.js';
import type {
  TokenContent,
  TokenPayloads,
  TokenPurpose,
  TokenStore,
} from '../application/ports.js';
import { hashToken, newSecretToken } from './secret-token.js';

const payloadAt = (recordId: string) => ({ table: 'auth_token', column: 'payload_enc', recordId });

interface TokenRow {
  id: string;
  userId: string;
  payloadEnc: string | null;
}

export class PrismaTokenStore implements TokenStore {
  constructor(
    private readonly db: DbSession,
    private readonly vault: KeyVault,
  ) {}

  async issue<P extends TokenPurpose>(
    userId: string,
    purpose: P,
    payload: TokenPayloads[P],
    expiresAt: Date,
  ): Promise<string> {
    const token = newSecretToken();
    const id = randomUUID();
    const cipher = await this.vault.userCipher(this.db, userId);
    await this.db.orm.public.AuthToken.create({
      id,
      userId,
      purpose,
      tokenHash: hashToken(token),
      payloadEnc: cipher.encrypt(JSON.stringify(payload), payloadAt(id)),
      expiresAt,
    });
    return token;
  }

  async find<P extends TokenPurpose>(token: string, purpose: P, now: Date) {
    return this.toContent<P>(await this.valid(token, purpose, now).first());
  }

  async consume<P extends TokenPurpose>(token: string, purpose: P, now: Date) {
    // Apagar e ler no mesmo comando garante o uso único, mesmo com dois cliques juntos.
    const [row] = await this.valid(token, purpose, now).deleteAll();
    return this.toContent<P>(row ?? null);
  }

  async latest<P extends TokenPurpose>(userId: string, purpose: P) {
    const row = await this.db.orm.public.AuthToken.where({ userId, purpose })
      .orderBy((token) => token.expiresAt.desc())
      .first();
    return (await this.toContent<P>(row))?.payload ?? null;
  }

  async revokeAll(userId: string): Promise<void> {
    await this.db.orm.public.AuthToken.where({ userId }).deleteAndCount();
  }

  async deleteExpiredBefore(date: Date): Promise<number> {
    return this.db.orm.public.AuthToken.where((token) =>
      token.expiresAt.lt(date),
    ).deleteAndCount();
  }

  private valid(token: string, purpose: TokenPurpose, now: Date) {
    return this.db.orm.public.AuthToken.where({ tokenHash: hashToken(token), purpose }).where(
      (row) => row.expiresAt.gt(now),
    );
  }

  private async toContent<P extends TokenPurpose>(
    row: TokenRow | null,
  ): Promise<TokenContent<P> | null> {
    if (!row) return null;
    const cipher = await this.vault.userCipher(this.db, row.userId);
    const payload = row.payloadEnc
      ? (JSON.parse(cipher.decrypt(row.payloadEnc, payloadAt(row.id))) as TokenPayloads[P])
      : (null as TokenPayloads[P]);
    return { userId: row.userId, payload };
  }
}
