import { createApiClient } from '@marques/api-client';
import { ApiError, NetworkError } from './api-error';

export const api = createApiClient({
  baseUrl: window.location.origin,
  // Lida na hora da chamada, para os testes poderem trocar.
  fetch: (request) => window.fetch(request),
});

interface Answer<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

/** Devolve o dado ou lança um erro com mensagem pronta para a pessoa ler. */
export async function call<T>(request: Promise<Answer<T>>): Promise<T> {
  let answer: Answer<T>;
  try {
    answer = await request;
  } catch {
    throw new NetworkError();
  }
  if (answer.response.ok) return answer.data as T;
  // Um proxy sem a API atrás responde em HTML, e não no formato de erro do app.
  const body = typeof answer.error === 'object' ? (answer.error as object) : undefined;
  throw new ApiError(answer.response.status, body);
}
