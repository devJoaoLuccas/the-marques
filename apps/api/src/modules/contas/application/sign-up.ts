import type { Clock } from '../../../shared/clock.js';
import { normalizeEmail } from '../domain/email.js';
import { alreadyRegisteredEmail } from './emails.js';
import { acceptPassword } from './errors.js';
import type {
  BreachedPasswords,
  ContasUnitOfWork,
  PasswordHasher,
  Throttle,
  Visitor,
} from './ports.js';
import { sendConfirmation } from './send-confirmation.js';

export interface SignUpInput {
  name: string;
  email: string;
  password: string;
  timezone: string;
}

/** A resposta é a mesma para e-mail novo ou já cadastrado: quem avisa é o e-mail (CTA-06). */
export class SignUp {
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

  async execute(input: SignUpInput, visitor: Visitor): Promise<void> {
    const { unitOfWork, hasher, breached, throttle, clock, env } = this.deps;
    const email = normalizeEmail(input.email);
    await throttle.consume('mail-ip', visitor.ip);
    const passwordHash = await hasher.hash(await acceptPassword(input.password, breached));
    await throttle.consume('mail-account', email);

    const now = clock.now();
    await unitOfWork.transaction(async (stores) => {
      await stores.accounts.lockEmail(email);
      const existing = await stores.accounts.findByEmail(email);
      if (existing?.confirmedAt) {
        await stores.mail.send(existing.id, alreadyRegisteredEmail(env.APP_URL, email), now);
        return;
      }
      const account =
        existing ??
        (await stores.accounts.create({
          email,
          name: input.name,
          timezone: input.timezone,
          confirmedAt: null,
        }));
      // Nome e senha viajam no link: vale o que escolheu quem abriu a caixa de entrada.
      await sendConfirmation(
        stores,
        account,
        { name: input.name, passwordHash },
        { appUrl: env.APP_URL, now },
      );
    });
  }
}
