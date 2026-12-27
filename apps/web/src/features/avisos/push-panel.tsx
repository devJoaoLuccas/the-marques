import { faBell, faBellSlash, faPaperPlane } from '@fortawesome/free-solid-svg-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, call } from '../../shared/api/api';
import { useOnline } from '../../shared/lib/hooks';
import { Button } from '../../shared/ui/button';
import { Panel } from '../../shared/ui/screen';
import { useToast } from '../../shared/ui/toasts';
import { useConfig } from '../contas/session';
import { noticesKey } from './notices';
import { disablePush, enablePush, pushState, type PushState } from './push';

const TEXT: Record<PushState, string> = {
  on: 'Este aparelho recebe os lembretes, mesmo com o app fechado.',
  off: 'Receba os lembretes neste aparelho, mesmo com o app fechado.',
  denied:
    'Os avisos estão bloqueados. Libere as notificações deste site nas configurações do navegador e volte aqui.',
  'needs-install': 'No iPhone e no iPad, os avisos funcionam depois de instalar o app.',
  unsupported: 'Este navegador não oferece avisos. Eles continuam na central, dentro do app.',
};
const stateKey = ['push-state'];

export function PushPanel() {
  const client = useQueryClient();
  const toast = useToast();
  const online = useOnline();
  const { data: config } = useConfig();
  const { data: state } = useQuery({ queryKey: stateKey, queryFn: pushState, gcTime: 0 });
  const change = useMutation({
    mutationFn: () => (state === 'on' ? disablePush() : enablePush(config?.vapidPublicKey ?? '')),
    onSuccess: (next) => client.setQueryData(stateKey, next),
    onError: (error) => toast('error', error.message),
  });
  const test = useMutation({
    mutationFn: () => call(api.POST('/api/v1/notices/test')),
    onSuccess: () => {
      toast('success', 'Aviso de teste enviado. Ele chega em alguns segundos.');
      setTimeout(() => void client.invalidateQueries({ queryKey: noticesKey }), 2_000);
    },
    onError: (error) => toast('error', error.message),
  });
  if (!state) return null;
  const canChange = state === 'on' || state === 'off';
  return (
    <Panel title="Avisos">
      <p>{TEXT[state]}</p>
      <div className="actions">
        {canChange && (
          <Button
            icon={state === 'on' ? faBellSlash : faBell}
            kind={state === 'on' ? 'secondary' : 'primary'}
            disabled={!online || !config}
            loading={change.isPending}
            onClick={() => change.mutate()}
          >
            {state === 'on' ? 'Desativar neste aparelho' : 'Ativar avisos'}
          </Button>
        )}
        <Button
          icon={faPaperPlane}
          disabled={!online}
          loading={test.isPending}
          onClick={() => test.mutate()}
        >
          Enviar aviso de teste
        </Button>
      </div>
    </Panel>
  );
}
