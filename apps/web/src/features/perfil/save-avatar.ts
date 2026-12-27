import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, call } from '../../shared/api/api';
import { meKey } from '../../shared/api/query-client';
import type { AvatarId } from './avatars';

/** Guarda o ícone. `null` fica com a inicial e também encerra a pergunta do primeiro acesso. */
export function useSaveAvatar() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (avatar: AvatarId | null) => call(api.PATCH('/api/v1/me', { body: { avatar } })),
    onSuccess: (profile) => client.setQueryData(meKey, profile),
  });
}
