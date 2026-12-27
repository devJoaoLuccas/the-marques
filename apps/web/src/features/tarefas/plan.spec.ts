import { describe, expect, it } from 'vitest';
import { periodOf, placeName, planAt, stepPlan, type Plan } from './plan';

const at = (date: string | null, period: Plan['period'], time: string | null = null): Plan => ({
  date,
  period,
  time,
});

describe('planejar uma tarefa', () => {
  it('mantém o horário só dentro do mesmo período', () => {
    const task = at('2026-12-21', 'afternoon', '15:00');
    expect(planAt(task, '2026-12-22', 'afternoon')).toEqual(at('2026-12-22', 'afternoon', '15:00'));
    expect(planAt(task, '2026-12-22', 'morning')).toEqual(at('2026-12-22', 'morning'));
    expect(planAt(task, null, 'morning')).toEqual(at(null, null));
  });

  it('anda com as setas e para nas pontas do dia', () => {
    const task = at('2026-12-31', 'evening');
    expect(stepPlan(task, 'ArrowRight')).toEqual(at('2027-01-01', 'evening'));
    expect(stepPlan(task, 'ArrowLeft')).toEqual(at('2026-12-30', 'evening'));
    expect(stepPlan(task, 'ArrowUp')).toEqual(at('2026-12-31', 'afternoon'));
    expect(stepPlan(task, 'ArrowDown')).toBeNull();
    expect(stepPlan(at('2026-12-31', 'morning'), 'ArrowUp')).toEqual(at('2026-12-31', null));
    expect(stepPlan(at('2026-12-31', null), 'ArrowUp')).toBeNull();
    expect(stepPlan(at(null, null), 'ArrowRight')).toBeNull();
    expect(stepPlan(task, 'Enter')).toBeNull();
  });

  it('usa os períodos da pessoa', () => {
    const periods = { morningEnd: '11:00', afternoonEnd: '17:00' };
    expect(['10:59', '11:00', '17:00'].map((time) => periodOf(time, periods))).toEqual([
      'morning',
      'afternoon',
      'evening',
    ]);
  });

  it('diz onde a tarefa está', () => {
    expect(placeName(at('2026-12-21', 'morning'))).toBe('seg, 21/12, manhã');
    expect(placeName(at('2026-12-21', null))).toBe('seg, 21/12, dia todo');
    expect(placeName(at('2026-12-21', 'evening', '20:00'))).toBe('seg, 21/12, 20:00');
    expect(placeName(at(null, null))).toBe('sem dia');
  });
});
