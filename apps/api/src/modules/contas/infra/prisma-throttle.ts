import type { Db } from '../../../prisma/db.js';
import { after, type Clock } from '../../../shared/clock.js';
import type { KeyVault } from '../../../shared/crypto/key-vault.js';
import { AppError } from '../../../shared/errors/app-error.js';
import type { Throttle } from '../application/ports.js';
import { THROTTLE_RULES, type ThrottleScope } from '../domain/throttle-rules.js';

const waitText = (seconds: number) => {
  const minutes = Math.ceil(seconds / 60);
  return minutes === 1 ? '1 minuto' : `${minutes} minutos`;
};

/** Fica no PostgreSQL para o limite valer em todas as cópias da API e sem o Redis. */
export class PrismaThrottle implements Throttle {
  constructor(
    private readonly db: Db,
    private readonly vault: KeyVault,
    private readonly clock: Clock,
  ) {}

  async consume(scope: ThrottleScope, subject: string): Promise<void> {
    const rule = THROTTLE_RULES[scope];
    const now = this.clock.now();
    const key = await this.key(scope, subject);
    const windowEndsAt = after(now, rule.window);
    const nowText = now.toISOString();
    const endText = windowEndsAt.toISOString();
    const [row] = await this.db.query(
      this.db.raw.sql`INSERT INTO throttle AS t (key, hits, window_ends_at)
        VALUES (${key}, 1, ${endText}::text::timestamptz)
        ON CONFLICT (key) DO UPDATE SET
          hits = CASE WHEN t.window_ends_at <= ${nowText}::text::timestamptz THEN 1 ELSE t.hits + 1 END,
          window_ends_at = CASE WHEN t.window_ends_at <= ${nowText}::text::timestamptz
            THEN excluded.window_ends_at ELSE t.window_ends_at END
        RETURNING hits, extract(epoch FROM window_ends_at)::int4 AS ends_at`
        .returnsRow({ hits: 'pg/int4@1', ends_at: 'pg/int4@1' })
        .build(),
    );
    if (!row || row.hits <= rule.limit) return;
    const seconds = Math.max(1, row.ends_at - Math.floor(now.getTime() / 1000));
    throw new AppError(
      'too_many_attempts',
      429,
      `Muitas tentativas. Aguarde ${waitText(seconds)} e tente de novo.`,
      { retryAfterSeconds: seconds },
    );
  }

  async reset(scope: ThrottleScope, subject: string): Promise<void> {
    await this.db.orm.public.Throttle.where({
      key: await this.key(scope, subject),
    }).deleteAndCount();
  }

  async deleteExpiredBefore(date: Date): Promise<number> {
    return this.db.orm.public.Throttle.where((t) => t.windowEndsAt.lt(date)).deleteAndCount();
  }

  private async key(scope: ThrottleScope, subject: string) {
    return (await this.vault.lookupHasher()).hash('throttle', `${scope}:${subject}`);
  }
}
