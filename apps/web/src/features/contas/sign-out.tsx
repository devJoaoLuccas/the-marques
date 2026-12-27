import { faRightFromBracket } from '@fortawesome/free-solid-svg-icons';
import { useState } from 'react';
import { ConfirmDialog } from '../../shared/ui/confirm-dialog';
import { useToast } from '../../shared/ui/toasts';
import { useSignOut } from './session';

/** Sair sempre passa por uma confirmação. Quem usa mostra o `dialog` junto do botão. */
export function useAskSignOut() {
  const signOut = useSignOut();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const dialog = asking && (
    <ConfirmDialog
      icon={faRightFromBracket}
      title="Sair do aplicativo?"
      text="Para ver seus dados de novo neste aparelho, você vai precisar entrar na conta."
      cancel="Ficar"
      confirm="Sair"
      onClose={() => setAsking(false)}
      onConfirm={() => {
        setAsking(false);
        signOut.mutate(undefined, { onError: (error) => toast('error', error.message) });
      }}
    />
  );
  return { ask: () => setAsking(true), isPending: signOut.isPending, dialog };
}
