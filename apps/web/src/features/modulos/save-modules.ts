import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, call } from '../../shared/api/api';
import { meKey } from '../../shared/api/query-client';
import type { ModuleId } from './modules';

/** Guarda os módulos que a pessoa quer usar. Também encerra a pergunta do primeiro acesso. */
export function useSaveModules() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (modules: ModuleId[]) => call(api.PATCH('/api/v1/me', { body: { modules } })),
    onSuccess: (profile) => client.setQueryData(meKey, profile),
  });
}
