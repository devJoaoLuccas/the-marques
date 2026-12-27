import { useOnline } from '../../shared/lib/hooks';
import { Panel } from '../../shared/ui/screen';
import { useToast } from '../../shared/ui/toasts';
import { useMe } from '../contas/session';
import { ModuleGrid } from './module-grid';
import { useSaveModules } from './save-modules';

export function ModulesPanel() {
  const me = useMe();
  const toast = useToast();
  const online = useOnline();
  const save = useSaveModules();
  return (
    <Panel title="Módulos">
      <p>Só os módulos marcados aparecem no menu. Desmarcar não apaga nada.</p>
      <ModuleGrid
        // Enquanto salva, a escolha nova já aparece marcada.
        chosen={save.isPending ? save.variables : me.modules}
        disabled={!online}
        onChange={(modules) => {
          if (save.isPending) return;
          if (modules.length === 0) {
            toast('error', 'Deixe pelo menos um módulo marcado.');
            return;
          }
          save.mutate(modules, { onError: (error) => toast('error', error.message) });
        }}
      />
    </Panel>
  );
}
