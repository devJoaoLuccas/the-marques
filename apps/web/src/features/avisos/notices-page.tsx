import { faBell, faCheckDouble } from '@fortawesome/free-solid-svg-icons';
import { Link } from 'react-router';
import { dateTimeText } from '../../shared/lib/dates';
import { useOnline } from '../../shared/lib/hooks';
import { Button } from '../../shared/ui/button';
import { LoadingList } from '../../shared/ui/loading';
import { EmptyState, LoadError, Screen } from '../../shared/ui/screen';
import { useMe } from '../contas/session';
import { useMarkAllRead, useNotices } from './notices';

export function NoticesPage() {
  const { timezone } = useMe();
  const online = useOnline();
  const { data, error, isPending, refetch } = useNotices();
  const markAll = useMarkAllRead();
  return (
    <Screen title="Avisos" subtitle="Os lembretes dos últimos 90 dias">
      {isPending && <LoadingList label="Carregando seus avisos" onRetry={() => void refetch()} />}
      {error && !data && <LoadError error={error} onRetry={() => void refetch()} />}
      {data?.items.length === 0 && (
        <EmptyState
          icon={faBell}
          title="Nenhum aviso"
          text="Quando um lembrete chegar, ele também fica guardado aqui."
        >
          <Link className="button button-secondary" to="/ajustes">
            Configurar avisos
          </Link>
        </EmptyState>
      )}
      {data && data.items.length > 0 && (
        <section className="card">
          <div className="row">
            <p className="muted">{data.unread === 0 ? 'Tudo lido' : `${data.unread} sem ler`}</p>
            {data.unread > 0 && (
              <Button
                icon={faCheckDouble}
                className="button-sm"
                disabled={!online}
                loading={markAll.isPending}
                onClick={() => markAll.mutate()}
              >
                Marcar tudo como lido
              </Button>
            )}
          </div>
          <ul className="plain-list">
            {data.items.map((notice) => (
              <li key={notice.id} className={notice.readAt ? '' : 'is-unread'}>
                <div>
                  <p className="body-strong">
                    {!notice.readAt && <span className="visually-hidden">Não lido: </span>}
                    {notice.title}
                  </p>
                  <p className="muted">{notice.body}</p>
                </div>
                <time className="muted" dateTime={notice.createdAt}>
                  {dateTimeText(new Date(notice.createdAt), timezone)}
                </time>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Screen>
  );
}
