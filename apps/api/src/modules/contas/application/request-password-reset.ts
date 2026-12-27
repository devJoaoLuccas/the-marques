import { after, type Clock } from '../../../shared/clock.js';
import { normalizeEmail } from '../domain/email.js';
import { RESET_LINK_LIFETIME } from '../domain/lifetimes.js';
import { passwordResetEmail } from './emails.js';
import type { ContasUnitOfWork, Throttle, Visitor } from './ports.js';

export class RequestPasswordReset {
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
    await unitOfWork.transaction(async ({ accounts, tokens, mail }) => {
      const account = await accounts.findByEmail(email);
      if (!account?.confirmedAt) return;
      const now = clock.now();
      const token = await tokens.issue(
        account.id,
        'reset_password',
        null,
        after(now, RESET_LINK_LIFETIME),
      );
      await mail.send(account.id, passwordResetEmail(env.APP_URL, email, token), now);
    });
  }
}
