import createClient from 'openapi-fetch';
import type { components, paths } from './schema.js';

export type Schemas = components['schemas'];

/** Os tipos saem do contrato da API: uma mudança lá quebra a compilação aqui. */
export const createApiClient = (options: { baseUrl: string; fetch?: typeof fetch }) =>
  createClient<paths>(options);
