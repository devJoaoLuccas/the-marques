import { faFloppyDisk } from '@fortawesome/free-solid-svg-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, call } from '../../shared/api/api';
import { meKey } from '../../shared/api/query-client';
import { useOnline } from '../../shared/lib/hooks';
import { Button } from '../../shared/ui/button';
import { Field } from '../../shared/ui/field';
import { Panel, Screen } from '../../shared/ui/screen';
import { useToast } from '../../shared/ui/toasts';
import { useMe } from '../contas/session';
import { AvatarPanel } from './avatar-panel';

export function ProfilePage() {
  return (
    <Screen title="Perfil">
      <div className="panel-grid is-wide">
        <ProfilePanel />
        <AvatarPanel />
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
    <Panel title="Seus dados">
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
