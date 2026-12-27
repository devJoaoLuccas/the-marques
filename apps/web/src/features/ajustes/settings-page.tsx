import { faCircleInfo, faDownload, faRightFromBracket } from '@fortawesome/free-solid-svg-icons';
import { Link } from 'react-router';
import { chooseTheme, useThemeChoice, type ThemeChoice } from '../../shared/lib/theme';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { Panel, Screen } from '../../shared/ui/screen';
import { PushPanel } from '../avisos/push-panel';
import { useAskSignOut } from '../contas/sign-out';
import { ModulesPanel } from '../modulos/modules-panel';
import { DayPeriodsPanel } from './day-periods-panel';
import { DevicesPanel } from './devices-panel';
import { DigestPanel } from './digest-panel';
import { isInstalled, isIos, useInstallPrompt } from './install';

export function SettingsPage() {
  return (
    <Screen title="Ajustes">
      <div className="panel-grid is-wide">
        <div className="panel-grid">
          <ModulesPanel />
          <DayPeriodsPanel />
          <PushPanel />
          <DigestPanel />
          <InstallPanel />
          <ThemePanel />
        </div>
        <div className="panel-grid">
          <DevicesPanel />
          <AccountPanel />
        </div>
      </div>
    </Screen>
  );
}

const THEMES: [ThemeChoice, string][] = [
  ['dark', 'Escuro'],
  ['light', 'Claro'],
  ['system', 'Do aparelho'],
];

function ThemePanel() {
  const choice = useThemeChoice();
  return (
    <Panel title="Aparência">
      <div className="button-group" role="group" aria-label="Tema">
        {THEMES.map(([value, label]) => (
          <button
            key={value}
            type="button"
            className="button"
            aria-pressed={choice === value}
            onClick={() => chooseTheme(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="muted">Vale só neste aparelho.</p>
    </Panel>
  );
}

function InstallPanel() {
  const install = useInstallPrompt();
  if (isInstalled()) return null;
  return (
    <Panel title="Instalar o app">
      {install ? (
        <>
          <p>Abra o The Marques como um aplicativo, com ícone próprio.</p>
          <div className="actions">
            <Button icon={faDownload} kind="primary" onClick={() => void install()}>
              Instalar
            </Button>
          </div>
        </>
      ) : isIos() ? (
        <ol className="steps">
          <li>Toque em Compartilhar, no Safari.</li>
          <li>Escolha Adicionar à Tela de Início.</li>
          <li>Abra o The Marques pelo ícone e entre na sua conta.</li>
        </ol>
      ) : (
        <p>No menu do navegador, procure por Instalar app ou Adicionar à tela inicial.</p>
      )}
    </Panel>
  );
}

function AccountPanel() {
  const signOut = useAskSignOut();
  return (
    <Panel title="Conta">
      <div className="actions">
        <Button
          icon={faRightFromBracket}
          kind="danger"
          loading={signOut.isPending}
          onClick={signOut.ask}
        >
          Sair da conta
        </Button>
        <Link className="button button-ghost" to="/sobre">
          <Icon icon={faCircleInfo} />
          Sobre o app
        </Link>
      </div>
      {signOut.dialog}
    </Panel>
  );
}
