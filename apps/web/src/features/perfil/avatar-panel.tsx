import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, call } from '../../shared/api/api';
import { meKey } from '../../shared/api/query-client';
import { useOnline } from '../../shared/lib/hooks';
import { Panel } from '../../shared/ui/screen';
import { useToast } from '../../shared/ui/toasts';
import { useMe } from '../contas/session';
import { Avatar } from './avatar';
import { AVATAR_IDS, AVATARS, type AvatarId } from './avatars';

export function AvatarPanel() {
  const me = useMe();
  const client = useQueryClient();
  const toast = useToast();
  const online = useOnline();
  const save = useMutation({
    mutationFn: (avatar: AvatarId | null) => call(api.PATCH('/api/v1/me', { body: { avatar } })),
    onSuccess: (profile) => client.setQueryData(meKey, profile),
    onError: (error) => toast('error', error.message),
  });
  // Enquanto salva, a escolha nova já aparece marcada.
  const chosen = save.isPending ? save.variables : (me.avatar ?? null);
  const option = (id: AvatarId | null, name: string, detail?: string) => (
    <button
      key={name}
      type="button"
      className="avatar-option"
      aria-pressed={chosen === id}
      disabled={!online}
      onClick={() => {
        if (chosen !== id && !save.isPending) save.mutate(id);
      }}
    >
      <Avatar person={{ name: me.name, avatar: id }} />
      <span>{name}</span>
      {detail && <small>{detail}</small>}
    </button>
  );
  return (
    <Panel title="Seu ícone">
      {(['Batfamília', 'Vilões'] as const).map((group) => (
        <div key={group} className="stack" role="group" aria-label={group}>
          <h3 className="body-strong">{group}</h3>
          <div className="avatar-grid">
            {group === 'Batfamília' && option(null, 'Inicial do nome')}
            {AVATAR_IDS.filter((id) => AVATARS[id].group === group).map((id) =>
              option(id, AVATARS[id].name, AVATARS[id].detail),
            )}
          </div>
        </div>
      ))}
    </Panel>
  );
}
