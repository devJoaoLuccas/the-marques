import { faPlus, faXmark } from '@fortawesome/free-solid-svg-icons';
import { useRef } from 'react';
import { Icon } from '../../shared/ui/icon';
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

interface Props {
  items: ItemDraft[];
  onChange: (items: ItemDraft[]) => void;
}

export function ChecklistEditor({ items, onChange }: Props) {
  const added = useRef(0);
  const addButton = useRef<HTMLButtonElement>(null);
  const change = (key: string, fields: Partial<ItemDraft>) =>
    onChange(items.map((item) => (item.key === key ? { ...item, ...fields } : item)));
  const full = items.length >= MOST_ITEMS;
  const addAfter = (index: number) => {
    if (full) return;
    added.current += 1;
    const blank = { key: `nova-${added.current}`, text: '', quantity: '', done: false };
    onChange([...items.slice(0, index + 1), blank, ...items.slice(index + 1)]);
  };
  return (
    <fieldset className="choices checklist-editor">
      <legend>Lista</legend>
      {items.length === 0 && (
        <p className="field-hint">Para compras, materiais ou o que mais precisar separar.</p>
      )}
      {items.length > 0 && (
        <ul>
          {items.map(({ key, id, text, quantity }, index) => (
            <li
              key={key}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) return;
                // Enter passa para o próximo item, em vez de salvar a tarefa.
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
                autoFocus={!id}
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
          ))}
        </ul>
      )}
      <button
        ref={addButton}
        type="button"
        className="button button-secondary"
        disabled={full}
        onClick={() => addAfter(items.length - 1)}
      >
        <Icon icon={faPlus} />
        {items.length === 0 ? 'Criar lista' : 'Adicionar item'}
      </button>
    </fieldset>
  );
}
