import { faCheck, faForward } from '@fortawesome/free-solid-svg-icons';
import { useState } from 'react';
import { Outlet } from 'react-router';
import { Button } from '../../shared/ui/button';
import { Screen } from '../../shared/ui/screen';
import { useToast } from '../../shared/ui/toasts';
import { useMe } from '../contas/session';
import { AvatarGrid } from './avatar-grid';
import type { AvatarId } from './avatars';
import { useSaveAvatar } from './save-avatar';

/** No primeiro acesso, pergunta o ícone antes de abrir a tela que a pessoa queria. */
export function FirstAvatar() {
  const me = useMe();
  const [done, setDone] = useState(false);
  return me.askAvatar && !done ? <ChooseAvatar onDone={() => setDone(true)} /> : <Outlet />;
}

function ChooseAvatar({ onDone }: { onDone: () => void }) {
  const me = useMe();
  const toast = useToast();
  const save = useSaveAvatar();
  const [chosen, setChosen] = useState<AvatarId>();
  const confirm = () => {
    if (!chosen) return;
    save.mutate(chosen, {
      onSuccess: onDone,
      onError: (error) => toast('error', error.message),
    });
  };
  const skip = () => {
    // Pular nunca prende a pessoa: se não der para guardar agora, a pergunta volta outro dia.
    save.mutate(null);
    onDone();
  };
  return (
    <main className="main first-avatar">
      <Screen
        title="Escolha seu ícone"
        subtitle="Ele aparece no menu e na tela Hoje. Você pode trocar depois, em Ajustes."
      >
        <AvatarGrid
          name={me.name}
          chosen={chosen}
          disabled={save.isPending}
          onChoose={(avatar) => setChosen(avatar ?? undefined)}
        />
        <div className="actions first-avatar-actions">
          <Button
            icon={faCheck}
            kind="primary"
            disabled={!chosen}
            loading={save.isPending}
            onClick={confirm}
          >
            Continuar
          </Button>
          <Button icon={faForward} kind="ghost" disabled={save.isPending} onClick={skip}>
            Pular por enquanto
          </Button>
        </div>
      </Screen>
    </main>
  );
}
