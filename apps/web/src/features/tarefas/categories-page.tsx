import {
  faChevronDown,
  faClock,
  faPen,
  faPlus,
  faTag,
  faTrash,
} from '@fortawesome/free-solid-svg-icons';
import { useState, type CSSProperties } from 'react';
import { useSearchParams } from 'react-router';
import { isDay, todayIn, type Day } from '../../shared/lib/day';
import { useNow, useOnline } from '../../shared/lib/hooks';
import { Button } from '../../shared/ui/button';
import { ConfirmDialog } from '../../shared/ui/confirm-dialog';
import { Icon } from '../../shared/ui/icon';
import { LoadingList } from '../../shared/ui/loading';
import { EmptyState, LoadError } from '../../shared/ui/screen';
import { useToast } from '../../shared/ui/toasts';
import { useMe } from '../contas/session';
import { NameDialog } from './name-dialog';
import { PeriodPicker, periodRange, type PeriodUnit } from './period-picker';
import { TasksModule } from './tasks-module';
import {
  useCategories,
  useDeleteCategory,
  useMetrics,
  useSaveCategory,
  type Category,
  type CategoryMetric,
} from './tasks';

const UNITS: [PeriodUnit, string][] = [
  ['semana', 'Semana'],
  ['mes', 'Mês'],
  ['ano', 'Ano'],
];

export const CategoriesPage = () => (
  <TasksModule title="Categorias">
    <div className="columns">
      <Metrics />
      <Settings />
    </div>
  </TasksModule>
);

