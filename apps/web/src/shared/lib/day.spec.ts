import { describe, expect, it } from 'vitest';
import { addMonths, isDay, longDay, monthWeeks, rangeName, todayIn, weekOf } from './day';

describe('dias do calendário', () => {
  it('usa o dia da pessoa', () => {
    const now = new Date('2026-12-28T01:30:00Z');
    expect(todayIn('America/Sao_Paulo', now)).toBe('2026-12-27');
    expect(todayIn('Asia/Tokyo', now)).toBe('2026-12-28');
  });

  it('começa a semana na segunda', () => {
    expect([weekOf('2026-12-27')[0], weekOf('2026-12-27')[6]]).toEqual([
      '2026-12-21',
      '2026-12-27',
    ]);
    expect(weekOf('2026-12-28')[0]).toBe('2026-12-28');
  });

  it('cobre o mês com semanas inteiras', () => {
    const december = monthWeeks('2026-12-27');
    expect([december.length, december[0]?.[0], december.at(-1)?.[6]]).toEqual([
      5,
      '2026-11-30',
      '2027-01-03',
    ]);
    expect(monthWeeks('2027-02-10')).toHaveLength(4);
  });

  it('troca de mês sem pular o mês curto', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2027-01-15', -1)).toBe('2026-12-15');
  });

  it('escreve em português', () => {
    expect(longDay('2026-12-21')).toBe('Segunda-feira, 21 de dezembro');
    expect(rangeName('2026-12-21', '2026-12-27')).toBe('21 a 27 de dezembro');
    expect(rangeName('2026-12-28', '2027-01-03')).toBe('28 de dezembro a 3 de janeiro');
  });

  it('recusa um dia que não existe', () => {
    expect([isDay('2026-02-30'), isDay('x'), isDay(null), isDay('2026-02-28')]).toEqual([
      false,
      false,
      false,
      true,
    ]);
  });
});
