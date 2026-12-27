import { faKey, faLink } from '@fortawesome/free-solid-svg-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { api, call } from '../../shared/api/api';
import { forgetPerson } from '../../shared/api/query-client';
import { Button } from '../../shared/ui/button';
import { PasswordField } from '../../shared/ui/field';
import { AuthCard } from './auth-layout';
import { allValid, checks, PASSWORD_HINT, useField } from './form';
import { useGrantAccess } from './gate';
import { FormError, useFragment } from './parts';

const NO_LINK = 'Este link está incompleto. Peça um novo para continuar.';

/** Chegada do e-mail de recuperação. */
export function NewPasswordPage() {
  const token = useFragment().get('token') ?? '';
  const navigate = useNavigate();
  const client = useQueryClient();
  const password = useField('password', checks.newPassword);
  const repeated = useField('repeated-password', checks.repeated(password.value));
  const save = useMutation({
    mutationFn: () =>
      call(api.POST('/api/v1/auth/reset-password', { body: { token, password: password.value } })),
    onSuccess: () => {
      forgetPerson(client);
      return navigate('/entrar', {
        replace: true,
        state: { notice: 'Senha trocada. Entre com a nova senha.' },
      });
    },
  });
  const problem = token ? save.error : NO_LINK;
  return (
    <AuthCard
      title="Criar nova senha"
      access={problem ? 'denied' : 'ready'}
      onSubmit={() => {
        if (token && !save.isPending && allValid(password, repeated)) save.mutate();
      }}
    >
      <FormError error={problem} />
      <p>Ao trocar a senha, todos os aparelhos conectados saem da conta.</p>
      <PasswordField
        label="Nova senha"
        autoComplete="new-password"
        hint={PASSWORD_HINT}
        {...password.props(save.error)}
      />
      <PasswordField
        label="Repita a nova senha"
        autoComplete="new-password"
        {...repeated.props()}
      />
      <Button type="submit" kind="primary" icon={faKey} disabled={!token} loading={save.isPending}>
        Trocar a senha
      </Button>
      <p className="auth-foot">
        <Link to="/recuperar-senha">Pedir novo link</Link>
      </p>
    </AuthCard>
  );
}

/** Chegada do Google quando o e-mail já tem conta com senha. */
export function LinkGooglePage() {
  const token = useFragment().get('token') ?? '';
  const grant = useGrantAccess();
  const navigate = useNavigate();
  const password = useField('password', checks.password);
  const link = useMutation({
    mutationFn: async () => {
      await call(
        api.POST('/api/v1/auth/google/link', { body: { token, password: password.value } }),
      );
      await grant();
    },
    onSuccess: () => navigate('/', { replace: true }),
  });
  const problem = token ? link.error : NO_LINK;
  return (
    <AuthCard
      title="Ligar o Google"
      access={link.isSuccess ? 'granted' : problem ? 'denied' : 'ready'}
      onSubmit={() => {
        if (token && !link.isPending && allValid(password)) link.mutate();
      }}
    >
      <FormError error={problem} />
      <p>Este e-mail já tem uma conta. Digite a senha dela para também entrar com o Google.</p>
      <PasswordField
        label="Senha"
        autoComplete="current-password"
        {...password.props(link.error)}
      />
      <Button type="submit" kind="primary" icon={faLink} disabled={!token} loading={link.isPending}>
        Ligar e entrar
      </Button>
      <p className="auth-foot">
        <Link to="/entrar">Voltar para entrar</Link>
      </p>
    </AuthCard>
  );
}
