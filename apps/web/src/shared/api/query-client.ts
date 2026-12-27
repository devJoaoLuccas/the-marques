import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { MutationCache, QueryCache, QueryClient, type Query } from '@tanstack/react-query';
import { ApiError, isUnauthenticated } from './api-error';

const DAY = 86_400_000;
const STORAGE_KEY = 'marques:dados';
export const meKey = ['me'] as const;

/** Sem sessão, os dados da pessoa saem da memória e do aparelho. */
export function forgetPerson(client: QueryClient): void {
  client.removeQueries({ predicate: ({ queryKey: [key] }) => key !== 'config' && key !== 'me' });
  client.setQueryData(meKey, null);
  // A próxima gravação sai com atraso; até lá, a cópia antiga não pode ficar no aparelho.
  window.localStorage.removeItem(STORAGE_KEY);
}

export function createQueryClient(): QueryClient {
  const onError = (error: unknown) => {
    if (isUnauthenticated(error)) forgetPerson(client);
  };
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 7 * DAY,
        // Um erro da API não muda se repetir. Falha de rede ou do servidor pode passar.
        retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status < 500),
      },
    },
  });
  return client;
}

const KEPT = new Set<unknown>(['me', 'notices', 'config', 'tasks']);

/** "Ninguém entrou" não é guardado: ao abrir, quem responde isso é a API. */
const shouldKeep = ({ queryKey, state }: Query) =>
  KEPT.has(queryKey[0]) && state.status === 'success' && state.data !== null;

/** Guarda a última resposta no aparelho, para o app abrir sem internet. */
export const persistOptions = {
  persister: createAsyncStoragePersister({
    storage: window.localStorage,
    key: STORAGE_KEY,
    throttleTime: 200,
  }),
  maxAge: 7 * DAY,
  // Troque sempre que uma resposta guardada mudar de formato: a cópia antiga quebraria as telas novas.
  buster: '10',
  dehydrateOptions: { shouldDehydrateQuery: shouldKeep },
};
