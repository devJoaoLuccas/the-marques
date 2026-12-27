import { Icon } from '../../shared/ui/icon';
import { MODULES, type AppModule, type ModuleId } from './modules';

interface Props {
  chosen: ModuleId[];
  disabled?: boolean;
  onChange: (modules: ModuleId[], changed: AppModule) => void;
}

export const ModuleGrid = ({ chosen, disabled, onChange }: Props) => (
  <div className="module-grid" role="group" aria-label="Módulos">
    {MODULES.map((module) => {
      const { id, title, icon, about } = module;
      const on = chosen.includes(id);
      return (
        <button
          key={id}
          type="button"
          className="module-option"
          aria-pressed={on}
          disabled={disabled}
          onClick={() =>
            onChange(on ? chosen.filter((other) => other !== id) : [...chosen, id], module)
          }
        >
          <Icon icon={icon} />
          <span>{title}</span>
          <small>{about}</small>
        </button>
      );
    })}
  </div>
);
