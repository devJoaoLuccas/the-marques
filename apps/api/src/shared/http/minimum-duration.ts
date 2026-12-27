import { setTimeout as wait } from 'node:timers/promises';

/** Iguala o tempo de resposta, para a demora não revelar se um e-mail tem conta (CTA-06). */
export async function withMinimumDuration(
  milliseconds: number,
  work: Promise<void>,
): Promise<void> {
  const [result] = await Promise.allSettled([work, wait(milliseconds)]);
  if (result.status === 'rejected') throw result.reason;
}
