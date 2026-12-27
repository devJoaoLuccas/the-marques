import type { Clock } from '../../../shared/clock.js';
import { AppError } from '../../../shared/errors/app-error.js';
import { normalizePassword } from '../domain/password-policy.js';
import { invalidLink } from './errors.js';
import { openSession } from './open-session.js';
import type { ContasUnitOfWork, PasswordHasher, Throttle, Visitor } from './ports.js';

const wrongPassword = () => {
  const message = 'Senha incorreta. Confira e tente de novo.';
  return new AppError('invalid_credentials', 401, message, {
    fields: [{ field: 'password', message }],
  });
};

/** Liga o Google a uma conta que já existe, depois de a pessoa provar que é dona dela. */
export class LinkGoogle {
  constructor(
    private readonly deps: {
      unitOfWork: ContasUnitOfWork;
      hasher: PasswordHasher;
      throttle: Throttle;
      clock: Clock;
    },
  ) {}

  async execute(input: { token: string; password: string }, visitor: Visitor): Promise<string> {
    const { unitOfWork, hasher, throttle, clock } = this.deps;
    const { accounts, tokens } = unitOfWork.stores;
    await throttle.consume('sign-in-ip', visitor.ip);
    const pending = await tokens.find(input.token, 'link_google', clock.now());
    const account = pending && (await accounts.findById(pending.userId));
    if (!account) throw invalidLink();

    await throttle.consume('sign-in-account', account.email);
    const hash = await accounts.passwordHash(account.id);
    if (!(await hasher.verify(hash, normalizePassword(input.password)))) throw wrongPassword();
    await throttle.reset('sign-in-account', account.email);

    return unitOfWork.transaction(async (stores) => {
      const now = clock.now();
      const found = await stores.tokens.consume(input.token, 'link_google', now);
      if (!found) throw invalidLink();
      await stores.accounts.linkGoogle(found.userId, found.payload.googleSub);
      return openSession(stores.sessions, found.userId, visitor, now);
    });
  }
}
