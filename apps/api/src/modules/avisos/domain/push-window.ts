import { HOUR } from '../../../shared/clock.js';

/** Um aviso atrasado demais vira só um item da central: tocar fora de hora confunde. */
export const PUSH_WINDOW = 1 * HOUR;

export const stillWorthPushing = (dueAt: Date, now: Date) =>
  now.getTime() - dueAt.getTime() < PUSH_WINDOW;
