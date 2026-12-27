import {
  faCircleCheck,
  faPaperPlane,
  faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ApiError } from '../../shared/api/api-error';
import { clockText, useCountdown } from '../../shared/lib/hooks';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { useConfig } from './session';

/** O erro de um campo aparece no próprio campo; os outros aparecem aqui. */
export function FormError({ error }: { error: Error | string | null }) {
  if (!error) return null;
  if (error instanceof ApiError && error.fields.length > 0) return null;
  return (
    <p className="notice is-robin" role="alert">
      <Icon icon={faTriangleExclamation} />
      {typeof error === 'string' ? error : error.message}
    </p>
  );
}

export const FormNotice = ({ text }: { text: string }) => (
  <p className="notice is-emerald" role="status">
    <Icon icon={faCircleCheck} />
    {text}
  </p>
);

/** Cores, letra e texto seguem as diretrizes da marca Google. */
export function GoogleButton() {
  const { data } = useConfig();
  if (!data?.googleSignIn) return null;
  return (
    <>
      <a className="button-google" href="/api/v1/auth/google/start">
        <span className="g">
          <svg viewBox="0 0 48 48" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
          </svg>
        </span>
        Continuar com o Google
      </a>
      <div className="divider">ou</div>
    </>
  );
}

const RESEND_AFTER = 60;

export function ResendButton({ onResend }: { onResend: () => Promise<unknown> }) {
  const { left, start } = useCountdown(RESEND_AFTER);
  const [sending, setSending] = useState(false);
  const resend = async () => {
    setSending(true);
    try {
      await onResend();
      start(RESEND_AFTER);
    } catch {
      // Quem chamou mostra o erro. O botão continua livre para tentar de novo.
    } finally {
      setSending(false);
    }
  };
  return (
    <Button icon={faPaperPlane} disabled={left > 0} loading={sending} onClick={() => void resend()}>
      {left > 0 ? `Reenviar em ${clockText(left)}` : 'Reenviar o link'}
    </Button>
  );
}

/** Lê o que veio depois do # e limpa o endereço, para o link não ficar no histórico. */
export function useFragment(): URLSearchParams {
  const location = useLocation();
  const { hash, pathname, search } = location;
  const state = location.state as unknown;
  const navigate = useNavigate();
  const [kept, setKept] = useState(hash);
  if (hash && hash !== kept) setKept(hash);
  useEffect(() => {
    if (hash) void navigate({ pathname, search }, { replace: true, state });
  }, [hash, navigate, pathname, search, state]);
  return new URLSearchParams(kept.slice(1));
}
