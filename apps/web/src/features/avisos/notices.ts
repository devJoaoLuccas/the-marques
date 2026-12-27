import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { api, call } from '../../shared/api/api';
import { syncPush } from './push';

export const noticesKey = ['notices'] as const;

export const useNotices = () =>
  useQuery({
    queryKey: noticesKey,
    queryFn: () => call(api.GET('/api/v1/notices')),
    // Um aviso chega sem a pessoa fazer nada: a central confere ao abrir e a cada minuto.
    staleTime: 0,
    refetchInterval: 60_000,
  });

export function useMarkAllRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => call(api.POST('/api/v1/notices/read-all')),
    onSettled: () => client.invalidateQueries({ queryKey: noticesKey }),
  });
}

/** Mantém o registro do aparelho em dia e atualiza a central quando um aviso chega. */
export function useNoticeSync() {
  const client = useQueryClient();
  useEffect(() => {
    void syncPush().catch(() => undefined);
    if (!('serviceWorker' in navigator)) return undefined;
    const refresh = (event: MessageEvent<{ type?: string } | null>) => {
      if (event.data?.type === 'aviso') void client.invalidateQueries({ queryKey: noticesKey });
    };
    navigator.serviceWorker.addEventListener('message', refresh);
    return () => navigator.serviceWorker.removeEventListener('message', refresh);
  }, [client]);
}
