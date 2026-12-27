import type { DbSession } from '../../prisma/db.js';
import type { KeyVault } from '../../shared/crypto/key-vault.js';
import { emailAt, nameAt } from './infra/prisma-account.store.js';

/** O que os outros módulos podem saber sobre a rotina de uma pessoa. */
export interface PersonSettings {
  timezone: string;
  morningEnd: string;
  afternoonEnd: string;
  /** Vazio enquanto a pessoa não escolheu: nesse caso, ela vê todos. */
  modules: readonly string[];
}

export const readPersonSettings = (session: DbSession, userId: string): Promise<PersonSettings> =>
  session.orm.public.Preference.select(
    'timezone',
    'morningEnd',
    'afternoonEnd',
    'modules',
  ).firstOrThrow({ userId });

/** Todos os fusos em uso: a mesma hora chega em instantes diferentes para cada pessoa. */
export async function usedTimezones(session: DbSession): Promise<string[]> {
  const rows = await session.query(
    session.raw.sql`SELECT DISTINCT timezone FROM preference`
      .returnsRow({ timezone: 'pg/text@1' })
      .build(),
  );
  return rows.map(({ timezone }) => timezone);
}

/** Quem está nesse fuso e ainda não teve o resumo desse dia tratado. */
export async function awaitingDigest(
  session: DbSession,
  timezone: string,
  day: string,
): Promise<string[]> {
  const mine = session.orm.public.Preference.where({ timezone });
  const [never, before] = await Promise.all([
    mine.where({ digestDay: null }).select('userId').all(),
    mine
      .where((p) => p.digestDay.lt(day))
      .select('userId')
      .all(),
  ]);
  return [...never, ...before].map(({ userId }) => userId);
}

export interface DigestRecipient {
  name: string;
  email: string;
}

/**
 * Marca o dia como tratado, mesmo para quem desligou o resumo: ao ligar de novo, o próximo sai só
 * na manhã seguinte. Devolve nulo quando não há o que enviar para a pessoa.
 */
export async function claimDigest(
  session: DbSession,
  vault: KeyVault,
  userId: string,
  day: string,
): Promise<DigestRecipient | null> {
  const mine = session.orm.public.Preference.where({ userId });
  const changed =
    (await mine.where({ digestDay: null }).updateAndCount({ digestDay: day })) ||
    (await mine.where((p) => p.digestDay.lt(day)).updateAndCount({ digestDay: day }));
  if (changed === 0) return null;
  const { emailDigest } = await mine.select('emailDigest').firstOrThrow({ userId });
  const user = await session.orm.public.User.first({ id: userId });
  if (!emailDigest || !user?.emailVerifiedAt) return null;
  const cipher = await vault.userCipher(session, userId);
  return {
    name: cipher.decrypt(user.nameEnc, nameAt(userId)),
    email: cipher.decrypt(user.emailEnc, emailAt(userId)),
  };
}
