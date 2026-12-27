import { HOUR, MINUTE } from '../../../shared/clock.js';

export interface ThrottleRule {
  limit: number;
  window: number;
}

/** Limites por conta e por IP. Valem igual para e-mails que existem e que não existem. */
export const THROTTLE_RULES = {
  'sign-in-account': { limit: 10, window: 15 * MINUTE },
  'sign-in-ip': { limit: 100, window: 15 * MINUTE },
  'mail-account': { limit: 5, window: HOUR },
  'mail-ip': { limit: 60, window: HOUR },
  'link-ip': { limit: 60, window: HOUR },
} as const satisfies Record<string, ThrottleRule>;

export type ThrottleScope = keyof typeof THROTTLE_RULES;
