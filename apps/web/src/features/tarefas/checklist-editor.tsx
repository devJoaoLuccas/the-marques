import { faCheck, faListUl, faPen, faPlus, faXmark } from '@fortawesome/free-solid-svg-icons';
import { useRef, useState, type SubmitEvent } from 'react';
import { Button } from '../../shared/ui/button';
import { Dialog } from '../../shared/ui/dialog';
import { Icon } from '../../shared/ui/icon';
import { Pager, usePages } from '../../shared/ui/pager';
import type { ChecklistItem } from './tasks';

const MOST_ITEMS = 100;

/** Um item em edição. Só o que já foi salvo tem `id`. */
export type ItemDraft = Omit<ChecklistItem, 'id'> & { key: string; id?: string };

export const toDrafts = (items: ChecklistItem[]): ItemDraft[] =>
  items.map((item) => ({ ...item, key: item.id }));

/** Linhas sem nome ficam de fora. */
export const fromDrafts = (drafts: ItemDraft[]) =>
  drafts.flatMap(({ id, text, quantity, done }) =>
    text.trim()
      ? [{ ...(id ? { id } : {}), text: text.trim(), quantity: quantity.trim(), done }]
      : [],
  );

let added = 0;
const blankItem = (): ItemDraft => {
  added += 1;
  return { key: `nova-${added}`, text: '', quantity: '', done: false };
};

/** No formulário da tarefa: um resumo da lista e o botão que abre a janela dela. */
export function ChecklistSummary({ items, onOpen }: { items: ItemDraft[]; onOpen: () => void }) {
  const count = items.length;
  return (
    <fieldset className="choices checklist-summary">
      <legend>Lista</legend>
      <div>
        <p className="field-hint">
          {count === 0
            ? 'Para compras, materiais ou o que mais precisar separar.'
            : `${count} ${count === 1 ? 'item' : 'itens'}: ${items.map(({ text }) => text).join(', ')}`}
        </p>
        <Button icon={count === 0 ? faPlus : faPen} onClick={onOpen}>
          {count === 0 ? 'Criar lista' : 'Editar lista'}
        </Button>
      </div>
    </fieldset>
  );
}

interface Props {
  items: ItemDraft[];
  /** Recebe a lista pronta, sem as linhas vazias. */
  onDone: (items: ItemDraft[]) => void;
  onClose: () => void;
}

/** A janela da lista. As mudanças só voltam para a tarefa em "Pronto". */
export function ChecklistDialog({ items: saved, onDone, onClose }: Props) {
  const [items, onChange] = useState(() => (saved.length > 0 ? saved : [blankItem()]));
  const pages = usePages(items.length);
  const [newest, setNewest] = useState<string>();
  const addButton = useRef<HTMLButtonElement>(null);
  const change = (key: string, fields: Partial<ItemDraft>) =>
    onChange(items.map((item) => (item.key === key ? { ...item, ...fields } : item)));
  const full = items.length >= MOST_ITEMS;
  const addAfter = (index: number) => {
    if (full) return;
    const item = blankItem();
    onChange([...items.slice(0, index + 1), item, ...items.slice(index + 1)]);
    setNewest(item.key);
    pages.show(index + 1);
  };
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    onDone(items.filter(({ text }) => text.trim()));
  };
  return (
    <Dialog
      icon={faListUl}
      title={saved.length > 0 ? 'Editar lista' : 'Criar lista'}
      onClose={onClose}
    >
      <form className="form checklist-editor" noValidate onSubmit={submit}>
        {items.length > 0 && (
          <ul>
            {items.slice(pages.start, pages.end).map(({ key, text, quantity }, row) => {
              const index = pages.start + row;
              return (
                <li
                  key={key}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement))
                      return;
                    // Enter passa para o próximo item, em vez de fechar a lista.
                    event.preventDefault();
                    if (text.trim()) addAfter(index);
                  }}
                >
                  <input
                    className="input"
                    aria-label={`Item ${index + 1}`}
                    placeholder="Item"
                    value={text}
                    maxLength={200}
                    autoFocus={key === newest}
                    enterKeyHint="next"
                    onChange={(e) => change(key, { text: e.target.value })}
                  />
                  <input
                    className="input"
                    aria-label={`Quantidade do item ${index + 1}`}
                    placeholder="Qtd."
                    value={quantity}
                    maxLength={30}
                    enterKeyHint="next"
                    onChange={(e) => change(key, { quantity: e.target.value })}
                  />
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Remover ${text.trim() || `item ${index + 1}`}`}
                    onClick={() => {
                      onChange(items.filter((item) => item.key !== key));
                      addButton.current?.focus();
                    }}
                  >
                    <Icon icon={faXmark} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <Pager label="itens" total={items.length} pages={pages} />
        <button
          ref={addButton}
          type="button"
          className="button button-secondary"
          disabled={full}
          onClick={() => addAfter(items.length - 1)}
        >
          <Icon icon={faPlus} />
          Adicionar item
        </button>
        <p className="field-hint">A lista é salva junto com a tarefa.</p>
        <div className="dialog-actions">
          <Button icon={faXmark} onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" icon={faCheck} kind="primary">
            Pronto
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
