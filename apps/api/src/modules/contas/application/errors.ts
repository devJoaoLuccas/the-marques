import { AppError } from '../../../shared/errors/app-error.js';
import { normalizePassword, passwordProblem } from '../domain/password-policy.js';
import type { BreachedPasswords } from './ports.js';

export const invalidCredentials = () =>
  new AppError(
    'invalid_credentials',
    401,
    'E-mail ou senha incorretos. Se acabou de criar a conta, confirme o e-mail antes de entrar.',
  );

export const invalidLink = () =>
  new AppError(
    'invalid_link',
    400,
    'Este link venceu ou já foi usado. Peça um novo para continuar.',
  );

/** Confere as regras e devolve a senha pronta para virar hash. */
export async function acceptPassword(
  password: string,
  breached: BreachedPasswords,
): Promise<string> {
  const problem = passwordProblem(password);
  if (problem) {
    throw new AppError('weak_password', 422, problem, {
      fields: [{ field: 'password', message: problem }],
    });
  }
  const normalized = normalizePassword(password);
  if (await breached.includes(normalized)) {
    const message = 'Esta senha já apareceu em vazamentos. Escolha outra frase.';
    throw new AppError('breached_password', 422, message, {
      fields: [{ field: 'password', message }],
    });
  }
  return normalized;
}
