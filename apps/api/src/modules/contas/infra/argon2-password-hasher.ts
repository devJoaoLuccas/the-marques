import { hash, verify } from '@node-rs/argon2';
import type { PasswordHasher } from '../application/ports.js';

// Argon2id com os valores mínimos da OWASP: 19 MiB, 2 voltas, 1 linha.
const OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

export class Argon2PasswordHasher implements PasswordHasher {
  private decoy: Promise<string> | undefined;

  hash(password: string): Promise<string> {
    return hash(password, OPTIONS);
  }

  async verify(stored: string | null, password: string): Promise<boolean> {
    if (stored) return verify(stored, password);
    this.decoy ??= this.hash('senha que ninguém usa');
    await verify(await this.decoy, password);
    return false;
  }
}
