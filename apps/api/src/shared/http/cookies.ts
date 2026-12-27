import type { CookieOptions, Request, Response } from 'express';
import { DAY } from '../clock.js';

/** O prefixo __Host- impede que outro subdomínio grave ou troque o cookie. */
export class SecureCookie {
  private readonly name: string;
  private readonly options: CookieOptions;

  constructor(
    name: string,
    appUrl: string,
    private readonly maxAge = 400 * DAY,
  ) {
    const secure = appUrl.startsWith('https://');
    this.name = `${secure ? '__Host-' : ''}marques_${name}`;
    this.options = { httpOnly: true, sameSite: 'lax', secure, path: '/' };
  }

  read(request: Request): string | undefined {
    const value = (request.cookies as Record<string, unknown> | undefined)?.[this.name];
    return typeof value === 'string' ? value : undefined;
  }

  write(response: Response, value: string): void {
    response.cookie(this.name, value, { ...this.options, maxAge: this.maxAge });
  }

  clear(response: Response): void {
    response.clearCookie(this.name, this.options);
  }
}
