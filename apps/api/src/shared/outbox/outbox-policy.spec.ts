import { expect, it } from 'vitest';
import { MINUTE, SECOND } from '../clock.js';
import { retryDelay } from './outbox-policy.js';

it('dobra a espera a cada falha, até 30 minutos', () => {
  expect([1, 2, 3, 4, 7, 8].map(retryDelay)).toEqual([
    30 * SECOND,
    1 * MINUTE,
    2 * MINUTE,
    4 * MINUTE,
    30 * MINUTE,
    30 * MINUTE,
  ]);
});
