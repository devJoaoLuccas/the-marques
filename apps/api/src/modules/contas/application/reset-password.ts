import type { Clock } from '../../../shared/clock.js';
import { passwordChangedEmail } from './emails.js';
import { acceptPassword, invalidLink } from './errors.js';
import type {
  BreachedPasswords,
  ContasUnitOfWork,
  PasswordHasher,
  Throttle,
  Visitor,
} from './ports.js';

/** Trocar a senha encerra todas as sessões, inclusive a de quem a tenha roubado (CTA-04). */
export class ResetPassword {
  constructor(
    private readonly deps: {
      unitOfWork: ContasUnitOfWork;
      hasher: PasswordHasher;
      breached: BreachedPasswords;
      throttle: Throttle;
      clock: Clock;
      env: { APP_URL: string };
    },
  ) {}

  async execute(input: { token: string; password: string }, visitor: Visitor): Promise<void> {
    const { unitOfWork, hasher, breached, throttle, clock, env } = this.deps;
    await throttle.consume('link-ip', visitor.ip);
    const { tokens } = unitOfWork.stores;
    // Um link inválido não chega a gastar o cálculo da senha, e uma senha fraca não o consome.
    if (!(await tokens.find(input.token, 'reset_password', clock.now()))) throw invalidLink();
    const passwordHash = await hasher.hash(await acceptPassword(input.password, breached));

    const email = await unitOfWork.transaction(async (stores) => {
      const now = clock.now();
      const found = await stores.tokens.consume(input.token, 'reset_password', now);
      const account = found && (await stores.accounts.findById(found.userId));
      if (!account) throw invalidLink();
      await stores.accounts.setPassword(account.id, passwordHash);
      await stores.tokens.revokeAll(account.id);
      await stores.sessions.revokeAll(account.id);
      await stores.mail.send(account.id, passwordChangedEmail(env.APP_URL, account.email), now);
      return account.email;
    });
    await throttle.reset('sign-in-account', email);
  }
}
