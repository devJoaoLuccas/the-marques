import type { Schemas } from '@marques/api-client';

type ErrorBody = Schemas['ErrorResponse'];

export class ApiError extends Error {
  readonly code: string;
  readonly fields: ErrorBody['fields'];

  constructor(
    readonly status: number,
    body: Partial<ErrorBody> | undefined,
  ) {
    super(body?.message ?? 'Algo falhou do nosso lado. Tente de novo.');
    this.name = 'ApiError';
    this.code = body?.code ?? 'internal_error';
    this.fields = body?.fields ?? [];
  }

  field(name: string): string | undefined {
    return this.fields.find((problem) => problem.field === name)?.message;
  }
}

/** O pedido nem chegou à API. */
export class NetworkError extends Error {
  constructor() {
    super('Não foi possível conectar. Confira sua internet e tente de novo.');
    this.name = 'NetworkError';
  }
}

export const isUnauthenticated = (error: unknown) =>
  error instanceof ApiError && error.code === 'unauthenticated';
