import { useOnline } from '../../shared/lib/hooks';
import { Panel } from '../../shared/ui/screen';
import { useToast } from '../../shared/ui/toasts';
import { useMe } from '../contas/session';
import { AvatarGrid } from './avatar-grid';
import { useSaveAvatar } from './save-avatar';

export function AvatarPanel() {
  const me = useMe();
  const toast = useToast();
  const online = useOnline();
  const save = useSaveAvatar();
  // Enquanto salva, a escolha nova já aparece marcada.
  const chosen = save.isPending ? save.variables : (me.avatar ?? null);
  return (
    <Panel title="Seu ícone">
      <AvatarGrid
        withInitial
        name={me.name}
        chosen={chosen}
        disabled={!online}
        onChoose={(avatar) => {
          if (chosen === avatar || save.isPending) return;
          save.mutate(avatar, { onError: (error) => toast('error', error.message) });
        }}
      />
    </Panel>
  );
}
