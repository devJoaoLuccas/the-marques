export const MIN_PASSWORD_LENGTH = 15;
export const MAX_PASSWORD_LENGTH = 128;

/** A mesma frase digitada em aparelhos diferentes precisa gerar os mesmos bytes. */
export const normalizePassword = (password: string) => password.normalize('NFKC');

/** Só o tamanho importa: frases com espaços valem, e símbolos não são exigidos (CTA-02). */
export function passwordProblem(password: string): string | undefined {
  const length = Array.from(normalizePassword(password)).length;
  if (length < MIN_PASSWORD_LENGTH) {
    return `Use ${MIN_PASSWORD_LENGTH} caracteres ou mais. Uma frase com espaços funciona bem.`;
  }
  if (length > MAX_PASSWORD_LENGTH) return `Use no máximo ${MAX_PASSWORD_LENGTH} caracteres.`;
  return undefined;
}
