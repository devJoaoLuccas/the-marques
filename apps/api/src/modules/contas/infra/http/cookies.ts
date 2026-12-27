import { MINUTE } from '../../../../shared/clock.js';
import { SecureCookie } from '../../../../shared/http/cookies.js';

export class SessionCookie extends SecureCookie {
  constructor(appUrl: string) {
    super('session', appUrl);
  }
}

/** Guarda state, nonce e PKCE entre a ida ao Google e a volta. */
export class GoogleFlowCookie extends SecureCookie {
  constructor(appUrl: string) {
    super('oauth', appUrl, 10 * MINUTE);
  }
}
