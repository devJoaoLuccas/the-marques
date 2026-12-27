import { after, type Clock } from '../../../shared/clock.js';
import { AppError } from '../../../shared/errors/app-error.js';
import { normalizeEmail } from '../domain/email.js';
import { decideGoogleSignIn, type GoogleProfile } from '../domain/google-sign-in.js';
import { GOOGLE_LINK_LIFETIME } from '../domain/lifetimes.js';
import { openSession } from './open-session.js';
import type {
  Account,
  ContasStores,
  ContasUnitOfWork,
  GoogleFlow,
  GoogleProvider,
  Throttle,
  Visitor,
} from './ports.js';
import { sendConfirmation } from './send-confirmation.js';

export type GoogleOutcome =
  | { kind: 'signed-in'; sessionToken: string }
  | { kind: 'confirm-email'; email: string }
  | { kind: 'ask-password'; linkToken: string };

const DEFAULT_TIMEZONE = 'America/Sao_Paulo';

const rejected = () =>
  new AppError('google_rejected', 400, 'Não foi possível entrar com esta conta Google.');

/** Entra pelo código fixo do Google (`sub`), nunca pelo e-mail, que pode mudar de dono. */
export class GoogleSignIn {
  constructor(
    private readonly deps: {
      unitOfWork: ContasUnitOfWork;
      google: GoogleProvider;
      throttle: Throttle;
      clock: Clock;
      env: { APP_URL: string };
    },
  ) {}

  start() {
    return this.deps.google.start();
  }

  async finish(code: string, flow: GoogleFlow, visitor: Visitor): Promise<GoogleOutcome> {
    const { unitOfWork, google, throttle } = this.deps;
    await throttle.consume('sign-in-ip', visitor.ip);
    const received = await google.finish(code, flow);
    const profile = { ...received, email: normalizeEmail(received.email) };
    return unitOfWork.transaction(async (stores) => {
      await stores.accounts.lockEmail(profile.email);
      const knownId = await stores.accounts.findIdByGoogleSub(profile.sub);
      if (knownId) return this.signIn(stores, knownId, visitor);
      return this.firstTime(stores, profile, visitor);
    });
  }

  private async firstTime(
    stores: ContasStores,
    profile: GoogleProfile,
    visitor: Visitor,
  ): Promise<GoogleOutcome> {
    const { accounts, tokens } = stores;
    const { clock, env } = this.deps;
    const now = clock.now();
    const account = await accounts.findByEmail(profile.email);
    const methods = account ? await accounts.methods(account.id) : [];
    const name = profile.name?.trim() || (profile.email.split('@')[0] ?? profile.email);
    const create = (confirmedAt: Date | null): Promise<Account> =>
      accounts.create({ email: profile.email, name, timezone: DEFAULT_TIMEZONE, confirmedAt });

    const decision = decideGoogleSignIn(
      profile,
      account && {
        confirmed: account.confirmedAt !== null,
        hasPassword: methods.includes('password'),
        hasGoogle: methods.includes('google'),
      },
    );
    switch (decision) {
      case 'reject':
        throw rejected();
      case 'create-confirmed': {
        const created = await create(now);
        await accounts.linkGoogle(created.id, profile.sub);
        return this.signIn(stores, created.id, visitor);
      }
      case 'confirm-by-email': {
        const pending = account ?? (await create(null));
        await sendConfirmation(
          stores,
          pending,
          { name, googleSub: profile.sub },
          { appUrl: env.APP_URL, now },
        );
        return { kind: 'confirm-email', email: profile.email };
      }
      case 'take-over-unconfirmed': {
        const pending = account as Account;
        await tokens.revokeAll(pending.id);
        await accounts.confirm(pending.id, { name, at: now });
        await accounts.linkGoogle(pending.id, profile.sub);
        return this.signIn(stores, pending.id, visitor);
      }
      case 'link-and-sign-in': {
        const existing = account as Account;
        await accounts.linkGoogle(existing.id, profile.sub);
        return this.signIn(stores, existing.id, visitor);
      }
      case 'ask-password': {
        const existing = account as Account;
        const linkToken = await tokens.issue(
          existing.id,
          'link_google',
          { googleSub: profile.sub },
          after(now, GOOGLE_LINK_LIFETIME),
        );
        return { kind: 'ask-password', linkToken };
      }
    }
  }

  private async signIn(
    { sessions }: ContasStores,
    userId: string,
    visitor: Visitor,
  ): Promise<GoogleOutcome> {
    const sessionToken = await openSession(sessions, userId, visitor, this.deps.clock.now());
    return { kind: 'signed-in', sessionToken };
  }
}
