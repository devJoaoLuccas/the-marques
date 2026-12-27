import { faRotateLeft, faTrash } from '@fortawesome/free-solid-svg-icons';
import { dateTimeText } from '../../shared/lib/dates';
import { useOnline } from '../../shared/lib/hooks';
import { Button } from '../../shared/ui/button';
import { LoadingList } from '../../shared/ui/loading';
import { EmptyState, LoadError, Panel } from '../../shared/ui/screen';
import { useToast } from '../../shared/ui/toasts';
import { useMe } from '../contas/session';
import { useRestoreTask, useTrash } from './tasks';

export function TrashView() {
  const { timezone } = useMe();
  const query = useTrash();
  const online = useOnline();
  const toast = useToast();
  const restore = useRestoreTask();
  const retry = () => void query.refetch();
  if (query.isPending) return <LoadingList label="Carregando a lixeira" onRetry={retry} />;
  if (!query.data) return <LoadError error={query.error} onRetry={retry} />;
  if (query.data.length === 0) {
    return (
      <EmptyState
        icon={faTrash}
        title="Lixeira vazia"
        text="Uma tarefa excluída fica aqui por 30 dias."
      />
    );
  }
  return (
    <Panel title="Lixeira">
      <p>Depois de 30 dias, a tarefa é apagada de vez.</p>
      <ul className="plain-list">
        {query.data.map(({ id, title, deletedAt }) => (
          <li key={id}>
            <div>
              <p className="body-strong">{title}</p>
              <p className="muted">Excluída em {dateTimeText(new Date(deletedAt), timezone)}</p>
            </div>
            <Button
              icon={faRotateLeft}
              aria-label={`Restaurar ${title}`}
              disabled={!online}
              loading={restore.isPending && restore.variables === id}
              onClick={() =>
                restore.mutate(id, {
                  onSuccess: () => toast('success', 'A tarefa voltou.'),
                  onError: (error) => toast('error', error.message),
                })
              }
            >
              Restaurar
            </Button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
