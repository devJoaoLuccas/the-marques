import { useState, type ChangeEvent } from 'react';
import { ApiError } from '../../shared/api/api-error';

const EMAIL = /^\S+@[^\s@]+\.[^\s@.]{2,}$/;
export const MIN_PASSWORD = 12;
export const PASSWORD_HINT = `${MIN_PASSWORD} caracteres ou mais, com uma letra maiúscula e um caractere especial, como ! ou @.`;

export const checks = {
  name: (value: string) => (value.trim() ? undefined : 'Digite seu nome.'),
  email: (value: string) =>
    EMAIL.test(value.trim()) ? undefined : 'Digite um e-mail completo, como voce@exemplo.com.',
  password: (value: string) => (value ? undefined : 'Digite sua senha.'),
  newPassword: (value: string) => {
    if (Array.from(value).length < MIN_PASSWORD) return `Use ${MIN_PASSWORD} caracteres ou mais.`;
    if (!/\p{Lu}/u.test(value)) return 'Inclua uma letra maiúscula.';
    if (!/[\p{P}\p{S}]/u.test(value)) return 'Inclua um caractere especial, como ! ou @.';
    return undefined;
  },
  repeated: (password: string) => (value: string) => {
    if (!value) return 'Repita a senha.';
    return value === password ? undefined : 'As senhas não são iguais.';
  },
};

type Check = (value: string) => string | undefined;

/** Um campo confere o valor ao sair dele. O erro some quando a pessoa volta a digitar. */
export function useField(name: string, check: Check, initial = '') {
  const [value, setValue] = useState(initial);
  const [problem, setProblem] = useState<string>();
  const [hidden, setHidden] = useState<unknown>();
  const validate = () => {
    const found = check(value);
    setProblem(found);
    return !found;
  };
  return {
    value,
    validate,
    /** `failure` é o erro do último envio: a API também pode apontar este campo. */
    props: (failure?: unknown) => ({
      name,
      value,
      error:
        problem ??
        (failure instanceof ApiError && failure !== hidden ? failure.field(name) : undefined),
      onChange: (event: ChangeEvent<HTMLInputElement>) => {
        setValue(event.target.value);
        setProblem(undefined);
        setHidden(failure);
      },
      onBlur: () => {
        if (value) validate();
      },
    }),
  };
}

/** Confere todos os campos antes de enviar e leva o foco ao primeiro com problema. */
export function allValid(...fields: { validate: () => boolean }[]): boolean {
  const valid = fields.map((field) => field.validate()).every(Boolean);
  if (!valid) {
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>('.auth-form [aria-invalid="true"]')?.focus(),
    );
  }
  return valid;
}
