import { faFilePdf, faListUl } from '@fortawesome/free-solid-svg-icons';
import { useOnline } from '../../shared/lib/hooks';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { Pager, usePages } from '../../shared/ui/pager';
import type { Task } from './plan';
import { useCheckItem, useExportChecklist, type ChecklistItem } from './tasks';

interface Props {
  task: Task;
  items: ChecklistItem[];
  onCheck: (itemId: string, done: boolean) => void;
}

/** "2 de 13" */
export const checkedText = (items: ChecklistItem[]) =>
  `${items.filter(({ done }) => done).length} de ${items.length}`;

/** A lista da tarefa, para ir marcando. */
export function Checklist({ task, items, onCheck }: Props) {
  const online = useOnline();
  const check = useCheckItem(task.id, (itemId, done) => onCheck(itemId, !done));
  const pages = usePages(items.length);
  const pdf = useExportChecklist();
  return (
    <section className="checklist" aria-label="Lista">
      <div className="section-head">
        <h3 className="body-strong">
          <Icon icon={faListUl} />
          Lista
        </h3>
        <span className="badge" role="status">
          {checkedText(items)}
        </span>
        <Button
          icon={faFilePdf}
          // O PDF sai do que já foi salvo.
          disabled={!online || check.isPending}
          loading={pdf.isPending}
          onClick={() => pdf.mutate(task)}
        >
          Exportar em PDF
        </Button>
      </div>
      <ul>
        {items.slice(pages.start, pages.end).map(({ id, text, quantity, done }) => (
          <li key={id}>
            <label className={done ? 'is-done' : undefined}>
              <span className="check">
                <input
                  type="checkbox"
                  checked={done}
                  disabled={!online}
                  onChange={(e) => {
                    onCheck(id, e.target.checked);
                    check.mutate({ itemId: id, done: e.target.checked });
                  }}
                />
              </span>
              <span className="checklist-text">{text}</span>
              {quantity && <span className="checklist-quantity">{quantity}</span>}
            </label>
          </li>
        ))}
      </ul>
      <Pager label="itens" total={items.length} pages={pages} />
    </section>
  );
}
