import { useState } from 'react';
import type { Profile } from '../contas/session';

/**
 * O ícone escolhido ou a inicial do nome, que também aparece quando a imagem não está
 * instalada. Quem usa mostra o nome ao lado.
 */
export function Avatar({ person }: { person: Pick<Profile, 'name' | 'avatar'> }) {
  const [missing, setMissing] = useState<string>();
  const { avatar, name } = person;
  return avatar && missing !== avatar ? (
    <img
      className="avatar"
      alt=""
      src={`/avatares/${avatar}.webp`}
      onError={() => setMissing(avatar)}
    />
  ) : (
    <span className="avatar" aria-hidden="true">
      {Array.from(name)[0]?.toLocaleUpperCase('pt-BR')}
    </span>
  );
}
