import { describe, it, expect } from 'vitest';
import { createPerfGuard } from '../src/perf/perfGuard.js';

const run = (g, from, to, step) => { for (let t = from; t <= to; t += step) g.frame(t); };

describe('createPerfGuard', () => {
  it('20 kl./s przez 3 s → degradacja', () => {
    const g = createPerfGuard({ minFps: 24, windowMs: 3000 });
    run(g, 0, 3100, 50);
    expect(g.fps()).toBeCloseTo(20, 0);
    expect(g.shouldDegrade()).toBe(true);
  });
  it('60 kl./s → bez degradacji', () => {
    const g = createPerfGuard({ minFps: 24, windowMs: 3000 });
    run(g, 0, 3100, 16);
    expect(g.shouldDegrade()).toBe(false);
  });
  it('krótki spadek 0,5 s → bez degradacji', () => {
    const g = createPerfGuard({ minFps: 24, windowMs: 3000 });
    run(g, 0, 2000, 16);
    run(g, 2050, 2550, 100);
    run(g, 2566, 3300, 16);
    expect(g.shouldDegrade()).toBe(false);
  });
});
