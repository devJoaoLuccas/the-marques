import { EmptyState, Screen } from '../../shared/ui/screen';
import type { AppModule } from './modules';

export const ModulePage = ({ module: { title, icon, soon } }: { module: AppModule }) => (
  <Screen title={title}>
    <EmptyState icon={icon} title="Em breve" text={soon} />
  </Screen>
);
