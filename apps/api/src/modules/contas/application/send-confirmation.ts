import { after } from '../../../shared/clock.js';
import { CONFIRMATION_LINK_LIFETIME } from '../domain/lifetimes.js';
import { confirmationEmail } from './emails.js';
import type { Account, ContasStores, TokenPayloads } from './ports.js';

export async function sendConfirmation(
  stores: ContasStores,
  account: Pick<Account, 'id' | 'email'>,
  payload: TokenPayloads['confirm_email'],
  { appUrl, now }: { appUrl: string; now: Date },
): Promise<void> {
  const token = await stores.tokens.issue(
    account.id,
    'confirm_email',
    payload,
    after(now, CONFIRMATION_LINK_LIFETIME),
  );
  await stores.mail.send(account.id, confirmationEmail(appUrl, account.email, token), now);
}
