import type { Clock } from '../../../shared/clock.js';
import { normalizeEmail } from '../domain/email.js';
import { normalizePassword } from '../domain/password-policy.js';
import { invalidCredentials } from './errors.js';
import { openSession } from './open-session.js';
import type { ContasUnitOfWork, PasswordHasher, Throttle, Visitor } from './ports.js';

export class SignIn {
  constructor(
    private readonly deps: {
      unitOfWork: ContasUnitOfWork;
      hasher: PasswordHasher;
      throttle: Throttle;
      clock: Clock;
    },
  ) {}

  /** Devolve o código da sessão, que só existe no cookie da pessoa. */
  async execute(input: { email: string; password: string }, visitor: Visitor): Promise<string> {
    const { unitOfWork, hasher, throttle, clock } = this.deps;
    const { accounts, sessions } = unitOfWork.stores;
    const email = normalizeEmail(input.email);
    // Conta antes de conferir: tentativas simultâneas não escapam do limite.
    await throttle.consume('sign-in-ip', visitor.ip);
    await throttle.consume('sign-in-account', email);

    const account = await accounts.findByEmail(email);
    const hash = account?.confirmedAt ? await accounts.passwordHash(account.id) : null;
    const matches = await hasher.verify(hash, normalizePassword(input.password));
    if (!account || !matches) throw invalidCredentials();

    await throttle.reset('sign-in-account', email);
    return openSession(sessions, account.id, visitor, clock.now());
  }
}
