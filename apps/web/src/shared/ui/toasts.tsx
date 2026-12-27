import {
  faCircleCheck,
  faTriangleExclamation,
  faXmark,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { createContext, use, useCallback, useMemo, useState, type ReactNode } from 'react';
import { Button } from './button';
import { Icon } from './icon';

export interface ToastAction {
  icon: IconDefinition;
  label: string;
  run: () => void;
}
interface Toast {
  id: number;
  kind: 'success' | 'error';
  text: string;
  action?: ToastAction | undefined;
}
type Show = (kind: Toast['kind'], text: string, action?: ToastAction) => void;

const ToastContext = createContext<Show>(() => undefined);
const VISIBLE_FOR = 6_000;
let nextId = 0;

export const useToast = () => use(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismiss = useCallback(
    (id: number) => setToasts((current) => current.filter((toast) => toast.id !== id)),
    [],
  );
  const show = useCallback<Show>(
    (kind, text, action) => {
      const id = (nextId += 1);
      setToasts((current) => [...current.slice(-2), { id, kind, text, action }]);
      // Um erro fica até a pessoa fechar.
      if (kind === 'success') setTimeout(() => dismiss(id), VISIBLE_FOR);
    },
    [dismiss],
  );
  const list = useMemo(
    () =>
      toasts.map(({ id, kind, text, action }) => (
        <div key={id} className={`toast is-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
          <Icon icon={kind === 'error' ? faTriangleExclamation : faCircleCheck} />
          <span>{text}</span>
          <div className="toast-actions">
            {action && (
              <Button
                icon={action.icon}
                onClick={() => {
                  dismiss(id);
                  action.run();
                }}
              >
                {action.label}
              </Button>
            )}
            <button
              type="button"
              className="icon-button"
              aria-label="Fechar aviso"
              onClick={() => dismiss(id)}
            >
              <Icon icon={faXmark} />
            </button>
          </div>
        </div>
      )),
    [toasts, dismiss],
  );
  return (
    <ToastContext value={show}>
      {children}
      <div className="toasts">{list}</div>
    </ToastContext>
  );
}
