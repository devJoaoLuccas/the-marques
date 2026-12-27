export type ErrorCode =
  | 'validation_failed'
  | 'invalid_credentials'
  | 'unauthenticated'
  | 'too_many_attempts'
  | 'invalid_link'
  | 'weak_password'
  | 'breached_password'
  | 'forbidden_origin'
  | 'google_unavailable'
  | 'google_rejected'
  | 'push_endpoint_rejected'
  | 'stale_version'
  | 'category_in_use'
  | 'not_found'
  | 'request_rejected'
  | 'internal_error';

export interface FieldProblem {
  field: string;
  message: string;
}

/** Erro previsto: tem código estável e mensagem que pode ser mostrada para a pessoa. */
export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly status: number,
    message: string,
    readonly details: { fields?: FieldProblem[]; retryAfterSeconds?: number } = {},
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const notFound = () => new AppError('not_found', 404, 'Não encontramos o que você procura.');

export const unauthenticated = () =>
  new AppError('unauthenticated', 401, 'Sua sessão terminou. Entre de novo.');
