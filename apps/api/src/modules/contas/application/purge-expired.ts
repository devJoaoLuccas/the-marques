import { after, type Clock } from '../../../shared/clock.js';
import { UNCONFIRMED_ACCOUNT_LIFETIME } from '../domain/lifetimes.js';
import type { ContasUnitOfWork, Throttle } from './ports.js';

/** Apaga contas não confirmadas em 7 dias (CTA-03) e tudo o que já venceu. */
export class PurgeExpired {
  constructor(
    private readonly deps: { unitOfWork: ContasUnitOfWork; throttle: Throttle; clock: Clock },
  ) {}

  async execute() {
    const { accounts, tokens, sessions } = this.deps.unitOfWork.stores;
    const now = this.deps.clock.now();
    const limit = after(now, -UNCONFIRMED_ACCOUNT_LIFETIME);
    return {
      accounts: await accounts.deleteUnconfirmedBefore(limit, now),
      // O link vencido fica até a conta sumir: é dele que sai o reenvio.
      tokens: await tokens.deleteExpiredBefore(limit),
      sessions: await sessions.deleteExpiredBefore(now),
      throttles: await this.deps.throttle.deleteExpiredBefore(now),
    };
  }
}
