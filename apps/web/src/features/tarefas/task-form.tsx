import { faFloppyDisk, faPen, faPlus, faXmark } from '@fortawesome/free-solid-svg-icons';
import { Fragment, useState, type SubmitEvent } from 'react';
import { ApiError } from '../../shared/api/api-error';
import { useNow, useOnline } from '../../shared/lib/hooks';
import { todayIn, weekdayOf } from '../../shared/lib/day';
import { Button } from '../../shared/ui/button';
import { DateField } from '../../shared/ui/date-field';
import { Dialog } from '../../shared/ui/dialog';
import { Field, SelectField, TextField } from '../../shared/ui/field';
import { useToast } from '../../shared/ui/toasts';
import { useMe } from '../contas/session';
import {
  ChecklistDialog,
  ChecklistSummary,
  fromDrafts,
  toDrafts,
  type ItemDraft,
} from './checklist-editor';
import {
  NO_PLAN,
  periodOf,
  SLOTS,
  slotName,
  type Period,
  type RepeatRule,
  type Task,
} from './plan';
import type { NewTaskAt } from './task-actions-context';
import { useCategories, useCreateTask, useEditTask, useProjects, type Scope } from './tasks';

const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const DAY_NAMES = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];

type Props = { onClose: () => void } & (
  { task: Task; at?: never } | { task?: never; at: NewTaskAt }
);

interface Form extends Record<
  'title' | 'notes' | 'projectId' | 'categoryId' | 'date' | 'dueDate' | 'time',
  string
> {
  period: Period | '';
  frequency: RepeatRule['frequency'] | '';
  weekdays: number[];
  items: ItemDraft[];
}

const initial = (task: Task | undefined, at: NewTaskAt = {}): Form => {
  const empty = {
    title: '',
    notes: '',
    items: [],
    projectId: null,
    categoryId: null,
    dueDate: null,
    repeat: null,
  };
  const from = task ?? { ...empty, ...NO_PLAN, ...at };
  return {
    title: from.title,
    notes: from.notes,
    projectId: from.projectId ?? '',
    categoryId: from.categoryId ?? '',
    date: from.date ?? '',
    dueDate: from.dueDate ?? '',
    period: from.period ?? '',
    time: from.time ?? '',
    frequency: from.repeat?.frequency ?? '',
    weekdays: from.repeat?.weekdays ?? [],
    items: toDrafts(from.items),
  };
};

