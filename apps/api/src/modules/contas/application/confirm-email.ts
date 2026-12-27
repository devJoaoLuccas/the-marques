import type { Clock } from '../../../shared/clock.js';
import { invalidLink } from './errors.js';
import type { ContasUnitOfWork, Throttle, Visitor } from './ports.js';

export class ConfirmEmail {
  constructor(
    private readonly deps: { unitOfWork: ContasUnitOfWork; throttle: Throttle; clock: Clock },
  ) {}

  async execute(input: { token: string }, visitor: Visitor): Promise<void> {
    const { unitOfWork, throttle, clock } = this.deps;
    await throttle.consume('link-ip', visitor.ip);
    await unitOfWork.transaction(async ({ accounts, tokens }) => {
      const now = clock.now();
      const found = await tokens.consume(input.token, 'confirm_email', now);
      if (!found) throw invalidLink();
      const { userId, payload } = found;
      await accounts.confirm(userId, { name: payload.name, at: now });
      if (payload.passwordHash) await accounts.setPassword(userId, payload.passwordHash);
      if (payload.googleSub && !(await accounts.findIdByGoogleSub(payload.googleSub))) {
        await accounts.linkGoogle(userId, payload.googleSub);
      }
      await tokens.revokeAll(userId);
    });
  }
}
