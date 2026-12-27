import { faRotateLeft, faTrash, faXmark } from '@fortawesome/free-solid-svg-icons';
import { Button } from '../../shared/ui/button';
import { Dialog } from '../../shared/ui/dialog';
import { useToast } from '../../shared/ui/toasts';
import type { Task } from './plan';
import { useDeleteTask, useRestoreTask, type Scope } from './tasks';

export function DeleteTask({ task, onClose }: { task: Task; onClose: () => void }) {
  const toast = useToast();
  const remove = useDeleteTask();
  const restore = useRestoreTask();
  const failed = (error: Error) => toast('error', error.message);
  const confirm = (scope: Scope) =>
    remove.mutate(
      { id: task.id, scope },
      {
        onSuccess: () => {
          onClose();
          toast('success', 'A tarefa foi para a lixeira.', {
            icon: faRotateLeft,
            label: 'Desfazer',
            run: () => void restore.mutateAsync(task.id).catch(failed),
          });
        },
        onError: (error) => {
          onClose();
          failed(error);
        },
      },
    );
  return (
    <Dialog icon={faTrash} tone="robin" title="Excluir tarefa?" onClose={onClose}>
      <p>
        {task.repeat
          ? 'Ela se repete. Se excluir também as próximas, só esta poderá voltar da lixeira.'
          : 'Ela fica na lixeira por 30 dias e pode voltar.'}
      </p>
      <div className="dialog-actions">
        <Button icon={faXmark} onClick={onClose}>
          Cancelar
        </Button>
        {task.repeat && (
          <Button
            icon={faTrash}
            kind="danger"
            loading={remove.isPending}
            onClick={() => confirm('following')}
          >
            Esta e as próximas
          </Button>
        )}
        <Button
          icon={faTrash}
          kind="danger-solid"
          loading={remove.isPending}
          onClick={() => confirm('one')}
        >
          {task.repeat ? 'Só esta' : 'Excluir tarefa'}
        </Button>
      </div>
    </Dialog>
  );
}
