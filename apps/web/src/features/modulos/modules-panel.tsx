import { faToggleOff, faToggleOn } from '@fortawesome/free-solid-svg-icons';
import { useState } from 'react';
import { useOnline } from '../../shared/lib/hooks';
import { ConfirmDialog } from '../../shared/ui/confirm-dialog';
import { Panel } from '../../shared/ui/screen';
import { useToast } from '../../shared/ui/toasts';
import { useMe } from '../contas/session';
import { ModuleGrid } from './module-grid';
import type { AppModule, ModuleId } from './modules';
import { useSaveModules } from './save-modules';

export function ModulesPanel() {
  const me = useMe();
  const toast = useToast();
  const online = useOnline();
  const save = useSaveModules();
  const [asking, setAsking] = useState<{ modules: ModuleId[]; changed: AppModule }>();
  const close = () => setAsking(undefined);
  return (
    <Panel title="Módulos">
      <p>Só os módulos marcados aparecem no menu. Desmarcar não apaga nada.</p>
      <ModuleGrid
        // Enquanto salva, a escolha nova já aparece marcada.
        chosen={save.isPending ? save.variables : me.modules}
        disabled={!online}
        onChange={(modules, changed) => {
          if (save.isPending) return;
          if (modules.length === 0) toast('error', 'Deixe pelo menos um módulo marcado.');
          else setAsking({ modules, changed });
        }}
      />
      {asking && (
        <ConfirmModule
          module={asking.changed}
          turningOn={asking.modules.includes(asking.changed.id)}
          onClose={close}
          onConfirm={() => {
            close();
            save.mutate(asking.modules, { onError: (error) => toast('error', error.message) });
          }}
        />
      )}
    </Panel>
  );
}

interface ConfirmProps {
  module: AppModule;
  turningOn: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

function ConfirmModule({ module: { id, title }, turningOn, ...actions }: ConfirmProps) {
  const alerts = id === 'tarefas' ? ' Os avisos de tarefas atrasadas param.' : '';
  return (
    <ConfirmDialog
      safe
      icon={turningOn ? faToggleOn : faToggleOff}
      title={`${turningOn ? 'Ativar' : 'Desativar'} ${title}?`}
      text={
        turningOn
          ? 'O módulo passa a aparecer no menu.'
          : `O módulo sai do menu, mas nada é apagado.${alerts} Você pode ativar de novo quando quiser.`
      }
      cancel="Cancelar"
      confirm={turningOn ? 'Ativar' : 'Desativar'}
      {...actions}
    />
  );
}
