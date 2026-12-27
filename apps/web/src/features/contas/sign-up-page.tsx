import { faUserPlus } from '@fortawesome/free-solid-svg-icons';
import { useMutation } from '@tanstack/react-query';
import { Link, useLocation, useNavigate } from 'react-router';
import { api, call } from '../../shared/api/api';
import { deviceTimeZone } from '../../shared/lib/dates';
import { Button } from '../../shared/ui/button';
import { Field, PasswordField } from '../../shared/ui/field';
import { AuthCard } from './auth-layout';
import { allValid, checks, PASSWORD_HINT, useField } from './form';
import { FormError, GoogleButton } from './parts';

export function SignUpPage() {
  const state = useLocation().state as { email?: string } | null;
  const navigate = useNavigate();
  const name = useField('name', checks.name);
  const email = useField('email', checks.email, state?.email);
  const password = useField('password', checks.newPassword);
  const repeated = useField('repeated-password', checks.repeated(password.value));
  const signUp = useMutation({
    mutationFn: () =>
      call(
        api.POST('/api/v1/auth/sign-up', {
          body: {
            name: name.value,
            email: email.value,
            password: password.value,
            timezone: deviceTimeZone(),
          },
        }),
      ),
    onSuccess: () => navigate('/confirmar-email', { state: { email: email.value.trim() } }),
  });
  return (
    <AuthCard
      title="Criar conta"
      access={signUp.isError ? 'denied' : 'ready'}
      onSubmit={() => {
        if (!signUp.isPending && allValid(name, email, password, repeated)) signUp.mutate();
      }}
    >
      <FormError error={signUp.error} />
      <GoogleButton />
      <Field
        label="Nome"
        autoComplete="name"
        placeholder="Como quer ser chamado"
        {...name.props(signUp.error)}
      />
      <Field
        label="E-mail"
        type="email"
        autoComplete="email"
        placeholder="voce@exemplo.com"
        {...email.props(signUp.error)}
      />
      <PasswordField
        label="Senha"
        autoComplete="new-password"
        hint={PASSWORD_HINT}
        {...password.props(signUp.error)}
      />
      <PasswordField label="Repita a senha" autoComplete="new-password" {...repeated.props()} />
      <Button type="submit" kind="primary" icon={faUserPlus} loading={signUp.isPending}>
        Criar conta
      </Button>
      <p className="auth-foot">
        Já tem conta? <Link to="/entrar">Entrar</Link>
      </p>
    </AuthCard>
  );
}
