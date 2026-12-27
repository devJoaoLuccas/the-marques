import {
  faArrowLeft,
  faFloppyDisk,
  faFolder,
  faPen,
  faPlus,
  faTrash,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { useState, type SubmitEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { ApiError } from '../../shared/api/api-error';
import { useOnline } from '../../shared/lib/hooks';
import { Button } from '../../shared/ui/button';
import { ConfirmDialog } from '../../shared/ui/confirm-dialog';
import { Dialog } from '../../shared/ui/dialog';
import { Field } from '../../shared/ui/field';
import { Icon } from '../../shared/ui/icon';
import { LoadingList } from '../../shared/ui/loading';
import { EmptyState, LoadError } from '../../shared/ui/screen';
import { useToast } from '../../shared/ui/toasts';
import { doneText } from './plan';
import { useTaskActions } from './task-actions-context';
import { TaskList } from './task-card';
import {
  useDeleteProject,
  useProject,
  useProjects,
  useSaveProject,
  useShown,
  type Project,
} from './tasks';

const LIST = '/tarefas?ver=projetos';

function Progress({ name, done, total, progress }: Omit<Project, 'id'>) {
  return (
    <>
      <div
        className="meter of-emerald"
        role="progressbar"
        aria-label={`Andamento de ${name}`}
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span style={{ width: `${progress}%` }} />
      </div>
      <p className="muted">
        <span className="value">{progress}%</span>
        {total > 0 ? `, ${doneText(done, total)}` : ', sem tarefas ainda'}
      </p>
    </>
  );
}

export function ProjectsView() {
  const query = useProjects();
  const online = useOnline();
  const [adding, setAdding] = useState(false);
  const retry = () => void query.refetch();
  if (query.isPending) return <LoadingList label="Carregando os projetos" onRetry={retry} />;
  if (!query.data) return <LoadError error={query.error} onRetry={retry} />;
  const add = (
    <Button icon={faPlus} disabled={!online} onClick={() => setAdding(true)}>
      Novo projeto
    </Button>
  );
  return (
    <section className="section">
      <div className="section-head">
        <h2 className="title-section">Projetos</h2>
        {query.data.length > 0 && add}
      </div>
      {query.data.length > 0 ? (
        <div className="project-grid">
          {query.data.map((project) => (
            <Link
              key={project.id}
              className="card project-card"
              to={`${LIST}&projeto=${project.id}`}
            >
              <span className="body-strong">{project.name}</span>
              <Progress {...project} />
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={faFolder}
          title="Nenhum projeto"
          text="Um projeto junta tarefas do mesmo assunto e mostra quanto já foi feito."
        >
          {add}
        </EmptyState>
      )}
      {adding && <ProjectForm onClose={() => setAdding(false)} />}
    </section>
  );
}

function ProjectForm({ project, onClose }: { project?: Project; onClose: () => void }) {
  const save = useSaveProject();
  const online = useOnline();
  const [name, setName] = useState(project?.name ?? '');
  const [empty, setEmpty] = useState(false);
  const problem = save.error instanceof ApiError ? save.error.field('name') : undefined;
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    if (save.isPending || !online) return;
    if (name.trim()) save.mutate({ id: project?.id, name: name.trim() }, { onSuccess: onClose });
    else setEmpty(true);
  };
  return (
    <Dialog
      icon={project ? faPen : faPlus}
      title={project ? 'Editar projeto' : 'Novo projeto'}
      onClose={onClose}
    >
      <form className="form" noValidate onSubmit={submit}>
        <Field
          label="Nome do projeto"
          value={name}
          maxLength={80}
          autoFocus
          error={empty ? 'Digite o nome do projeto.' : (problem ?? save.error?.message)}
          onChange={(e) => {
            setName(e.target.value);
            setEmpty(false);
          }}
        />
        <div className="dialog-actions">
          <Button icon={faXmark} onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="submit"
            icon={project ? faFloppyDisk : faPlus}
            kind="primary"
            disabled={!online}
            loading={save.isPending}
          >
            {project ? 'Salvar projeto' : 'Criar projeto'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function ProjectView({ id }: { id: string }) {
  const query = useProject(id);
  const online = useOnline();
  const toast = useToast();
  const navigate = useNavigate();
  const { create } = useTaskActions();
  const remove = useDeleteProject();
  const [open, setOpen] = useState<'edit' | 'delete'>();
  const tasks = useShown(query.data?.tasks ?? [], (task) => task.projectId === id);
  const retry = () => void query.refetch();
  const back = (
    <Link className="button button-ghost" to={LIST}>
      <Icon icon={faArrowLeft} />
      Todos os projetos
    </Link>
  );
  if (query.isPending) return <LoadingList label="Carregando o projeto" onRetry={retry} />;
  if (!query.data) {
    const gone = query.error instanceof ApiError && query.error.status === 404;
    if (!gone) return <LoadError error={query.error} onRetry={retry} />;
    return (
      <EmptyState icon={faFolder} title="Projeto não encontrado" text="Ele pode ter sido excluído.">
        {back}
      </EmptyState>
    );
  }
  const project = query.data;
  const groups = [
    ['Abertas', tasks.filter((task) => !task.completedAt)],
    ['Concluídas', tasks.filter((task) => task.completedAt)],
  ] as const;
  return (
    <section className="section">
      <div className="actions">{back}</div>
      <div className="card">
        <h2 className="title-section">{project.name}</h2>
        <Progress {...project} />
        <div className="actions">
          <Button icon={faPlus} kind="soft" onClick={() => create({ projectId: id })}>
            Nova tarefa neste projeto
          </Button>
          <Button icon={faPen} disabled={!online} onClick={() => setOpen('edit')}>
            Editar projeto
          </Button>
          <Button icon={faTrash} kind="danger" disabled={!online} onClick={() => setOpen('delete')}>
            Excluir projeto
          </Button>
        </div>
      </div>
      {groups.map(
        ([title, mine]) =>
          mine.length > 0 && (
            <section key={title} className="section">
              <h3 className="body-strong">{title}</h3>
              <TaskList tasks={mine} withDate />
            </section>
          ),
      )}
      {open === 'edit' && <ProjectForm project={project} onClose={() => setOpen(undefined)} />}
      {open === 'delete' && (
        <ConfirmDialog
          icon={faTrash}
          title="Excluir projeto?"
          text="As tarefas dele continuam, sem projeto. O projeto não pode ser recuperado."
          cancel="Cancelar"
          confirm="Excluir projeto"
          onClose={() => setOpen(undefined)}
          onConfirm={() => {
            setOpen(undefined);
            remove.mutate(id, {
              onSuccess: () => {
                toast('success', 'Projeto excluído.');
                void navigate(LIST, { replace: true });
              },
              onError: (error) => toast('error', error.message),
            });
          }}
        />
      )}
    </section>
  );
}
