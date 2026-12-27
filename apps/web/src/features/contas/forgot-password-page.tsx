import { faEnvelopeCircleCheck, faPaperPlane } from '@fortawesome/free-solid-svg-icons';
import { useMutation } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router';
import { api, call } from '../../shared/api/api';
import { Button } from '../../shared/ui/button';
import { Field } from '../../shared/ui/field';
import { Icon } from '../../shared/ui/icon';
import { AuthCard } from './auth-layout';
import { allValid, checks, useField } from './form';
import { FormError, ResendButton } from './parts';

export function ForgotPasswordPage() {
  const state = useLocation().state as { email?: string } | null;
  const email = useField('email', checks.email, state?.email);
  const send = useMutation({
    mutationFn: () =>
      call(api.POST('/api/v1/auth/forgot-password', { body: { email: email.value } })),
  });
  const again = useMutation({
    mutationFn: () =>
      call(api.POST('/api/v1/auth/forgot-password', { body: { email: email.value } })),
  });
  if (send.isSuccess) {
    return (
      <AuthCard
        title="Confira seu e-mail"
        access="sent"
        centered
        icon={<Icon icon={faEnvelopeCircleCheck} />}
      >
        <p className="center" role="status">
          Se houver uma conta para <b>{email.value.trim()}</b>, enviamos um link que vale por 1
          hora.
        </p>
        <FormError error={again.error} />
        <ResendButton onResend={() => again.mutateAsync()} />
        <p className="auth-foot">
          <Link to="/entrar">Voltar para entrar</Link>
        </p>
      </AuthCard>
    );
  }
  return (
    <AuthCard
      title="Recuperar a senha"
      access={send.isError ? 'denied' : 'ready'}
      onSubmit={() => {
        if (!send.isPending && allValid(email)) send.mutate();
      }}
    >
      <p>Digite seu e-mail. Se houver uma conta, enviaremos um link válido por 1 hora.</p>
      <FormError error={send.error} />
      <Field
        label="E-mail"
        type="email"
        autoComplete="email"
        placeholder="voce@exemplo.com"
        {...email.props(send.error)}
      />
      <Button type="submit" kind="primary" icon={faPaperPlane} loading={send.isPending}>
        Enviar link
      </Button>
      <p className="auth-foot">
        <Link to="/entrar">Voltar para entrar</Link>
      </p>
    </AuthCard>
  );
}
