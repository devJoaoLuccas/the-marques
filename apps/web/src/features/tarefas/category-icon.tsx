import { faTag } from '@fortawesome/free-solid-svg-icons';
import { useState } from 'react';
import { Icon } from '../../shared/ui/icon';
import { WITH_PHOTO, type CategoryIconId } from './category-icons';

/**
 * Ícone decorativo: o nome da categoria vem sempre ao lado. Sem escolha, é uma etiqueta.
 * Onde a imagem da pessoa não está instalada, aparece o desenho do app.
 */
export function CategoryIcon({ icon }: { icon: CategoryIconId | null }) {
  const [missing, setMissing] = useState<CategoryIconId>();
  if (!icon) return <Icon icon={faTag} />;
  const photo = WITH_PHOTO.has(icon) && missing !== icon;
  return (
    <img
      className="category-icon"
      alt=""
      src={photo ? `/categorias/fotos/${icon}.webp` : `/categorias/${icon}.svg`}
      onError={photo ? () => setMissing(icon) : undefined}
    />
  );
}
