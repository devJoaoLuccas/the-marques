import { Avatar } from './avatar';
import { AVATAR_IDS, AVATARS, type AvatarId } from './avatars';

interface Props {
  name: string;
  /** O ícone marcado. `null` é a inicial do nome; sem valor, nada está marcado. */
  chosen: AvatarId | null | undefined;
  disabled?: boolean;
  /** Inclui a opção de ficar com a inicial do nome. */
  withInitial?: boolean;
  onChoose: (avatar: AvatarId | null) => void;
}

export function AvatarGrid({ name, chosen, disabled, withInitial, onChoose }: Props) {
  const option = (id: AvatarId | null, label: string, detail?: string) => (
    <button
      key={label}
      type="button"
      className="avatar-option"
      aria-pressed={chosen === id}
      disabled={disabled}
      onClick={() => onChoose(id)}
    >
      <Avatar person={{ name, avatar: id }} />
      <span>{label}</span>
      {detail && <small>{detail}</small>}
    </button>
  );
  return (['Batfamília', 'Vilões'] as const).map((group) => (
    <div key={group} className="stack" role="group" aria-label={group}>
      <h3 className="body-strong">{group}</h3>
      <div className="avatar-grid">
        {withInitial && group === 'Batfamília' && option(null, 'Inicial do nome')}
        {AVATAR_IDS.filter((id) => AVATARS[id].group === group).map((id) =>
          option(id, AVATARS[id].name, AVATARS[id].detail),
        )}
      </div>
    </div>
  ));
}
