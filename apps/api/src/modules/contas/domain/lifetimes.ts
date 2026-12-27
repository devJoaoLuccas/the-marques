import { DAY, HOUR, MINUTE } from '../../../shared/clock.js';

export const CONFIRMATION_LINK_LIFETIME = 24 * HOUR;
export const RESET_LINK_LIFETIME = 1 * HOUR;
export const GOOGLE_LINK_LIFETIME = 10 * MINUTE;
export const UNCONFIRMED_ACCOUNT_LIFETIME = 7 * DAY;
/** A sessão termina depois de 30 dias sem uso. */
export const SESSION_LIFETIME = 30 * DAY;
export const SESSION_REFRESH_INTERVAL = 1 * HOUR;
