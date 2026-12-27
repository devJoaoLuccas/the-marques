import type { Profile } from '../contas/session';

/** O ícone escolhido ou, sem escolha, a inicial do nome. Quem usa mostra o nome ao lado. */
export function Avatar({ person }: { person: Pick<Profile, 'name' | 'avatar'> }) {
  return person.avatar ? (
    <img className="avatar" alt="" src={`/avatares/${person.avatar}.svg`} />
  ) : (
    <span className="avatar" aria-hidden="true">
      {Array.from(person.name)[0]?.toLocaleUpperCase('pt-BR')}
    </span>
  );
}
