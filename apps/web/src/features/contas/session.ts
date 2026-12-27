import type { Schemas } from '@marques/api-client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, use } from 'react';
import { api, call } from '../../shared/api/api';
import { isUnauthenticated } from '../../shared/api/api-error';
import { forgetPerson, meKey } from '../../shared/api/query-client';
import { leaveDevice } from '../avisos/push';

export type Profile = Schemas['Profile'];

/** Quem está no app, ou `null` quando ninguém entrou. */
export async function fetchMe(): Promise<Profile | null> {
  try {
    const me = await call(api.GET('/api/v1/me'));
    // Durante uma atualização, o site novo pode falar com a API antiga. Guardar essa resposta
    // incompleta deixaria o app quebrado também nas próximas vezes.
    if (!Array.isArray(me.modules) || !('dayPeriods' in me) || !('emailDigest' in me)) {
      throw new Error('O app está sendo atualizado. Tente de novo em instantes.');
    }
    return me;
  } catch (error) {
    if (isUnauthenticated(error)) return null;
    throw error;
  }
}

/** Abre com a última resposta guardada e sempre confere com a API se a sessão ainda vale. */
export function useSession() {
  const client = useQueryClient();
  return useQuery({
    queryKey: meKey,
    staleTime: 0,
    queryFn: async () => {
      const me = await fetchMe();
      if (!me) forgetPerson(client);
      return me;
    },
  });
}

/** Recebe o perfil de quem abriu o app. Só existe nas telas de dentro. */
export const MeContext = createContext<Profile | null>(null);

export function useMe(): Profile {
  const me = use(MeContext);
  if (!me) throw new Error('Tela aberta sem sessão.');
  return me;
}

export const useConfig = () =>
  useQuery({
    queryKey: ['config'],
    queryFn: () => call(api.GET('/api/v1/config')),
    staleTime: Infinity,
  });

export function useSignOut() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await leaveDevice();
      // Uma resposta que chegasse depois da saída traria a pessoa de volta à tela.
      await client.cancelQueries({ queryKey: meKey });
      await call(api.POST('/api/v1/auth/sign-out'));
    },
    onSuccess: () => forgetPerson(client),
  });
}
