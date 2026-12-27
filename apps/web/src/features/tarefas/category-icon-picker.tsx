import { CategoryIcon } from './category-icon';
import { CATEGORY_ICON_IDS, CATEGORY_ICONS, type CategoryIconId } from './category-icons';

interface Props {
  chosen: CategoryIconId | null;
  disabled?: boolean;
  onChoose: (icon: CategoryIconId | null) => void;
}

export function CategoryIconPicker({ chosen, disabled, onChoose }: Props) {
  return (
    <div className="category-icon-grid" role="group" aria-label="Ícone">
      {[null, ...CATEGORY_ICON_IDS].map((id) => (
        <button
          key={id ?? 'nenhum'}
          type="button"
          className="category-icon-option"
          aria-pressed={chosen === id}
          disabled={disabled}
          onClick={() => onChoose(id)}
        >
          <span className="category-icon-tile">
            <CategoryIcon icon={id} />
          </span>
          {id ? CATEGORY_ICONS[id].name : 'Sem ícone'}
        </button>
      ))}
    </div>
  );
}
