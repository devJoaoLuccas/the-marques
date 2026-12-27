export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 128;

/** A mesma senha digitada em aparelhos diferentes precisa gerar os mesmos bytes. */
export const normalizePassword = (password: string) => password.normalize('NFKC');

/** Regra da senha nova (CTA-02). A tela repete a regra em `apps/web/src/features/contas/form.ts`. */
export function passwordProblem(password: string): string | undefined {
  const normalized = normalizePassword(password);
  const length = Array.from(normalized).length;
  if (length > MAX_PASSWORD_LENGTH) return `Use no máximo ${MAX_PASSWORD_LENGTH} caracteres.`;
  if (length < MIN_PASSWORD_LENGTH) return `Use ${MIN_PASSWORD_LENGTH} caracteres ou mais.`;
  if (!/\p{Lu}/u.test(normalized)) return 'Inclua uma letra maiúscula.';
  if (!/[\p{P}\p{S}]/u.test(normalized)) return 'Inclua um caractere especial, como ! ou @.';
  return undefined;
}
