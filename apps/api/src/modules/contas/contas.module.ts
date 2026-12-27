import { Module, type InjectionToken, type Provider } from '@nestjs/common';
import type { Db } from '../../prisma/db.js';
import type { Clock } from '../../shared/clock.js';
import type { Env } from '../../shared/config/env.js';
import { KeyVault } from '../../shared/crypto/key-vault.js';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import { PersonEvents } from '../../shared/events/person-events.js';
import { CLOCK, DB, ENV, provideUseCase } from '../../shared/tokens.js';
import { ConfirmEmail } from './application/confirm-email.js';
import { GoogleSignIn } from './application/google-sign-in.js';
import { LinkGoogle } from './application/link-google.js';
import { Profile } from './application/profile.js';
import { PurgeExpired } from './application/purge-expired.js';
import { RequestPasswordReset } from './application/request-password-reset.js';
import { ResendConfirmation } from './application/resend-confirmation.js';
import { ResetPassword } from './application/reset-password.js';
import { AuthenticateSession, ManageSessions } from './application/sessions.js';
import { SignIn } from './application/sign-in.js';
import { SignUp } from './application/sign-up.js';
import { Argon2PasswordHasher } from './infra/argon2-password-hasher.js';
import { GoogleOidcProvider } from './infra/google-oidc.provider.js';
import { HibpBreachedPasswords } from './infra/hibp-breached-passwords.js';
import { AuthController } from './infra/http/auth.controller.js';
import { GoogleFlowCookie, SessionCookie } from './infra/http/cookies.js';
import { GoogleController } from './infra/http/google.controller.js';
import { MeController } from './infra/http/me.controller.js';
import { PrismaThrottle } from './infra/prisma-throttle.js';
import { PrismaContasUnitOfWork } from './infra/prisma-unit-of-work.js';

const unitOfWork = PrismaContasUnitOfWork;
const throttle = PrismaThrottle;
const hasher = Argon2PasswordHasher;
const breached = HibpBreachedPasswords;
const google = GoogleOidcProvider;
const clock = CLOCK;
const env = ENV;

const fromEnv = (token: InjectionToken, create: (env: Env) => object): Provider => ({
  provide: token,
  inject: [ENV],
  useFactory: create,
});

const stores: Provider[] = [
  {
    provide: PrismaContasUnitOfWork,
    inject: [DB, TransactionRunner, KeyVault, PersonEvents],
    useFactory: (db: Db, runner: TransactionRunner, vault: KeyVault, events: PersonEvents) =>
      new PrismaContasUnitOfWork(db, runner, vault, events),
  },
  {
    provide: PrismaThrottle,
    inject: [DB, KeyVault, CLOCK],
    useFactory: (db: Db, vault: KeyVault, now: Clock) => new PrismaThrottle(db, vault, now),
  },
];

@Module({
  controllers: [AuthController, GoogleController, MeController],
  providers: [
    ...stores,
    Argon2PasswordHasher,
    fromEnv(HibpBreachedPasswords, (e) => new HibpBreachedPasswords(e.BREACHED_PASSWORDS_URL)),
    fromEnv(GoogleOidcProvider, (e) => new GoogleOidcProvider(e)),
    fromEnv(SessionCookie, (e) => new SessionCookie(e.APP_URL)),
    fromEnv(GoogleFlowCookie, (e) => new GoogleFlowCookie(e.APP_URL)),
    provideUseCase(SignUp, { unitOfWork, hasher, breached, throttle, clock, env }),
    provideUseCase(ResendConfirmation, { unitOfWork, throttle, clock, env }),
    provideUseCase(ConfirmEmail, { unitOfWork, throttle, clock }),
    provideUseCase(SignIn, { unitOfWork, hasher, throttle, clock }),
    provideUseCase(RequestPasswordReset, { unitOfWork, throttle, clock, env }),
    provideUseCase(ResetPassword, { unitOfWork, hasher, breached, throttle, clock, env }),
    provideUseCase(GoogleSignIn, { unitOfWork, google, throttle, clock, env }),
    provideUseCase(LinkGoogle, { unitOfWork, hasher, throttle, clock }),
    provideUseCase(AuthenticateSession, { unitOfWork, clock }),
    provideUseCase(ManageSessions, { unitOfWork, clock }),
    provideUseCase(Profile, { unitOfWork }),
  ],
  exports: [AuthenticateSession, SessionCookie],
})
export class ContasModule {}

/** O worker só precisa da limpeza, sem as rotas. */
@Module({
  providers: [...stores, provideUseCase(PurgeExpired, { unitOfWork, throttle, clock })],
  exports: [PurgeExpired],
})
export class ContasMaintenanceModule {}
