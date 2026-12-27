import { faBell, faDownload } from '@fortawesome/free-solid-svg-icons';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { dayText } from '../../shared/lib/dates';
import { Icon } from '../../shared/ui/icon';
import { EmptyState, Panel, Screen } from '../../shared/ui/screen';
import { isInstalled } from '../ajustes/install';
import { pushState } from '../avisos/push';
import { useMe } from '../contas/session';
import { Avatar } from '../perfil/avatar';

export function TodayPage() {
  const me = useMe();
  return (
    <Screen title="Hoje" subtitle={dayText(new Date(), me.timezone)}>
      <div className="daybar">
        <Avatar person={me} />
        <div>
          <p className="title-section">Olá, {me.name}</p>
          <p>Sua conta está pronta.</p>
        </div>
        <svg className="wing" viewBox="0 0 150 116" preserveAspectRatio="none" aria-hidden="true">
          <path className="a" d="M30 0h14L14 58l30 58H30L0 58z" />
          <path className="b" d="M58 0h34L62 58l30 58H58L28 58z" />
          <path className="c" d="M100 0h16L86 58l30 58h-16L70 58z" />
          <path className="d" d="M124 0h26v116h-26L94 58z" />
        </svg>
        <img className="mark-r" alt="" src="/simbolos/r-512.png" />
      </div>
      <div className="columns">
        <EmptyState
          title="Dia livre"
          text="As tarefas chegam na próxima fase. Elas vão aparecer aqui, por período do dia."
        />
        <PreparePanel />
      </div>
    </Screen>
  );
}

function PreparePanel() {
  const { data: push } = useQuery({ queryKey: ['push-state'], queryFn: pushState, gcTime: 0 });
  const needsInstall = !isInstalled();
  const needsPush = push === 'off' || push === 'needs-install';
  if (!needsInstall && !needsPush) return null;
  return (
    <Panel title="Prepare o app">
      {needsInstall && (
        <Link className="button button-secondary" to="/ajustes">
          <Icon icon={faDownload} />
          Instalar neste aparelho
        </Link>
      )}
      {needsPush && (
        <Link className="button button-secondary" to="/ajustes">
          <Icon icon={faBell} />
          Ativar os avisos
        </Link>
      )}
    </Panel>
  );
}
