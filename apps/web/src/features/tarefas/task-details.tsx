import {
  faCalendarDays,
  faCheck,
  faClock,
  faFlag,
  faFolder,
  faListCheck,
  faNoteSticky,
  faRepeat,
  faRotateLeft,
  faTag,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { useState } from 'react';
import { fullDay } from '../../shared/lib/day';
import { useNow, useOnline } from '../../shared/lib/hooks';
import { Button } from '../../shared/ui/button';
import { ConfirmDialog } from '../../shared/ui/confirm-dialog';
import { Dialog } from '../../shared/ui/dialog';
import { Facts } from '../../shared/ui/facts';
import { Icon } from '../../shared/ui/icon';
import { Checklist } from './checklist';
import { deadlineOf, isLate, repeatName, slotName, type Task } from './plan';
import { useTaskActions } from './task-actions-context';
import { useCategoryName, useProjects } from './tasks';

interface Props {
  task: Task;
  onClose: () => void;
}

export function TaskDetails({ task, onClose }: Props) {
  const online = useOnline();
  const { setDone } = useTaskActions();
  const late = isLate(task, useNow());
  const project = useProjects().data?.find(({ id }) => id === task.projectId);
  const category = useCategoryName(task.categoryId);
  const deadline = deadlineOf(task);
  const [items, setItems] = useState(task.items);
  const [asking, setAsking] = useState(false);
  const check = (id: string, done: boolean) => {
    const next = items.map((item) => (item.id === id ? { ...item, done } : item));
    setItems((current) => current.map((item) => (item.id === id ? { ...item, done } : item)));
    if (done && !task.completedAt && next.every((item) => item.done)) setAsking(true);
  };
  const open = late ? 'Atrasada' : 'Aberta';
  const tone = late ? 'is-robin' : '';
  if (asking) {
    return (
      <ConfirmDialog
        safe
        icon={faCheck}
        title="Concluir a tarefa?"
        text={`Todos os itens de ${task.title} foram marcados.`}
        confirm="Concluir"
        cancel="Ainda não"
        onConfirm={() => {
          onClose();
          setDone(task, true);
        }}
        onClose={() => setAsking(false)}
      />
    );
  }
  return (
    <Dialog icon={faListCheck} title={task.title} onClose={onClose}>
      <p>
        <span className={`badge ${tone}`.trim()}>
          <Icon icon={task.completedAt ? faCheck : faClock} />
          {task.completedAt ? 'Concluída' : open}
        </span>
      </p>
      {items.length > 0 && <Checklist task={task} items={items} onCheck={check} />}
      <Facts
        facts={[
          { icon: faCalendarDays, name: 'Dia', value: task.date ? fullDay(task.date) : 'Sem dia' },
          { icon: faFlag, name: 'Prazo', value: deadline ? fullDay(deadline) : 'Sem prazo' },
          ...(task.date
            ? [
                {
                  icon: faClock,
                  name: 'Período',
                  value: [slotName(task.period), task.time].filter(Boolean).join(', '),
                },
              ]
            : []),
          {
            icon: faRepeat,
            name: 'Repetição',
            value: task.repeat ? repeatName(task.repeat) : 'Não repete',
          },
          { icon: faFolder, name: 'Projeto', value: project?.name ?? 'Sem projeto' },
          { icon: faTag, name: 'Categoria', value: category ?? 'Sem categoria' },
          { icon: faNoteSticky, name: 'Notas', value: task.notes || 'Sem notas', wide: true },
        ]}
      />
      <div className="dialog-actions">
        <Button icon={faXmark} onClick={onClose}>
          Fechar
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
