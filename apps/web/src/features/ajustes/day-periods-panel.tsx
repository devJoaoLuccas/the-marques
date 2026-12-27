import { faFloppyDisk } from '@fortawesome/free-solid-svg-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import { api, call } from '../../shared/api/api';
import { meKey } from '../../shared/api/query-client';
import { useOnline } from '../../shared/lib/hooks';
import { Button } from '../../shared/ui/button';
import { Field } from '../../shared/ui/field';
import { Panel } from '../../shared/ui/screen';
import { useToast } from '../../shared/ui/toasts';
import { useMe, type Profile } from '../contas/session';
import { tasksKey } from '../tarefas/tasks';

const LAST = '23:58';

export function DayPeriodsPanel() {
  const { dayPeriods } = useMe();
  const client = useQueryClient();
  const toast = useToast();
  const online = useOnline();
  const [form, setForm] = useState(dayPeriods);
  const [problem, setProblem] = useState<string>();
  const save = useMutation({
    mutationFn: (periods: Profile['dayPeriods']) =>
      call(api.PATCH('/api/v1/me', { body: { dayPeriods: periods } })),
    onSuccess: (profile) => {
      client.setQueryData(meKey, profile);
      void client.invalidateQueries({ queryKey: tasksKey });
      toast('success', 'Períodos salvos.');
    },
    onError: (error) => toast('error', error.message),
  });
  const set = (change: Partial<typeof form>) => {
    setForm({ ...form, ...change });
    setProblem(undefined);
  };
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const { morningEnd, afternoonEnd } = form;
    if (!morningEnd || morningEnd === '00:00' || afternoonEnd <= morningEnd) {
      setProblem('A tarde precisa terminar depois da manhã.');
    } else if (afternoonEnd > LAST) setProblem(`Deixe a tarde terminar até ${LAST}.`);
    else save.mutate(form);
  };
  return (
    <Panel title="Períodos do dia">
      <p>Uma tarefa atrasa quando o período dela termina. A noite vai até o fim do dia.</p>
      <form className="form" noValidate onSubmit={submit}>
        <div className="form-row">
          <Field
            label="A manhã termina às"
            type="time"
            value={form.morningEnd}
            onChange={(e) => set({ morningEnd: e.target.value })}
          />
          <Field
            label="A tarde termina às"
            type="time"
            value={form.afternoonEnd}
            error={problem}
            onChange={(e) => set({ afternoonEnd: e.target.value })}
          />
        </div>
        <div className="actions">
          <Button type="submit" icon={faFloppyDisk} disabled={!online} loading={save.isPending}>
            Salvar períodos
          </Button>
        </div>
      </form>
    </Panel>
  );
}
