import { faEnvelope, faEnvelopeOpen } from '@fortawesome/free-solid-svg-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, call } from '../../shared/api/api';
import { meKey } from '../../shared/api/query-client';
import { useOnline } from '../../shared/lib/hooks';
import { Button } from '../../shared/ui/button';
import { Panel } from '../../shared/ui/screen';
import { useToast } from '../../shared/ui/toasts';
import { useMe } from '../contas/session';

export function DigestPanel() {
  const { emailDigest, email, modules } = useMe();
  const client = useQueryClient();
  const toast = useToast();
  const online = useOnline();
  const save = useMutation({
    mutationFn: (on: boolean) => call(api.PATCH('/api/v1/me', { body: { emailDigest: on } })),
    onSuccess: (profile) => {
      client.setQueryData(meKey, profile);
      toast('success', profile.emailDigest ? 'Resumo ligado.' : 'Resumo desligado.');
    },
    onError: (error) => toast('error', error.message),
  });
  if (!modules.includes('tarefas')) return null;
  return (
    <Panel title="Resumo por e-mail">
      <p>
        {emailDigest
          ? `Às 8h, você recebe em ${email} o que vence hoje, o que vence em até 3 dias e o que atrasou. Sem nada a avisar, nenhum e-mail sai.`
          : 'Receba às 8h, por e-mail, o que vence hoje, o que vence em até 3 dias e o que atrasou.'}
      </p>
      <p className="muted">Os títulos das tarefas aparecem no e-mail.</p>
      <div className="actions">
        <Button
          icon={emailDigest ? faEnvelopeOpen : faEnvelope}
          kind={emailDigest ? 'secondary' : 'primary'}
          disabled={!online}
          loading={save.isPending}
          onClick={() => save.mutate(!emailDigest)}
        >
          {emailDigest ? 'Desligar resumo' : 'Ligar resumo'}
        </Button>
      </div>
    </Panel>
  );
}
