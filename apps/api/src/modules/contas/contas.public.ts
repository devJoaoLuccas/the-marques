import type { DbSession } from '../../prisma/db.js';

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
