import { faPlugCircleXmark } from '@fortawesome/free-solid-svg-icons';
import type { Schemas } from '@marques/api-client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, call } from '../../shared/api/api';
import { dateTimeText } from '../../shared/lib/dates';
import { useOnline } from '../../shared/lib/hooks';
import { Button } from '../../shared/ui/button';
import { ConfirmDialog } from '../../shared/ui/confirm-dialog';
import { LoadingList } from '../../shared/ui/loading';
import { LoadError, Panel } from '../../shared/ui/screen';
import { useToast } from '../../shared/ui/toasts';
import { useMe } from '../contas/session';

const devicesKey = ['devices'];

export function DevicesPanel() {
  const { timezone } = useMe();
  const client = useQueryClient();
  const toast = useToast();
  const online = useOnline();
  const [asking, setAsking] = useState<Schemas['DeviceSession'] | 'others'>();
  const { data, error, isPending, refetch } = useQuery({
    queryKey: devicesKey,
    queryFn: () => call(api.GET('/api/v1/me/sessions')),
  });
  const disconnect = useMutation({
    mutationFn: (target: Schemas['DeviceSession'] | 'others') =>
      target === 'others'
        ? call(api.POST('/api/v1/me/sessions/revoke-others'))
        : call(api.DELETE('/api/v1/me/sessions/{id}', { params: { path: { id: target.id } } })),
    onSuccess: () => toast('success', 'Aparelho desconectado.'),
    onError: (failure) => toast('error', failure.message),
    onSettled: () => client.invalidateQueries({ queryKey: devicesKey }),
  });
  const others = data?.filter((session) => !session.current) ?? [];
  return (
    <Panel title="Aparelhos conectados">
      {isPending && <LoadingList label="Carregando aparelhos" onRetry={() => void refetch()} />}
      {error && !data && <LoadError error={error} onRetry={() => void refetch()} />}
      <ul className="plain-list">
        {data?.map((session) => (
          <li key={session.id}>
            <div>
              <p className="body-strong">{session.device}</p>
              <p className="muted">
                {session.current
                  ? 'Este aparelho'
                  : `Visto em ${dateTimeText(new Date(session.lastSeenAt), timezone)}, IP ${session.ip}`}
              </p>
            </div>
            {!session.current && (
              <Button
                icon={faPlugCircleXmark}
                className="button-sm"
                aria-label={`Desconectar ${session.device}`}
                disabled={!online}
                onClick={() => setAsking(session)}
              >
                Desconectar
              </Button>
            )}
          </li>
        ))}
      </ul>
      {others.length > 1 && (
        <Button icon={faPlugCircleXmark} disabled={!online} onClick={() => setAsking('others')}>
          Desconectar todos os outros
        </Button>
      )}
      {asking && (
        <ConfirmDialog
          icon={faPlugCircleXmark}
          title={asking === 'others' ? 'Desconectar os outros?' : 'Desconectar o aparelho?'}
          text={
            asking === 'others'
              ? 'Todos os outros aparelhos saem da conta. Este continua conectado.'
              : `${asking.device} sai da conta e para de receber avisos.`
          }
          cancel="Manter conectado"
          confirm="Desconectar"
          onClose={() => setAsking(undefined)}
          onConfirm={() => {
            disconnect.mutate(asking);
            setAsking(undefined);
          }}
        />
      )}
    </Panel>
  );
}
