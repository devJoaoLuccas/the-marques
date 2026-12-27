import {
  faBan,
  faCheck,
  faChevronDown,
  faClock,
  faEllipsisVertical,
  faEye,
  faListCheck,
  faPen,
  faPlus,
  faRotateLeft,
  faTag,
  faTrash,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { useCallback, useState, type CSSProperties } from 'react';
import { useSearchParams } from 'react-router';
import { isDay, todayIn, type Day } from '../../shared/lib/day';
import { useNow, useOnline } from '../../shared/lib/hooks';
import { ActionMenu, type MenuAction } from '../../shared/ui/action-menu';
import { Button } from '../../shared/ui/button';
import { ConfirmDialog } from '../../shared/ui/confirm-dialog';
import { Dialog } from '../../shared/ui/dialog';
import { Facts } from '../../shared/ui/facts';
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
  useSetCategoryActive,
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
          <span className="muted">Atrasadas no período</span>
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

type Item = Omit<Category, 'subcategories'>;
type Kind = 'details' | 'edit' | 'delete' | 'deactivate';
/** Um item da lista. O `parent` só existe nas subcategorias. */
interface Chosen {
  item: Item;
  parent?: Category | undefined;
}
type Open =
  | { kind: 'new'; parent?: Category }
  | (Chosen & { kind: 'menu'; anchor: HTMLElement })
  | (Chosen & { kind: Kind });

const inUse = ({ item, parent }: Chosen) => item.active && (parent?.active ?? true);

/** Criar, mudar o nome, inativar e excluir categorias e subcategorias. */
function Settings() {
  const query = useCategories();
  const online = useOnline();
  const toast = useToast();
  // Ficam aqui, e não na janela: ela já fechou quando a resposta chega.
  const remove = useDeleteCategory();
  const setActive = useSetCategoryActive();
  const [open, setOpen] = useState<Open>();
  const close = useCallback(() => setOpen(undefined), []);
  const retry = () => void query.refetch();
  if (query.isPending) return <LoadingList label="Carregando as categorias" onRetry={retry} />;
  if (!query.data) return <LoadError error={query.error} onRetry={retry} />;
  const kindOf = ({ parent }: Chosen) => (parent ? 'Subcategoria' : 'Categoria');
  const told = (text: string) => ({
    onSuccess: () => toast('success', text),
    onError: (error: Error) => toast('error', error.message),
  });
  const actionsOf = ({ item, parent }: Chosen): MenuAction[] => {
    const chosen = { item, parent };
    const show = (kind: Kind) => () => setOpen({ kind, ...chosen });
    const activate = () =>
      setActive.mutate({ id: item.id, active: true }, told(`${kindOf(chosen)} reativada.`));
    // Dentro de uma categoria inativa, a subcategoria segue a de cima.
    const change: MenuAction[] =
      parent?.active === false
        ? []
        : [
            item.active
              ? { icon: faBan, label: 'Inativar', disabled: !online, run: show('deactivate') }
              : { icon: faRotateLeft, label: 'Reativar', disabled: !online, run: activate },
          ];
    return [
      { icon: faEye, label: 'Ver detalhes', run: show('details') },
      { icon: faPen, label: 'Editar', disabled: !online, run: show('edit') },
      ...change,
      {
        icon: faTrash,
        label: 'Excluir',
        danger: true,
        disabled: !online || !item.canDelete,
        ...(item.canDelete ? {} : { hint: 'Tem tarefas: só dá para inativar.' }),
        run: show('delete'),
      },
    ];
  };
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
        inactiveLast(query.data).map((category) => (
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
      {open?.kind === 'menu' && (
        <ActionMenu
          label={open.item.name}
          anchor={open.anchor}
          actions={actionsOf(open)}
          onClose={close}
        />
      )}
      {open?.kind === 'new' && <CategoryForm parent={open.parent} onClose={close} />}
      {open?.kind === 'details' && <CategoryDetails {...open} onClose={close} />}
      {open?.kind === 'edit' && (
        <CategoryForm item={open.item} sub={Boolean(open.parent)} onClose={close} />
      )}
      {open?.kind === 'deactivate' && (
        <ConfirmDialog
          safe
          icon={faBan}
          title={`Inativar ${open.item.name}?`}
          text="Ela sai das escolhas de novas tarefas. As tarefas e os números dela continuam, e você pode reativar quando quiser."
          cancel="Cancelar"
          confirm="Inativar"
          onClose={close}
          onConfirm={() => {
            close();
            setActive.mutate(
              { id: open.item.id, active: false },
              told(`${kindOf(open)} inativada.`),
            );
          }}
        />
      )}
      {open?.kind === 'delete' && (
        <ConfirmDialog
          icon={faTrash}
          title={`Excluir ${open.item.name}?`}
          text={
            open.parent
              ? 'Ela não tem tarefas. Não dá para desfazer.'
              : 'Ela não tem tarefas. As subcategorias também são excluídas, e não dá para desfazer.'
          }
          cancel="Cancelar"
          confirm={`Excluir ${kindOf(open).toLowerCase()}`}
          onClose={close}
          onConfirm={() => {
            close();
            remove.mutate(open.item.id, told(`${kindOf(open)} excluída.`));
          }}
        />
      )}
    </section>
  );
}

const inactiveLast = <T extends { active: boolean }>(items: T[]) =>
  [...items].sort((a, b) => Number(b.active) - Number(a.active));

interface ItemProps {
  category: Category;
  onOpen: (open: Open) => void;
}

function CategoryItem({ category, onOpen }: ItemProps) {
  const online = useOnline();
  const { name, subcategories } = category;
  return (
    <div className="card cat">
      <CategoryRow item={category} onOpen={onOpen} />
      {subcategories.length > 0 && (
        <ul className="cat-subs">
          {inactiveLast(subcategories).map((sub) => (
            <li key={sub.id}>
              <CategoryRow item={sub} parent={category} onOpen={onOpen} />
            </li>
          ))}
        </ul>
      )}
      {category.active && (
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
      )}
    </div>
  );
}

function CategoryRow({ onOpen, ...chosen }: Chosen & { onOpen: ItemProps['onOpen'] }) {
  const { item, parent } = chosen;
  return (
    <button
      type="button"
      className={`cat-row ${inUse(chosen) ? '' : 'is-inactive'}`.trim()}
      aria-haspopup="menu"
      onClick={({ currentTarget }) => onOpen({ kind: 'menu', ...chosen, anchor: currentTarget })}
    >
      {!parent && (
        <span className="cat-icon">
          <Icon icon={faTag} />
        </span>
      )}
      <span className={parent ? 'cat-name' : 'cat-name body-strong'}>{item.name}</span>
      {!inUse(chosen) && <span className="badge">Inativa</span>}
      <Icon icon={faEllipsisVertical} />
    </button>
  );
}

function CategoryDetails(props: Chosen & { onClose: () => void }) {
  const { item, parent, onClose } = props;
  const { data = [] } = useCategories();
  const subs = data.find(({ id }) => id === item.id)?.subcategories.map(({ name }) => name) ?? [];
  return (
    <Dialog icon={faTag} title={item.name} onClose={onClose}>
      <p>
        <span className="badge">{inUse(props) ? 'Ativa' : 'Inativa'}</span>
      </p>
      <Facts
        facts={[
          parent
            ? { icon: faTag, name: 'Categoria', value: parent.name, wide: true }
            : {
                icon: faTag,
                name: 'Subcategorias',
                value: subs.join(', ') || 'Nenhuma',
                wide: true,
              },
          { icon: faListCheck, name: 'Tarefas abertas', value: item.open },
          { icon: faCheck, name: 'Tarefas concluídas', value: item.done },
        ]}
      />
      <div className="dialog-actions">
        <Button icon={faXmark} onClick={onClose}>
          Fechar
        </Button>
      </div>
    </Dialog>
  );
}

interface FormProps {
  item?: Item;
  sub?: boolean;
  parent?: Category | undefined;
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
