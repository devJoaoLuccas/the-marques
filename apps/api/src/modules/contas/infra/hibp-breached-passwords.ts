import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';
import type { BreachedPasswords } from '../application/ports.js';

/**
 * Consulta o Have I Been Pwned enviando só os 5 primeiros caracteres do hash: o serviço
 * não recebe a senha nem descobre qual foi conferida.
 * https://haveibeenpwned.com/API/v3#PwnedPasswords
 */
export class HibpBreachedPasswords implements BreachedPasswords {
  private readonly logger = new Logger('Senhas vazadas');

  constructor(private readonly baseUrl: string) {}

  async includes(password: string): Promise<boolean> {
    const digest = createHash('sha1').update(password).digest('hex').toUpperCase();
    try {
      const response = await fetch(new URL(digest.slice(0, 5), this.baseUrl), {
        headers: { 'Add-Padding': 'true', 'User-Agent': 'the-marques' },
        signal: AbortSignal.timeout(3_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const suffix = digest.slice(5);
      return (await response.text()).split('\n').some((line) => {
        const [candidate, count] = line.trim().split(':');
        // Linhas com zero são preenchimento, para esconder o tamanho da resposta.
        return candidate === suffix && Number(count) > 0;
      });
    } catch (error) {
      // Serviço fora do ar não pode impedir ninguém de criar conta. O tamanho mínimo continua.
      this.logger.warn(`Consulta indisponível: ${(error as Error).message}`);
      return false;
    }
  }
}