/** O período fica no endereço, como na tela de tarefas. */
function Metrics() {
  const { timezone } = useMe();
  const today = todayIn(timezone, useNow());
  const [params, setParams] = useSearchParams();
  const asked = params.get('dia');
  const day = isDay(asked) ? asked : today;
  const unit = UNITS.find(([value]) => value === params.get('periodo'))?.[0] ?? 'mes';
  const go = (periodo: PeriodUnit, dia: Day) =>
    setParams(dia === today ? { periodo } : { periodo, dia }, { replace: true });
  return (
    <section className="section" aria-label="Métricas">
      <div className="toolbar">
        <div>
          <PeriodPicker unit={unit} day={day} today={today} onGo={(to) => go(unit, to)} />
        </div>
        <div className="button-group" role="group" aria-label="Período">
          {UNITS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              className="button"
              aria-pressed={unit === value}
              onClick={() => go(value, day)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <Numbers range={periodRange(unit, day)} />
    </section>
  );
}

function Numbers({ range: [from, to] }: { range: [Day, Day] }) {
  const query = useMetrics(from, to);
  const retry = () => void query.refetch();
  if (query.isPending) return <LoadingList label="Carregando as métricas" onRetry={retry} />;
  if (!query.data) return <LoadError error={query.error} onRetry={retry} />;
  const { done, late, categories } = query.data;
  return (
    <>
      <div className="stats">
        <div className="card stat">
          <span className="muted">Concluídas no período</span>
          <span className="value-lg">{done}</span>
        </div>
        <div className="card stat">
          <span className="muted">Planejadas e atrasadas</span>
          <span className="value-lg">{late}</span>
        </div>
      </div>
      <div className="card">
        <h3 className="body-strong">Concluídas por categoria</h3>
        {categories.length > 0 ? (
          <ul className="bars">
            {categories.map((category) => (
              <CategoryBar key={category.id} category={category} total={done} />
            ))}
          </ul>
        ) : (
          <p className="muted">Conclua uma tarefa para ver os números deste período.</p>
        )}
      </div>
    </>
  );
}

type Row = Pick<CategoryMetric, 'done' | 'late'>;

function Bar({ name, total, row: { done, late } }: { name: string; total: number; row: Row }) {
  const share = total === 0 ? 0 : Math.round((done * 100) / total);
  return (
    <>
      <div className="row">
        <span className="bar-name">{name}</span>
        <span>
          <span className="value">{done}</span> <span className="muted">{share}%</span>
        </span>
      </div>
      <div className="bar-track" aria-hidden="true">
        {done > 0 && <div className="bar-fill" style={{ '--v': share } as CSSProperties} />}
      </div>
      {late > 0 && (
        <span className="over">
          <Icon icon={faClock} />
          {late} {late === 1 ? 'atrasada' : 'atrasadas'}
        </span>
      )}
    </>
  );
}

/** Todas as barras são partes do mesmo total: dá para comparar uma com a outra. */
function CategoryBar({ category, total }: { category: CategoryMetric; total: number }) {
  const { subcategories } = category;
  return (
    <li className="bar-row">
      <Bar name={category.name ?? 'Sem categoria'} total={total} row={category} />
      {subcategories.length > 0 && (
        <details className="bar-more">
          <summary>
            Subcategorias
            <span className="visually-hidden"> de {category.name}</span>
            <Icon icon={faChevronDown} />
          </summary>
          <ul className="bar-subs">
            {subcategories.map((sub) => (
              <li key={sub.id} className="bar-row">
                <Bar name={sub.name ?? 'Sem subcategoria'} total={total} row={sub} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

interface Item {
  id: string;
  name: string;
}
type Open = { kind: 'new'; parent?: Item } | { kind: 'edit' | 'delete'; item: Item; sub: boolean };

/** Criar, mudar o nome e excluir categorias e subcategorias. */
function Settings() {
  const query = useCategories();
  const online = useOnline();
  const toast = useToast();
  // Fica aqui, e não na janela: ela já fechou quando a resposta chega.
  const remove = useDeleteCategory();
  const [open, setOpen] = useState<Open>();
  const close = () => setOpen(undefined);
  const retry = () => void query.refetch();
  if (query.isPending) return <LoadingList label="Carregando as categorias" onRetry={retry} />;
  if (!query.data) return <LoadError error={query.error} onRetry={retry} />;
  const add = (
    <Button
      icon={faPlus}
      kind="primary"
      disabled={!online}
      onClick={() => setOpen({ kind: 'new' })}
    >
      Nova categoria
    </Button>
  );
  return (
    <section className="section">
      <div className="section-head">
        <h2 className="title-section">Suas categorias</h2>
        {query.data.length > 0 && add}
      </div>
      {query.data.length > 0 ? (
        query.data.map((category) => (
          <CategoryItem key={category.id} category={category} onOpen={setOpen} />
        ))
      ) : (
        <EmptyState
          icon={faTag}
          title="Nenhuma categoria"
          text="Uma categoria diz que tipo de trabalho é a tarefa, como Reuniões ou Estudo."
        >
          {add}
        </EmptyState>
      )}
      {open?.kind === 'new' && <CategoryForm parent={open.parent} onClose={close} />}
      {open?.kind === 'edit' && <CategoryForm item={open.item} sub={open.sub} onClose={close} />}
      {open?.kind === 'delete' && (
        <DeleteCategory
          item={open.item}
          sub={open.sub}
          onClose={close}
          onConfirm={() => {
            close();
            remove.mutate(open.item.id, {
              onSuccess: () =>
                toast('success', open.sub ? 'Subcategoria excluída.' : 'Categoria excluída.'),
              onError: (error) => toast('error', error.message),
            });
          }}
        />
      )}
    </section>
  );
}

function CategoryItem({ category, onOpen }: { category: Category; onOpen: (open: Open) => void }) {
  const online = useOnline();
  const { name, subcategories } = category;
  return (
    <details className="cat" open>
      <summary>
        <span className="cat-icon">
          <Icon icon={faTag} />
        </span>
        <span className="body-strong">{name}</span>
        <Icon icon={faChevronDown} />
      </summary>
      {subcategories.length > 0 && (
        <ul className="cat-subs">
          {subcategories.map((sub) => (
            <li key={sub.id}>
              <span>{sub.name}</span>
              <span>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Editar ${sub.name}`}
                  title="Editar"
                  disabled={!online}
                  onClick={() => onOpen({ kind: 'edit', item: sub, sub: true })}
                >
                  <Icon icon={faPen} />
                </button>
                <button
                  type="button"
                  className="icon-button is-danger"
                  aria-label={`Excluir ${sub.name}`}
                  title="Excluir"
                  disabled={!online}
                  onClick={() => onOpen({ kind: 'delete', item: sub, sub: true })}
                >
                  <Icon icon={faTrash} />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="actions cat-actions">
        <Button
          icon={faPlus}
          kind="soft"
          className="button-sm"
          aria-label={`Nova subcategoria em ${name}`}
          disabled={!online}
          onClick={() => onOpen({ kind: 'new', parent: category })}
        >
          Nova subcategoria
        </Button>
        <Button
          icon={faPen}
          className="button-sm"
          aria-label={`Editar ${name}`}
          disabled={!online}
          onClick={() => onOpen({ kind: 'edit', item: category, sub: false })}
        >
          Editar
        </Button>
        <Button
          icon={faTrash}
          kind="danger"
          className="button-sm"
          aria-label={`Excluir ${name}`}
          disabled={!online}
          onClick={() => onOpen({ kind: 'delete', item: category, sub: false })}
        >
          Excluir
        </Button>
      </div>
    </details>
  );
}

interface FormProps {
  item?: Item;
  sub?: boolean;
  parent?: Item | undefined;
  onClose: () => void;
}

function CategoryForm({ item, parent, sub = Boolean(parent), onClose }: FormProps) {
  const save = useSaveCategory();
  const kind = sub ? 'subcategoria' : 'categoria';
  const inside = parent ? ` em ${parent.name}` : '';
  return (
    <NameDialog
      title={item ? `Editar ${kind}` : `Nova ${kind}${inside}`}
      label={`Nome da ${kind}`}
      missing={`Digite o nome da ${kind}.`}
      action={`${item ? 'Salvar' : 'Criar'} ${kind}`}
      maxLength={60}
      current={item?.name}
      save={save}
      onSave={(name) =>
        save.mutate({ id: item?.id, parentId: parent?.id, name }, { onSuccess: onClose })
      }
      onClose={onClose}
    />
  );
}

interface DeleteProps {
  item: Item;
  sub: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

const DeleteCategory = ({ item, sub, ...actions }: DeleteProps) => (
  <ConfirmDialog
    icon={faTrash}
    title={`Excluir ${item.name}?`}
    text={
      sub
        ? 'As tarefas dela continuam, na categoria principal.'
        : 'As subcategorias também são excluídas. As tarefas continuam, sem categoria.'
    }
    cancel="Cancelar"
    confirm={sub ? 'Excluir subcategoria' : 'Excluir categoria'}
    {...actions}
  />
);
