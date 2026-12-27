import { Icon } from '../../shared/ui/icon';
import { MODULES, type ModuleId } from './modules';

interface Props {
  chosen: ModuleId[];
  disabled?: boolean;
  onChange: (modules: ModuleId[]) => void;
}

export const ModuleGrid = ({ chosen, disabled, onChange }: Props) => (
  <div className="module-grid" role="group" aria-label="Módulos">
    {MODULES.map(({ id, title, icon, about }) => {
      const on = chosen.includes(id);
      return (
        <button
          key={id}
          type="button"
          className="module-option"
          aria-pressed={on}
          disabled={disabled}
          onClick={() => onChange(on ? chosen.filter((other) => other !== id) : [...chosen, id])}
        >
          <Icon icon={icon} />
          <span>{title}</span>
          <small>{about}</small>
        </button>
      );
    })}
  </div>
);
