import { faCheck, faListCheck, faPen, faRotateLeft } from '@fortawesome/free-solid-svg-icons';
import { fullDay } from '../../shared/lib/day';
import { useNow, useOnline } from '../../shared/lib/hooks';
import { Button } from '../../shared/ui/button';
import { Dialog } from '../../shared/ui/dialog';
import { Facts } from '../../shared/ui/facts';
import { deadlineOf, isLate, repeatName, slotName, type Task } from './plan';
import { useTaskActions } from './task-actions-context';
import { useCategoryName, useProjects } from './tasks';

interface Props {
  task: Task;
  onEdit: () => void;
  onClose: () => void;
}

export function TaskDetails({ task, onEdit, onClose }: Props) {
  const online = useOnline();
  const { setDone } = useTaskActions();
  const late = isLate(task, useNow());
  const project = useProjects().data?.find(({ id }) => id === task.projectId);
  const category = useCategoryName(task.categoryId);
  const deadline = deadlineOf(task);
  const open = late ? 'Atrasada' : 'Aberta';
  return (
    <Dialog icon={faListCheck} title={task.title} onClose={onClose}>
      <Facts
        facts={[
          ['Situação', task.completedAt ? 'Concluída' : open],
          ['Dia', task.date ? fullDay(task.date) : 'Sem dia'],
          ['Período', task.date && [slotName(task.period), task.time].filter(Boolean).join(', ')],
          ['Prazo', deadline ? fullDay(deadline) : 'Sem prazo'],
          ['Projeto', project?.name ?? 'Sem projeto'],
          ['Categoria', category ?? 'Sem categoria'],
          ['Repete', task.repeat && repeatName(task.repeat)],
          ['Notas', task.notes],
        ]}
      />
      <div className="dialog-actions">
        <Button icon={faPen} onClick={onEdit}>
          Editar
        </Button>
        <Button
          icon={task.completedAt ? faRotateLeft : faCheck}
          kind={task.completedAt ? 'secondary' : 'success'}
          disabled={!online}
          onClick={() => {
            onClose();
            setDone(task, !task.completedAt);
          }}
        >
          {task.completedAt ? 'Reabrir' : 'Concluir'}
        </Button>
      </div>
    </Dialog>
  );
}
