import { faGear, faRightFromBracket, faUser } from '@fortawesome/free-solid-svg-icons';
import { useId, useRef } from 'react';
import { Link } from 'react-router';
import { useMe } from '../features/contas/session';
import { useAskSignOut } from '../features/contas/sign-out';
import { Avatar } from '../features/perfil/avatar';
import { Icon } from '../shared/ui/icon';

const GAP = 8;

/**
 * O ícone de quem usa o app abre as opções da conta. O popover do navegador fica acima de tudo,
 * fecha com Esc ou com um clique fora e devolve o foco ao botão.
 */
export function PersonMenu() {
  const me = useMe();
  const signOut = useAskSignOut();
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const place = () => {
    if (!button.current || !menu.current) return;
    const { top, bottom, left } = button.current.getBoundingClientRect();
    const height = menu.current.offsetHeight;
    const above = top - height - GAP;
    menu.current.style.left = `${left}px`;
    menu.current.style.top = `${above >= GAP ? above : bottom + GAP}px`;
  };
  const close = () => menu.current?.hidePopover();
  return (
    <>
      <button ref={button} type="button" className="person" popoverTarget={id} title={me.name}>
        <Avatar person={me} />
        <span>
          {me.name}
          <span className="visually-hidden">opções da conta</span>
        </span>
      </button>
      <div ref={menu} id={id} popover="auto" className="person-menu" onToggle={place}>
        <Link className="nav-item" to="/perfil" onClick={close}>
          <Icon icon={faUser} />
          <span>Perfil</span>
        </Link>
        <Link className="nav-item" to="/ajustes" onClick={close}>
          <Icon icon={faGear} />
          <span>Ajustes</span>
        </Link>
        <button
          type="button"
          className="nav-item nav-button"
          onClick={() => {
            close();
            // Ao fechar a confirmação, o foco volta para onde estava: o ícone.
            button.current?.focus();
            signOut.ask();
          }}
        >
          <Icon icon={faRightFromBracket} />
          <span>Sair do aplicativo</span>
        </button>
      </div>
      {signOut.dialog}
    </>
  );
}
