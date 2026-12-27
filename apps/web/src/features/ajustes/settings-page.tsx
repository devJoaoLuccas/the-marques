import {
  faCircleInfo,
  faDownload,
  faFloppyDisk,
  faRightFromBracket,
} from '@fortawesome/free-solid-svg-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { api, call } from '../../shared/api/api';
import { meKey } from '../../shared/api/query-client';
import { useOnline } from '../../shared/lib/hooks';
import { chooseTheme, useThemeChoice, type ThemeChoice } from '../../shared/lib/theme';
import { Button } from '../../shared/ui/button';
import { Field } from '../../shared/ui/field';
import { Icon } from '../../shared/ui/icon';
import { Panel, Screen } from '../../shared/ui/screen';
import { useToast } from '../../shared/ui/toasts';
import { PushPanel } from '../avisos/push-panel';
import { useMe, useSignOut } from '../contas/session';
import { AvatarPanel } from '../perfil/avatar-panel';
import { DevicesPanel } from './devices-panel';
import { isInstalled, isIos, useInstallPrompt } from './install';

export function SettingsPage() {
  return (
    <Screen title="Ajustes">
      <div className="panel-grid is-wide">
        <div className="panel-grid">
          <ProfilePanel />
          <AvatarPanel />
          <DevicesPanel />
        </div>
        <div className="panel-grid">
          <PushPanel />
          <InstallPanel />
          <ThemePanel />
          <AccountPanel />
        </div>
      </div>
    </Screen>
  );
}

function ProfilePanel() {
  const me = useMe();
  const client = useQueryClient();
  const toast = useToast();
  const online = useOnline();
  const [name, setName] = useState(me.name);
  const [timezone, setTimezone] = useState(me.timezone);
  const save = useMutation({
    mutationFn: () => call(api.PATCH('/api/v1/me', { body: { name, timezone } })),
    onSuccess: (profile) => {
      client.setQueryData(meKey, profile);
      setName(profile.name);
      toast('success', 'Perfil salvo.');
    },
    onError: (error) => toast('error', error.message),
  });
  const problem = name.trim() ? undefined : 'Digite seu nome.';
  const zones = [...new Set([me.timezone, ...Intl.supportedValuesOf('timeZone')])];
  return (
    <Panel title="Perfil">
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (!problem && !save.isPending) save.mutate();
        }}
      >
        <Field
          label="Nome"
          autoComplete="name"
          maxLength={80}
          value={name}
          error={problem}
          onChange={(event) => setName(event.target.value)}
        />
        <Field label="E-mail" type="email" value={me.email} readOnly />
        <div className="field">
          <label htmlFor="fuso">Fuso horário</label>
          <select
            className="input"
            id="fuso"
            value={timezone}
            onChange={(event) => setTimezone(event.target.value)}
          >
            {zones.map((zone) => (
              <option key={zone} value={zone}>
                {zone.replaceAll('_', ' ')}
              </option>
            ))}
          </select>
        </div>
        <Button
          type="submit"
          icon={faFloppyDisk}
          kind="primary"
          disabled={!online || (name === me.name && timezone === me.timezone)}
          loading={save.isPending}
        >
          Salvar perfil
        </Button>
      </form>
    </Panel>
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
  const signOut = useSignOut();
  const toast = useToast();
  return (
    <Panel title="Conta">
      <div className="actions">
        <Button
          icon={faRightFromBracket}
          kind="danger"
          loading={signOut.isPending}
          onClick={() =>
            signOut.mutate(undefined, { onError: (error) => toast('error', error.message) })
          }
        >
          Sair da conta
        </Button>
        <Link className="button button-ghost" to="/sobre">
          <Icon icon={faCircleInfo} />
          Sobre o app
        </Link>
      </div>
    </Panel>
  );
}
