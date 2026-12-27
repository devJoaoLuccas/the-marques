import type { MailMessage } from '../../../shared/mail/mailer.js';
import type { AppModule } from '../domain/app-module.js';
import type { Avatar } from '../domain/avatar.js';
import type { GoogleProfile } from '../domain/google-sign-in.js';
import type { ThrottleScope } from '../domain/throttle-rules.js';

/** Horas em que a manhã e a tarde terminam. A noite vai até o fim do dia. */
export interface DayPeriods {
  morningEnd: string;
  afternoonEnd: string;
}

export interface Account {
  id: string;
  email: string;
  name: string;
  timezone: string;
  avatar: Avatar | null;
  /** Falso até a pessoa escolher um ícone ou pular a escolha. */
  avatarAnswered: boolean;
  /** Os módulos que a pessoa quer usar. Vazio até ela responder no primeiro acesso. */
  modules: AppModule[];
  dayPeriods: DayPeriods;
  /** Recebe o resumo diário das tarefas por e-mail. */
  emailDigest: boolean;
  confirmedAt: Date | null;
}

export type ProfileChanges = Partial<
  Pick<Account, 'name' | 'timezone' | 'avatar' | 'modules' | 'dayPeriods' | 'emailDigest'>
>;

export type NewAccount = Pick<Account, 'email' | 'name' | 'timezone' | 'confirmedAt'>;

export type SignInMethod = 'password' | 'google';

export interface AccountStore {
  /** Põe em fila as operações sobre o mesmo e-mail até o fim da transação. */
  lockEmail(email: string): Promise<void>;
  findByEmail(email: string): Promise<Account | null>;
  findById(id: string): Promise<Account | null>;
  findIdByGoogleSub(sub: string): Promise<string | null>;
  create(input: NewAccount): Promise<Account>;
  confirm(id: string, input: { name: string; at: Date }): Promise<void>;
  update(id: string, input: ProfileChanges): Promise<void>;
  methods(id: string): Promise<SignInMethod[]>;
  passwordHash(id: string): Promise<string | null>;
  setPassword(id: string, hash: string): Promise<void>;
  linkGoogle(id: string, sub: string): Promise<void>;
  deleteUnconfirmedBefore(date: Date, now: Date): Promise<number>;
}

/** O que cada link leva. A senha escolhida só vale depois que o e-mail é confirmado. */
export interface TokenPayloads {
  confirm_email: { name: string; passwordHash?: string; googleSub?: string };
  reset_password: null;
  link_google: { googleSub: string };
}
export type TokenPurpose = keyof TokenPayloads;
export interface TokenContent<P extends TokenPurpose> {
  userId: string;
  payload: TokenPayloads[P];
}

export interface TokenStore {
  /** Devolve o código que vai no link. No banco fica só o hash dele. */
  issue<P extends TokenPurpose>(
    userId: string,
    purpose: P,
    payload: TokenPayloads[P],
    expiresAt: Date,
  ): Promise<string>;
  find<P extends TokenPurpose>(
    token: string,
    purpose: P,
    now: Date,
  ): Promise<TokenContent<P> | null>;
  /** Uso único: quem consome primeiro leva, e o link deixa de existir. */
  consume<P extends TokenPurpose>(
    token: string,
    purpose: P,
    now: Date,
  ): Promise<TokenContent<P> | null>;
  latest<P extends TokenPurpose>(userId: string, purpose: P): Promise<TokenPayloads[P] | null>;
  revokeAll(userId: string): Promise<void>;
  deleteExpiredBefore(date: Date): Promise<number>;
}

export interface SessionInfo {
  id: string;
  device: string;
  ip: string;
  createdAt: Date;
  lastSeenAt: Date;
}

export interface SessionStore {
  create(input: {
    userId: string;
    device: string;
    ip: string;
    now: Date;
    expiresAt: Date;
  }): Promise<string>;
  findValid(
    token: string,
    now: Date,
  ): Promise<{ sessionId: string; userId: string; lastSeenAt: Date } | null>;
  touch(sessionId: string, now: Date, expiresAt: Date): Promise<void>;
  list(userId: string, now: Date): Promise<SessionInfo[]>;
  /** Devolve falso quando a sessão não existe ou é de outra conta. */
  revoke(userId: string, sessionId: string): Promise<boolean>;
  revokeAll(userId: string, exceptSessionId?: string): Promise<void>;
  deleteExpiredBefore(date: Date): Promise<number>;
}

export interface MailOutbox {
  send(userId: string, message: MailMessage, now: Date): Promise<void>;
}

/** Conta aos outros módulos que o fuso, os períodos ou os módulos da pessoa mudaram. */
export interface PersonAnnouncer {
  settingsChanged(userId: string): Promise<void>;
}

export interface ContasStores {
  accounts: AccountStore;
  tokens: TokenStore;
  sessions: SessionStore;
  mail: MailOutbox;
  announce: PersonAnnouncer;
}

export interface ContasUnitOfWork {
  readonly stores: Omit<ContasStores, 'mail' | 'announce'>;
  transaction<T>(work: (stores: ContasStores) => Promise<T>): Promise<T>;
}

export interface Throttle {
  /** Conta uma tentativa e lança `too_many_attempts` quando passa do limite. */
  consume(scope: ThrottleScope, subject: string): Promise<void>;
  reset(scope: ThrottleScope, subject: string): Promise<void>;
  deleteExpiredBefore(date: Date): Promise<number>;
}

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  /** Sem hash, gasta o mesmo tempo e devolve falso: a demora não revela se a conta existe. */
  verify(hash: string | null, password: string): Promise<boolean>;
}

export interface BreachedPasswords {
  includes(password: string): Promise<boolean>;
}

export interface GoogleFlow {
  state: string;
  nonce: string;
  codeVerifier: string;
}

export interface GoogleProvider {
  readonly enabled: boolean;
  start(): Promise<{ url: string; flow: GoogleFlow }>;
  finish(code: string, flow: GoogleFlow): Promise<GoogleProfile>;
}

export interface Visitor {
  ip: string;
  userAgent: string | undefined;
}