export function TaskForm({ task, at, onClose }: Props) {
  const { dayPeriods, timezone } = useMe();
  const today = todayIn(timezone, useNow());
  const toast = useToast();
  const online = useOnline();
  const { data: projects = [] } = useProjects();
  const { data: categories = [] } = useCategories();
  const create = useCreateTask();
  const edit = useEditTask();
  const save = task ? edit : create;
  const [form, setForm] = useState(() => initial(task, at));
  const [listOpen, setListOpen] = useState(false);
  const [scope, setScope] = useState<Scope>('one');
  const [problem, setProblem] = useState<{ field: string; text: string }>();
  const set = (change: Partial<Form>) => {
    setForm((current) => ({ ...current, ...change }));
    setProblem(undefined);
    if (save.isError) save.reset();
  };
  const errorOf = (field: string) => {
    if (problem?.field === field) return problem.text;
    return save.error instanceof ApiError ? save.error.field(field) : undefined;
  };
  // Uma ocorrência sozinha não muda a regra da repetição.
  const onlyThis = Boolean(task?.repeat) && scope === 'one';

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    if (!online || save.isPending) return;
    if (!form.title.trim()) {
      setProblem({ field: 'title', text: 'Digite o que precisa ser feito.' });
      return;
    }
    if (!form.date && (form.time || form.period || (form.frequency && !onlyThis))) {
      setProblem({ field: 'date', text: 'Escolha o dia.' });
      return;
    }
    const weekly = form.frequency === 'weekly';
    if (weekly && !onlyThis && form.weekdays.length === 0) {
      setProblem({ field: 'weekdays', text: 'Escolha pelo menos um dia da semana.' });
      return;
    }
    const fields = {
      title: form.title.trim(),
      notes: form.notes.trim(),
      items: fromDrafts(form.items),
      projectId: form.projectId || null,
      categoryId: form.categoryId || null,
      date: form.date || null,
      dueDate: form.dueDate || null,
      period: form.time ? null : form.period || null,
      time: form.time || null,
      repeat: form.frequency
        ? { frequency: form.frequency, weekdays: weekly ? form.weekdays : [] }
        : null,
    };
    const done = {
      onSuccess: () => {
        toast('success', task ? 'Tarefa salva.' : 'Tarefa criada.');
        onClose();
      },
    };
    if (!task) create.mutate(fields, done);
    else {
      const range = task.repeat ? scope : 'following';
      edit.mutate({ ...fields, id: task.id, version: task.version, scope: range }, done);
    }
  };
  const general =
    save.error && !(save.error instanceof ApiError && save.error.fields.length > 0)
      ? save.error.message
      : errorOf('weekdays');

  return (
    <Dialog
      icon={task ? faPen : faPlus}
      title={task ? 'Editar tarefa' : 'Nova tarefa'}
      onClose={onClose}
    >
      <form className="form" noValidate onSubmit={submit}>
        <Field
          label="O que precisa ser feito"
          value={form.title}
          maxLength={200}
          autoFocus
          error={errorOf('title')}
          onChange={(e) => set({ title: e.target.value })}
        />
        <ChecklistSummary items={form.items} onOpen={() => setListOpen(true)} />
        <div className="form-row">
          <DateField
            label="Dia"
            value={form.date}
            today={today}
            error={errorOf('date')}
            onChange={(date) => set(date ? { date } : { date, period: '', time: '' })}
          />
          <DateField
            label="Prazo"
            // Sem um prazo escolhido, vale o dia.
            value={form.dueDate || form.date}
            today={today}
            empty="Sem prazo"
            clearable={form.dueDate !== ''}
            error={errorOf('dueDate')}
            hint={form.date && !form.dueDate ? 'Igual ao dia.' : undefined}
            onChange={(day) => set({ dueDate: day === form.date ? '' : day })}
          />
          <Field
            label="Horário"
            type="time"
            value={form.time}
            error={errorOf('time')}
            onChange={(e) => set({ time: e.target.value })}
          />
          <SelectField
            label="Período"
            value={form.time ? periodOf(form.time, dayPeriods) : form.period}
            disabled={Boolean(form.time)}
            {...(form.time ? { hint: 'Vem do horário.' } : {})}
            onChange={(e) => set({ period: e.target.value as Period | '' })}
          >
            {SLOTS.map((slot) => (
              <option key={slot} value={slot ?? ''}>
                {slotName(slot)}
              </option>
            ))}
          </SelectField>
          <SelectField
            label="Projeto"
            value={form.projectId}
            error={errorOf('projectId')}
            onChange={(e) => set({ projectId: e.target.value })}
          >
            <option value="">Sem projeto</option>
            {projects.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </SelectField>
          <SelectField
            label="Categoria"
            value={form.categoryId}
            error={errorOf('categoryId')}
            onChange={(e) => set({ categoryId: e.target.value })}
          >
            <option value="">Sem categoria</option>
            {categories.map(({ id, name, active, subcategories }) => (
              <Fragment key={id}>
                {(active || id === task?.categoryId) && <option value={id}>{name}</option>}
                {subcategories
                  .filter((sub) => (active && sub.active) || sub.id === task?.categoryId)
                  .map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {name} › {sub.name}
                    </option>
                  ))}
              </Fragment>
            ))}
          </SelectField>
        </div>
        {task?.repeat && (
          <fieldset className="choices">
            <legend>Aplicar a mudança</legend>
            <div>
              {(
                [
                  ['one', 'Só nesta'],
                  ['following', 'Nesta e nas próximas'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className="button button-secondary"
                  aria-pressed={scope === value}
                  onClick={() => setScope(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {!onlyThis && (
          <>
            <SelectField
              label="Repetir"
              value={form.frequency}
              onChange={(e) => {
                const frequency = e.target.value as RepeatRule['frequency'] | '';
                const suggested = form.date ? [weekdayOf(form.date)] : [];
                const weekdays = form.weekdays.length > 0 ? form.weekdays : suggested;
                set({ frequency, weekdays });
              }}
            >
              <option value="">Não repete</option>
              <option value="daily">Todo dia</option>
              <option value="weekly">Toda semana</option>
              <option value="monthly">Todo mês, no mesmo dia</option>
            </SelectField>
            {form.frequency === 'weekly' && (
              <fieldset className="choices">
                <legend>Nestes dias</legend>
                <div>
                  {WEEKDAYS.map((label, i) => {
                    const day = i + 1;
                    const on = form.weekdays.includes(day);
                    const others = form.weekdays.filter((other) => other !== day);
                    return (
                      <button
                        key={label}
                        type="button"
                        className="button button-secondary"
                        aria-label={DAY_NAMES[i]}
                        aria-pressed={on}
                        onClick={() => set({ weekdays: on ? others : [...others, day].sort() })}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            )}
          </>
        )}
        <TextField
          label="Notas"
          value={form.notes}
          maxLength={5_000}
          error={errorOf('notes')}
          onChange={(e) => set({ notes: e.target.value })}
        />
        {general && (
          <p className="field-error" role="alert">
            {general}
          </p>
        )}
        <div className="dialog-actions">
          <Button icon={faXmark} onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="submit"
            icon={task ? faFloppyDisk : faPlus}
            kind="primary"
            disabled={!online}
            loading={save.isPending}
          >
            {task ? 'Salvar tarefa' : 'Criar tarefa'}
          </Button>
        </div>
      </form>
      {listOpen && (
        <ChecklistDialog
          items={form.items}
          onDone={(items) => {
            set({ items });
            setListOpen(false);
          }}
          onClose={() => setListOpen(false)}
        />
      )}
    </Dialog>
  );
}
