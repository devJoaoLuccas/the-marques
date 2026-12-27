import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { clockText, useCountdown, useLasting } from './hooks';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
const pass = (milliseconds: number) => {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
};

it('só avisa depois de o estado durar o tempo pedido, e recomeça do zero', () => {
  const { result, rerender } = renderHook(({ active }) => useLasting(active, 300), {
    initialProps: { active: true },
  });
  pass(299);
  expect(result.current).toBe(false);
  pass(1);
  expect(result.current).toBe(true);
  rerender({ active: false });
  expect(result.current).toBe(false);
  rerender({ active: true });
  expect(result.current).toBe(false);
});

it('conta até zero e pode recomeçar', () => {
  const { result } = renderHook(() => useCountdown(60));
  expect(result.current.left).toBe(60);
  pass(15_000);
  expect(clockText(result.current.left)).toBe('0:45');
  pass(60_000);
  expect(result.current.left).toBe(0);
  act(() => {
    result.current.start(60);
  });
  expect(result.current.left).toBe(60);
});
