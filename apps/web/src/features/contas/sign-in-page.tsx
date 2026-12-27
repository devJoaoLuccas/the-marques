import { faRightToBracket } from '@fortawesome/free-solid-svg-icons';
import { useMutation } from '@tanstack/react-query';
import { Link, useLocation, useSearchParams } from 'react-router';
import { api, call } from '../../shared/api/api';
import { Button } from '../../shared/ui/button';
import { Field, PasswordField } from '../../shared/ui/field';
import { AuthCard, type Access } from './auth-layout';
import { allValid, checks, useField } from './form';
import { useGrantAccess } from './gate';
import { FormError, FormNotice, GoogleButton } from './parts';

const URL_ERRORS: Record<string, string> = {
  google: 'Não foi possível entrar com o Google. Tente de novo ou use e-mail e senha.',
  limite: 'Muitas tentativas. Aguarde alguns minutos e tente de novo.',
};

export function SignInPage() {
  const state = useLocation().state as { email?: string; notice?: string } | null;
  const [search] = useSearchParams();
  const grant = useGrantAccess();
  const email = useField('email', checks.email, state?.email);
  const password = useField('password', checks.password);
  const signIn = useMutation({
    mutationFn: async () => {
      await call(
        api.POST('/api/v1/auth/sign-in', {
          body: { email: email.value, password: password.value },
        }),
      );
      await grant();
    },
  });
  const untouched = signIn.isIdle;
  const urlError = untouched ? URL_ERRORS[search.get('erro') ?? ''] : undefined;
  const access: Access = signIn.isSuccess
    ? 'granted'
    : signIn.isError || urlError
      ? 'denied'
      : 'ready';
  return (
    <AuthCard
      title="Entrar"
      access={access}
      onSubmit={() => {
        if (!signIn.isPending && allValid(email, password)) signIn.mutate();
      }}
    >
      {untouched && !urlError && state?.notice && <FormNotice text={state.notice} />}
      <FormError error={signIn.error ?? urlError ?? null} />
      <GoogleButton />
      <Field
        label="E-mail"
        type="email"
        autoComplete="username"
        placeholder="voce@exemplo.com"
        {...email.props(signIn.error)}
      />
      <PasswordField
        label="Senha"
        autoComplete="current-password"
        {...password.props(signIn.error)}
      />
      <Link className="auth-link" to="/recuperar-senha" state={{ email: email.value }}>
        Esqueci a senha
      </Link>
      <Button type="submit" kind="primary" icon={faRightToBracket} loading={signIn.isPending}>
        Entrar
      </Button>
      <p className="auth-foot">
        Ainda não tem conta? <Link to="/criar-conta">Criar conta</Link>
      </p>
    </AuthCard>
  );
}
