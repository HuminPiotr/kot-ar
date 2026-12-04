import { describe, it, expect } from 'vitest';
import { createPerfGuard } from '../src/perf/perfGuard.js';

const run = (g, from, to, step) => { for (let t = from; t <= to; t += step) g.frame(t); };
// Like main.js: ask before every frame; true if it ever said "degrade".
const everDegrades = (g, from, to, step) => { let any = false; for (let t = from; t <= to; t += step) { g.frame(t); any ||= g.shouldDegrade(); } return any; };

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

describe('przerwy w klatkach', () => {
  it('2,2 s przerwy przy 60 kl./s (np. zerknięcie do innej aplikacji) → bez degradacji', () => {
    const g = createPerfGuard({ minFps: 24, windowMs: 3000 });
    run(g, 0, 1000, 16);
    expect(everDegrades(g, 3200, 4400, 16)).toBe(false);
  });
  it('1 s przerwy przy 30 kl./s → bez degradacji', () => {
    const g = createPerfGuard({ minFps: 24, windowMs: 3000 });
    run(g, 0, 2000, 33);
    expect(everDegrades(g, 3000, 4000, 33)).toBe(false);
  });
  it('reset() czyści pomiar', () => {
    const g = createPerfGuard({ minFps: 24, windowMs: 3000 });
    run(g, 0, 3100, 50);
    g.reset();
    expect(g.shouldDegrade()).toBe(false);
  });
  it('naprawdę wolny telefon nadal degraduje', () => {
    const g = createPerfGuard({ minFps: 24, windowMs: 3000 });
    run(g, 0, 3200, 120); // ~8 kl./s, przerwy 120 ms
    expect(g.shouldDegrade()).toBe(true);
  });
});
