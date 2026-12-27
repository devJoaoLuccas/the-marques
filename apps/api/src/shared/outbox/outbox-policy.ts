import { MINUTE, SECOND } from '../clock.js';

export const MAX_ATTEMPTS = 8;
/** Enquanto um worker envia, os outros não pegam o mesmo item. */
export const LEASE = 2 * MINUTE;

/** Espera 30 s, 1 min, 2 min... até 30 min entre as tentativas. */
export const retryDelay = (attempts: number) =>
  Math.min(30 * SECOND * 2 ** (attempts - 1), 30 * MINUTE);
