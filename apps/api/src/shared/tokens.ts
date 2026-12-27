import type { InjectionToken, Provider } from '@nestjs/common';

export const ENV = Symbol('ENV');
export const DB = Symbol('DB');
export const CLOCK = Symbol('CLOCK');
export const MAILER = Symbol('MAILER');

type TokensFor<Deps> = { [K in keyof Deps]: InjectionToken };

/** Liga um caso de uso, que não conhece o NestJS, às dependências registradas no módulo. */
export function provideUseCase<Deps extends object>(
  type: new (deps: Deps) => object,
  tokens: TokensFor<Deps>,
): Provider {
  const names = Object.keys(tokens) as (keyof Deps)[];
  return {
    provide: type,
    inject: names.map((name) => tokens[name]),
    useFactory: (...values: unknown[]) =>
      new type(Object.fromEntries(names.map((name, i) => [name, values[i]])) as Deps),
  };
}
