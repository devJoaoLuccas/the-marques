import { createHash } from 'node:crypto';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';

export interface FakeProfile {
  sub: string;
  email: string;
  email_verified?: boolean;
  hd?: string;
  name?: string;
}

type PrivateKey = Awaited<ReturnType<typeof generateKeyPair>>['privateKey'];

interface Grant {
  profile: FakeProfile;
  nonce: string;
  challenge: string;
}

const readBody = async (request: IncomingMessage) => {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return new URLSearchParams(Buffer.concat(chunks).toString());
};

/** Um provedor OpenID Connect pequeno, com chave e assinatura de verdade. */
export class FakeGoogle {
  readonly clientId = 'cliente-de-teste';
  readonly clientSecret = 'segredo-de-teste';
  /** Permite estragar o token, para provar que a API confere cada parte. */
  tamper: Record<string, unknown> = {};
  private readonly grants = new Map<string, Grant>();
  private count = 0;

  private constructor(
    private readonly server: Server,
    private readonly privateKey: PrivateKey,
  ) {}

  static async start(): Promise<FakeGoogle> {
    const { publicKey, privateKey } = await generateKeyPair('RS256');
    const jwk = { ...(await exportJWK(publicKey)), kid: 'teste', alg: 'RS256', use: 'sig' };
    const server = createServer((request, response) => {
      const json = (status: number, body: unknown) => {
        response.writeHead(status, { 'content-type': 'application/json' });
        response.end(JSON.stringify(body));
      };
      const path = request.url ?? '';
      if (path === '/.well-known/openid-configuration') {
        json(200, {
          issuer: google.issuer,
          authorization_endpoint: `${google.issuer}/authorize`,
          token_endpoint: `${google.issuer}/token`,
          jwks_uri: `${google.issuer}/jwks`,
        });
      } else if (path === '/jwks') {
        json(200, { keys: [jwk] });
      } else if (path === '/token') {
        void readBody(request)
          .then((body) => google.exchange(body))
          .then((token) => (token ? json(200, { id_token: token }) : json(400, { error: 'x' })));
      } else {
        json(404, {});
      }
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const google = new FakeGoogle(server, privateKey);
    return google;
  }

  get issuer() {
    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
  }

  /** O que aconteceria na tela do Google: devolve o código que volta para o app. */
  approve(authorizationUrl: string, profile: FakeProfile): { code: string; state: string } {
    const params = new URL(authorizationUrl).searchParams;
    const code = `codigo-${(this.count += 1)}`;
    this.grants.set(code, {
      profile,
      nonce: params.get('nonce') ?? '',
      challenge: params.get('code_challenge') ?? '',
    });
    return { code, state: params.get('state') ?? '' };
  }

  stop() {
    this.server.close();
  }

  private async exchange(body: URLSearchParams): Promise<string | null> {
    const grant = this.grants.get(body.get('code') ?? '');
    this.grants.delete(body.get('code') ?? '');
    const verifier = body.get('code_verifier') ?? '';
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    const known =
      body.get('client_id') === this.clientId && body.get('client_secret') === this.clientSecret;
    if (!grant || !known || challenge !== grant.challenge) return null;
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT({
      iss: this.issuer,
      aud: this.clientId,
      iat: now,
      exp: now + 600,
      email_verified: true,
      ...grant.profile,
      nonce: grant.nonce,
      ...this.tamper,
    })
      .setProtectedHeader({ alg: 'RS256', kid: 'teste' })
      .sign(this.privateKey);
  }
}
