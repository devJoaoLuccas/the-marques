import type { IconDefinition } from '@fortawesome/free-solid-svg-icons';

/** Ícone decorativo: o texto ou o aria-label ao lado é que diz o que ele significa. */
export function Icon({ icon }: { icon: IconDefinition }) {
  const [width, height, , , path] = icon.icon;
  return (
    <svg className="icon" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <path d={Array.isArray(path) ? path.join('') : path} />
    </svg>
  );
}
