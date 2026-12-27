import { faCheck, faLayerGroup } from '@fortawesome/free-solid-svg-icons';
import { useState } from 'react';
import { Outlet } from 'react-router';
import { Button } from '../../shared/ui/button';
import { Screen } from '../../shared/ui/screen';
import { useToast } from '../../shared/ui/toasts';
import { useMe } from '../contas/session';
import { ModuleGrid } from './module-grid';
import { MODULES, type ModuleId } from './modules';
import { useSaveModules } from './save-modules';

/** Segunda pergunta do primeiro acesso: o que a pessoa quer usar no app. */
export function FirstModules() {
  const me = useMe();
  const [done, setDone] = useState(false);
  return me.askModules && !done ? <ChooseModules onDone={() => setDone(true)} /> : <Outlet />;
}

function ChooseModules({ onDone }: { onDone: () => void }) {
  const toast = useToast();
  const save = useSaveModules();
  const [chosen, setChosen] = useState<ModuleId[]>([]);
  const confirm = () =>
    save.mutate(chosen, {
      onSuccess: onDone,
      onError: (error) => toast('error', error.message),
    });
  const takeAll = () => {
    // Nunca prende a pessoa: se não der para guardar agora, a pergunta volta outro dia.
    save.mutate(MODULES.map(({ id }) => id));
    onDone();
  };
  return (
    <main className="main first-access">
      <Screen
        title="O que você quer usar?"
        subtitle="Só os módulos escolhidos aparecem no menu. Você pode mudar depois, em Ajustes."
      >
        <ModuleGrid chosen={chosen} disabled={save.isPending} onChange={setChosen} />
        <div className="actions first-access-actions">
          <Button
            icon={faCheck}
            kind="primary"
            disabled={chosen.length === 0}
            loading={save.isPending}
            onClick={confirm}
          >
            Continuar
          </Button>
          <Button icon={faLayerGroup} kind="ghost" disabled={save.isPending} onClick={takeAll}>
            Usar todos
          </Button>
        </div>
      </Screen>
    </main>
  );
}
