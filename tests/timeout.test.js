import { describe, it, expect, vi } from 'vitest';
import { withTimeout } from '../src/util/timeout.js';

describe('withTimeout', () => {
  it('obietnica, która nigdy się nie rozstrzyga → wartość zapasowa po czasie', async () => {
    vi.useFakeTimers();
    const p = withTimeout(new Promise(() => {}), 1500, 'zapas');
    vi.advanceTimersByTime(1500);
    await expect(p).resolves.toBe('zapas');
    vi.useRealTimers();
  });
  it('szybka obietnica wygrywa', async () => {
    await expect(withTimeout(Promise.resolve(true), 1500, false)).resolves.toBe(true);
  });
  it('odrzucona obietnica → wartość zapasowa', async () => {
    await expect(withTimeout(Promise.reject(new Error('x')), 1500, false)).resolves.toBe(false);
  });
});
