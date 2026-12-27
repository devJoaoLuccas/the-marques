import type { Clock } from '../../../shared/clock.js';
import { normalizeEmail } from '../domain/email.js';
import type { ContasUnitOfWork, Throttle, Visitor } from './ports.js';
import { sendConfirmation } from './send-confirmation.js';

export class ResendConfirmation {
  constructor(
    private readonly deps: {
      unitOfWork: ContasUnitOfWork;
      throttle: Throttle;
      clock: Clock;
      env: { APP_URL: string };
    },
  ) {}

  async execute(input: { email: string }, visitor: Visitor): Promise<void> {
    const { unitOfWork, throttle, clock, env } = this.deps;
    const email = normalizeEmail(input.email);
    await throttle.consume('mail-ip', visitor.ip);
    await throttle.consume('mail-account', email);
    await unitOfWork.transaction(async (stores) => {
      await stores.accounts.lockEmail(email);
      const account = await stores.accounts.findByEmail(email);
      if (!account || account.confirmedAt) return;
      const payload = await stores.tokens.latest(account.id, 'confirm_email');
      if (!payload) return;
      await sendConfirmation(stores, account, payload, { appUrl: env.APP_URL, now: clock.now() });
    });
  }
}
