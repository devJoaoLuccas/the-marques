import { createHash } from 'node:crypto';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { z } from 'zod';
import type { Env } from '../../../shared/config/env.js';
import { AppError } from '../../../shared/errors/app-error.js';
import type { GoogleFlow, GoogleProvider } from '../application/ports.js';
import type { GoogleProfile } from '../domain/google-sign-in.js';
import { newSecretToken } from './secret-token.js';

const discoverySchema = z.object({
  issuer: z.string(),
  authorization_endpoint: z.url(),
  token_endpoint: z.url(),
  jwks_uri: z.url(),
});
const tokenSchema = z.object({ id_token: z.string() });
const claimsSchema = z.object({
  sub: z.string().min(1),
  email: z.string().min(3),
  email_verified: z.boolean(),
  nonce: z.string(),
  hd: z.string().optional(),
  name: z.string().optional(),
});

interface Endpoints {
  issuer: string;
  authorize: string;
  token: string;
  keys: JWTVerifyGetKey;
}

export const GOOGLE_CALLBACK_PATH = '/api/v1/auth/google/callback';

/** OpenID Connect no servidor, com state, nonce e PKCE. Pede só a identidade, nunca a Agenda. */
export class GoogleOidcProvider implements GoogleProvider {
  private endpoints: Promise<Endpoints> | undefined;

  constructor(private readonly env: Env) {}

  get enabled(): boolean {
    return Boolean(this.env.GOOGLE_CLIENT_ID && this.env.GOOGLE_CLIENT_SECRET);
  }

  async start() {
    this.assertEnabled();
    const flow: GoogleFlow = {
      state: newSecretToken(),
      nonce: newSecretToken(),
      codeVerifier: newSecretToken(),
    };
    const { authorize } = await this.discover();
    const url = new URL(authorize);
    url.search = new URLSearchParams({
      client_id: this.env.GOOGLE_CLIENT_ID ?? '',
      redirect_uri: this.redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state: flow.state,
      nonce: flow.nonce,
      code_challenge: createHash('sha256').update(flow.codeVerifier).digest('base64url'),
      code_challenge_method: 'S256',
      prompt: 'select_account',
    }).toString();
    return { url: url.toString(), flow };
  }

  async finish(code: string, flow: GoogleFlow): Promise<GoogleProfile> {
    this.assertEnabled();
    const { issuer, token, keys } = await this.discover();
    const response = await fetch(token, {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        code_verifier: flow.codeVerifier,
        client_id: this.env.GOOGLE_CLIENT_ID ?? '',
        client_secret: this.env.GOOGLE_CLIENT_SECRET ?? '',
        redirect_uri: this.redirectUri,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw this.rejected();
    try {
      const { id_token } = tokenSchema.parse(await response.json());
      const { payload } = await jwtVerify(id_token, keys, {
        issuer: [issuer, new URL(issuer).host],
        audience: this.env.GOOGLE_CLIENT_ID ?? '',
        algorithms: ['RS256'],
        requiredClaims: ['exp', 'sub'],
      });
      const claims = claimsSchema.parse(payload);
      if (claims.nonce !== flow.nonce) throw this.rejected();
      return {
        sub: claims.sub,
        email: claims.email,
        emailVerified: claims.email_verified,
        hostedDomain: claims.hd,
        name: claims.name,
      };
    } catch {
      throw this.rejected();
    }
  }

  private get redirectUri() {
    return `${this.env.APP_URL}${GOOGLE_CALLBACK_PATH}`;
  }

  private assertEnabled() {
    if (!this.enabled) {
      throw new AppError('google_unavailable', 404, 'A entrada com Google não está disponível.');
    }
  }

  private rejected() {
    return new AppError('google_rejected', 400, 'O Google não confirmou a entrada.');
  }

  private discover(): Promise<Endpoints> {
    this.endpoints ??= this.loadEndpoints().catch((error: unknown) => {
      this.endpoints = undefined;
      throw error;
    });
    return this.endpoints;
  }

  private async loadEndpoints(): Promise<Endpoints> {
    const url = `${this.env.GOOGLE_ISSUER.replace(/\/$/, '')}/.well-known/openid-configuration`;
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    const found = discoverySchema.parse(await response.json());
    return {
      issuer: found.issuer,
      authorize: found.authorization_endpoint,
      token: found.token_endpoint,
      keys: createRemoteJWKSet(new URL(found.jwks_uri)),
    };
  }
}
