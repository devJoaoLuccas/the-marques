import { faCheck, faEnvelopeCircleCheck, faPaperPlane } from '@fortawesome/free-solid-svg-icons';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { api, call } from '../../shared/api/api';
import { Button } from '../../shared/ui/button';
import { Field } from '../../shared/ui/field';
import { Icon } from '../../shared/ui/icon';
import { AuthCard } from './auth-layout';
import { allValid, checks, useField } from './form';
import { FormError, ResendButton, useFragment } from './parts';

const resend = (email: string) =>
  call(api.POST('/api/v1/auth/resend-confirmation', { body: { email } }));

export function ConfirmEmailPage() {
  const state = useLocation().state as { email?: string } | null;
  const fragment = useFragment();
  const [resentTo, setResentTo] = useState<string>();
  const token = fragment.get('token');
  const email = resentTo ?? state?.email ?? fragment.get('email');
  if (token && !resentTo) return <UseLink key={token} token={token} />;
  if (email) return <WaitForLink email={email} />;
  return <AskNewLink onSent={setResentTo} />;
}

/** A confirmação espera um clique: antivírus de e-mail abrem links sozinhos. */
function UseLink({ token }: { token: string }) {
  const navigate = useNavigate();
  const [expired, setExpired] = useState(false);
  const [resentTo, setResentTo] = useState<string>();
  const confirm = useMutation({
    mutationFn: () => call(api.POST('/api/v1/auth/confirm-email', { body: { token } })),
    onSuccess: () =>
      navigate('/entrar', {
        replace: true,
        state: { notice: 'E-mail confirmado. Agora é só entrar.' },
      }),
    onError: (error) => setExpired('code' in error && error.code === 'invalid_link'),
  });
  if (resentTo) return <WaitForLink email={resentTo} />;
  if (expired) return <AskNewLink error={confirm.error} onSent={setResentTo} />;
  return (
    <AuthCard
      title="Confirmar e-mail"
      access={confirm.isError ? 'denied' : 'sent'}
      centered
      icon={<Icon icon={faEnvelopeCircleCheck} />}
      onSubmit={() => confirm.mutate()}
    >
      <FormError error={confirm.error} />
      <p className="center">Falta só um toque para ativar a sua conta.</p>
      <Button type="submit" kind="primary" icon={faCheck} loading={confirm.isPending}>
        Confirmar e-mail
      </Button>
    </AuthCard>
  );
}

function WaitForLink({ email }: { email: string }) {
  const again = useMutation({ mutationFn: () => resend(email) });
  return (
    <AuthCard
      title="Confira seu e-mail"
      access="sent"
      centered
      icon={<Icon icon={faEnvelopeCircleCheck} />}
    >
      <p className="center" role="status">
        Enviamos um link para <b>{email}</b>. Ele vale por 24 horas.
      </p>
      <FormError error={again.error} />
      <ResendButton onResend={() => again.mutateAsync()} />
      <p className="auth-foot">
        Não chegou? Veja a caixa de spam ou{' '}
        <Link to="/criar-conta" state={{ email }}>
          troque o e-mail
        </Link>
        .
      </p>
    </AuthCard>
  );
}

function AskNewLink({
  error = null,
  onSent,
}: {
  error?: Error | null;
  onSent: (email: string) => void;
}) {
  const email = useField('email', checks.email);
  const send = useMutation({
    mutationFn: () => resend(email.value),
    onSuccess: () => onSent(email.value.trim()),
  });
  const problem = send.error ?? (send.isIdle ? error : null);
  return (
    <AuthCard
      title="Receber novo link"
      access={problem ? 'denied' : 'ready'}
      onSubmit={() => {
        if (!send.isPending && allValid(email)) send.mutate();
      }}
    >
      <FormError error={problem} />
      <p>Digite o e-mail que você usou para criar a conta.</p>
      <Field
        label="E-mail"
        type="email"
        autoComplete="email"
        placeholder="voce@exemplo.com"
        {...email.props(send.error)}
      />
      <Button type="submit" kind="primary" icon={faPaperPlane} loading={send.isPending}>
        Enviar novo link
      </Button>
      <p className="auth-foot">
        <Link to="/entrar">Voltar para entrar</Link>
      </p>
    </AuthCard>
  );
}
