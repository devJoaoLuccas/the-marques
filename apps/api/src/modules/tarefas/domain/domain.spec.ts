import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { addDays, todayIn, weekdayOf } from './day.js';
import { lateNotice } from './late-notice.js';
import { DEFAULT_PERIODS, lateAt, periodOf } from './period.js';
import { progressOf } from './progress.js';
import { firstOccurrence, occurrencesBetween, type RepeatRule } from './repeat.js';

const SAO_PAULO = 'America/Sao_Paulo';

describe('dias', () => {
  it('usa o dia da pessoa, e não o de UTC', () => {
    const lateNight = new Date('2026-12-28T01:30:00Z');
    expect(todayIn(SAO_PAULO, lateNight)).toBe('2026-12-27');
    expect(todayIn('Asia/Tokyo', lateNight)).toBe('2026-12-28');
  });

  it('soma dias passando por mês, ano e fevereiro de ano bissexto', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
  });

  it('conta a semana de segunda (1) a domingo (7)', () => {
    expect([weekdayOf('2026-12-21'), weekdayOf('2026-12-27')]).toEqual([1, 7]);
  });
});

describe('períodos do dia', () => {
  it('coloca o horário no período, e a hora do fim já é do seguinte', () => {
    expect(
      ['00:00', '11:59', '12:00', '17:59', '18:00', '23:59'].map((time) =>
        periodOf(time, DEFAULT_PERIODS),
      ),
    ).toEqual(['morning', 'morning', 'afternoon', 'afternoon', 'evening', 'evening']);
  });

  it('respeita os períodos ajustados pela pessoa', () => {
    const periods = { morningEnd: '10:00', afternoonEnd: '16:30' };
    expect(periodOf('10:30', periods)).toBe('afternoon');
    expect(periodOf('16:30', periods)).toBe('evening');
  });
});

describe('atraso (TAR-07)', () => {
  const settings = { timezone: SAO_PAULO, periods: DEFAULT_PERIODS };
  const at = (plan: Partial<Parameters<typeof lateAt>[0]>) =>
    lateAt({ date: '2026-12-27', period: null, time: null, ...plan }, settings)?.toISOString();

  it('começa quando o período planejado termina, no fuso da pessoa', () => {
    expect(at({ period: 'morning' })).toBe('2026-12-27T15:00:00.000Z');
    expect(at({ period: 'afternoon' })).toBe('2026-12-27T21:00:00.000Z');
    expect(at({ period: 'evening' })).toBe('2026-12-28T02:59:00.000Z');
  });

  it('com horário, vale o fim do período em que ele cai', () => {
    expect(at({ time: '09:15' })).toBe('2026-12-27T15:00:00.000Z');
  });

  it('sem período, vale o fim do dia; sem dia, nunca atrasa', () => {
    expect(at({})).toBe('2026-12-28T02:59:00.000Z');
    expect(at({ date: null })).toBeUndefined();
  });

  it('acompanha o horário de verão', () => {
    const newYork = { timezone: 'America/New_York', periods: DEFAULT_PERIODS };
    const noon = (date: string) => lateAt({ date, period: 'morning', time: null }, newYork);
    expect(noon('2026-01-15')?.toISOString()).toBe('2026-01-15T17:00:00.000Z');
    expect(noon('2026-07-15')?.toISOString()).toBe('2026-07-15T16:00:00.000Z');
  });
});

describe('aviso de atraso', () => {
  it('leva o nome quando é uma só', () => {
    expect(lateNotice(['Enviar proposta'], 'morning')).toEqual({
      title: 'Tarefa atrasada',
      body: 'Ficou da manhã: Enviar proposta.',
    });
  });

  it('agrupa as do mesmo período', () => {
    expect(lateNotice(['A', 'B'], 'afternoon').body).toBe('Ficaram da tarde: A e B.');
    expect(lateNotice(['A', 'B', 'C', 'D'], 'evening')).toEqual({
      title: '4 tarefas atrasadas',
      body: 'Ficaram do dia: A, B e mais 2.',
    });
  });

  it('encurta nomes longos', () => {
    expect(lateNotice(['x'.repeat(200)], 'morning').body.length).toBeLessThan(110);
  });
});

describe('andamento do projeto (TAR-06)', () => {
  it('é concluídas ÷ total, e vazio é 0%', () => {
    expect(progressOf({ done: 0, total: 0 })).toBe(0);
    expect(progressOf({ done: 1, total: 4 })).toBe(25);
    expect(progressOf({ done: 3, total: 3 })).toBe(100);
  });

  it('só mostra 100% quando tudo terminou', () => {
    expect(progressOf({ done: 299, total: 300 })).toBe(99);
  });
});

describe('repetição (TAR-08)', () => {
  const daily: RepeatRule = { frequency: 'daily', weekdays: [] };
  const monthly: RepeatRule = { frequency: 'monthly', weekdays: [] };
  const weekly = (...weekdays: number[]): RepeatRule => ({ frequency: 'weekly', weekdays });

  it('repete todo dia', () => {
    expect(occurrencesBetween(daily, '2026-12-30', '2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
  });

  it('repete nos dias da semana escolhidos', () => {
    expect(occurrencesBetween(weekly(1, 3), '2026-12-21', '2026-12-21', '2027-01-03')).toEqual([
      '2026-12-21',
      '2026-12-23',
      '2026-12-28',
      '2026-12-30',
    ]);
  });

  it('no mês curto, usa o último dia, e volta ao dia certo depois', () => {
    expect(occurrencesBetween(monthly, '2027-01-31', '2027-01-31', '2027-04-30')).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
      '2027-04-30',
    ]);
  });

  it('começa no primeiro dia que a regra aceita', () => {
    expect(firstOccurrence(weekly(5), '2026-12-22')).toBe('2026-12-25');
    expect(firstOccurrence(weekly(2), '2026-12-22')).toBe('2026-12-22');
    expect(firstOccurrence(monthly, '2026-12-22')).toBe('2026-12-22');
  });

  it('criar em partes dá o mesmo resultado que criar de uma vez', () => {
    const rule = fc.oneof(
      fc.constant(daily),
      fc.constant(monthly),
      fc
        .uniqueArray(fc.integer({ min: 1, max: 7 }), { minLength: 1 })
        .map((days) => weekly(...days)),
    );
    void fc.assert(
      fc.property(rule, fc.nat(1_000), fc.nat(90), fc.nat(90), (rule, shift, first, second) => {
        const start = addDays('2026-01-01', shift);
        const middle = addDays(start, first);
        const end = addDays(middle, second);
        expect([
          ...occurrencesBetween(rule, start, start, middle),
          ...occurrencesBetween(rule, start, addDays(middle, 1), end),
        ]).toEqual(occurrencesBetween(rule, start, start, end));
      }),
    );
  });
});
