export interface GoogleProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  /** Domínio do Google Workspace, quando a conta pertence a um. */
  hostedDomain?: string | undefined;
  name?: string | undefined;
}

export interface ExistingAccount {
  confirmed: boolean;
  hasPassword: boolean;
  hasGoogle: boolean;
}

export type GoogleDecision =
  /** Cria a conta já confirmada. */
  | 'create-confirmed'
  /** Envia o link de confirmação antes de deixar entrar. */
  | 'confirm-by-email'
  /** Confirma a conta pendente e descarta a senha que alguém escolheu para ela. */
  | 'take-over-unconfirmed'
  | 'link-and-sign-in'
  | 'ask-password'
  | 'reject';

/**
 * O Google só responde pelo dono atual do e-mail no Gmail e no Workspace.
 * https://developers.google.com/identity/gsi/web/guides/verify-google-id-token
 */
export const googleOwnsEmail = (profile: GoogleProfile) =>
  profile.emailVerified && (profile.email.endsWith('@gmail.com') || Boolean(profile.hostedDomain));

/** Decide o que fazer quando o código fixo do Google (`sub`) ainda não é conhecido. */
export function decideGoogleSignIn(
  profile: GoogleProfile,
  account: ExistingAccount | null,
): GoogleDecision {
  if (!profile.emailVerified) return 'reject';
  const trusted = googleOwnsEmail(profile);
  if (!account) return trusted ? 'create-confirmed' : 'confirm-by-email';
  if (!account.confirmed) return trusted ? 'take-over-unconfirmed' : 'confirm-by-email';
  // Outra conta Google já entra aqui: trocar em silêncio entregaria a conta a outra pessoa.
  if (account.hasGoogle) return 'reject';
  if (trusted) return 'link-and-sign-in';
  return account.hasPassword ? 'ask-password' : 'reject';
}
