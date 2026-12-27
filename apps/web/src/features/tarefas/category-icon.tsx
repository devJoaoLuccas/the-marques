import { faTag } from '@fortawesome/free-solid-svg-icons';
import { Icon } from '../../shared/ui/icon';
import { CATEGORY_ICONS, type CategoryIconId } from './category-icons';

/** Ícone decorativo: o nome da categoria vem sempre ao lado. Sem escolha, é uma etiqueta. */
export function CategoryIcon({ icon }: { icon: CategoryIconId | null }) {
  if (!icon) return <Icon icon={faTag} />;
  const { sky, scene } = CATEGORY_ICONS[icon];
  return (
    <svg className="category-icon" viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" fill={sky} />
      {scene}
    </svg>
  );
}
