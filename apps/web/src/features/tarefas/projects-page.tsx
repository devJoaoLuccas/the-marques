import { faArrowLeft, faFolder, faPen, faPlus, faTrash } from '@fortawesome/free-solid-svg-icons';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ApiError } from '../../shared/api/api-error';
import { useOnline } from '../../shared/lib/hooks';
import { Button } from '../../shared/ui/button';
import { ConfirmDialog } from '../../shared/ui/confirm-dialog';
import { Icon } from '../../shared/ui/icon';
import { LoadingList } from '../../shared/ui/loading';
import { EmptyState, LoadError } from '../../shared/ui/screen';
import { useToast } from '../../shared/ui/toasts';
import { NameDialog } from './name-dialog';
import { doneText } from './plan';
import { useTaskActions } from './task-actions-context';
import { TaskList } from './task-card';
import { TasksModule } from './tasks-module';
import {
  useDeleteProject,
  useProject,
  useProjects,
  useSaveProject,
  useShown,
  type Project,
} from './tasks';

const LIST = '/tarefas/projetos';

export const ProjectsPage = () => (
  <TasksModule title="Projetos">
    <Projects />
  </TasksModule>
);

export function ProjectPage() {
  const { id = '' } = useParams();
  return (
    <TasksModule title="Projetos">
      <ProjectDetail id={id} />
    </TasksModule>
  );
}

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

function Projects() {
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
        <h2 className="title-section">Andamento</h2>
        {query.data.length > 0 && add}
      </div>
      {query.data.length > 0 ? (
        <div className="project-grid">
          {query.data.map((project) => (
            <Link key={project.id} className="card project-card" to={`${LIST}/${project.id}`}>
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
  return (
    <NameDialog
      title={project ? 'Editar projeto' : 'Novo projeto'}
      label="Nome do projeto"
      missing="Digite o nome do projeto."
      action={project ? 'Salvar projeto' : 'Criar projeto'}
      maxLength={80}
      current={project?.name}
      save={save}
      onSave={(name) => save.mutate({ id: project?.id, name }, { onSuccess: onClose })}
      onClose={onClose}
    />
  );
}

function ProjectDetail({ id }: { id: string }) {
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
