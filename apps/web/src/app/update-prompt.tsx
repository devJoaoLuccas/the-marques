import { faRotateRight, faWandMagicSparkles } from '@fortawesome/free-solid-svg-icons';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '../shared/ui/button';
import { Icon } from '../shared/ui/icon';

const CHECK_EVERY = 60 * 60 * 1000;

/** A versão nova espera a pessoa aceitar, para não recarregar no meio de um texto. */
export function UpdatePrompt() {
  const {
    needRefresh: [ready],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (registration) setInterval(() => void registration.update(), CHECK_EVERY);
    },
  });
  if (!ready) return null;
  return (
    <div className="toasts">
      <div className="toast" role="status">
        <Icon icon={faWandMagicSparkles} />
        <span>Há uma versão nova do app.</span>
        <Button icon={faRotateRight} onClick={() => void updateServiceWorker(true)}>
          Atualizar
        </Button>
      </div>
    </div>
  );
}
