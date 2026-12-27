import { useLocation } from 'react-router';
import { Bats } from '../shared/ui/bats';

/** Uma revoada ao abrir o app e a cada troca de aba. Passa por cima sem segurar a navegação. */
export function RouteBats() {
  const { pathname } = useLocation();
  return <Bats key={pathname} overApp />;
}
