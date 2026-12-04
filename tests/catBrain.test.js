import { describe, it, expect } from 'vitest';
import { createCatBrain } from '../src/cat/catBrain.js';
import { SLEEP_AFTER_MS } from '../src/config.js';

const durations = { jump: 1.33, sit: 2, call: 1.6, hit: 0.6, death: 1.33, sleep: 3, idle: 2 };

function awake(t = 0) {
  const b = createCatBrain(t, { durations });
  b.handle({ type: 'appear' }, t);
  b.tick(t + 1500);
  return b;
}

describe('createCatBrain', () => {
  it('appear: skok, dźwięk pop, patrzy w kamerę, potem idle', () => {
    const b = createCatBrain(0, { durations });
    expect(b.state).toBe('hidden');
    const a = b.handle({ type: 'appear' }, 0);
    expect(a).toContainEqual({ type: 'play', clip: 'jump', loop: false, then: 'idle' });
    expect(a).toContainEqual({ type: 'sound', name: 'pop' });
    expect(a).toContainEqual({ type: 'look', target: 'camera' });
    expect(b.state).toBe('appearing');
    b.tick(1000);
    expect(b.state).toBe('appearing');
    b.tick(1400);
    expect(b.state).toBe('idle');
  });

  it('ukryty kot ignoruje gesty', () => {
    const b = createCatBrain(0, { durations });
    expect(b.handle({ type: 'open_palm' }, 10)).toEqual([]);
    expect(b.state).toBe('hidden');
  });

  it('otwarta dłoń: siad + blip, potem wraca do idle', () => {
    const b = awake();
    const a = b.handle({ type: 'open_palm' }, 2000);
    expect(a).toContainEqual({ type: 'play', clip: 'sit', loop: false, then: 'idle' });
    expect(a).toContainEqual({ type: 'sound', name: 'blip' });
    expect(b.state).toBe('trick');
    b.tick(2000 + 2100);
    expect(b.state).toBe('idle');
  });

  it('pięść: padnij i trzyma pozę', () => {
    const b = awake();
    const a = b.handle({ type: 'fist' }, 2000);
    expect(a).toContainEqual({ type: 'play', clip: 'death', loop: false });
    b.tick(2000 + 5000);
    expect(b.state).toBe('trick');
  });

  it('machanie: wołanie + miau', () => {
    const b = awake();
    const a = b.handle({ type: 'wave' }, 2000);
    expect(a).toContainEqual({ type: 'play', clip: 'call', loop: false, then: 'idle' });
    expect(a).toContainEqual({ type: 'sound', name: 'meow' });
  });

  it('dłoń w kadrze: patrzy na dłoń; dłoń znika: patrzy w kamerę', () => {
    const b = awake();
    expect(b.handle({ type: 'hand_enter' }, 2000)).toContainEqual({ type: 'look', target: 'hand' });
    expect(b.handle({ type: 'hand_leave' }, 2100)).toContainEqual({ type: 'look', target: 'camera' });
  });

  it('chwyt: niesiony, gesty ignorowane, puszczenie i lądowanie', () => {
    const b = awake();
    const g = b.handle({ type: 'grab' }, 2000);
    expect(g).toContainEqual({ type: 'carry', on: true });
    expect(g).toContainEqual({ type: 'play', clip: 'hit', loop: false, then: 'idle' });
    expect(g).toContainEqual({ type: 'sound', name: 'meow_angry' });
    expect(b.state).toBe('carried');
    expect(b.handle({ type: 'fist' }, 2100)).toEqual([]);
    expect(b.handle({ type: 'release' }, 2200)).toContainEqual({ type: 'carry', on: false });
    expect(b.state).toBe('falling');
    const l = b.handle({ type: 'landed' }, 2500);
    expect(l).toContainEqual({ type: 'play', clip: 'jump', loop: false, then: 'idle' });
    expect(l).toContainEqual({ type: 'sound', name: 'purr' });
    expect(b.state).toBe('idle');
  });

  it('pinch_end podczas niesienia działa jak puszczenie', () => {
    const b = awake();
    b.handle({ type: 'grab' }, 2000);
    expect(b.handle({ type: 'pinch_end' }, 2300)).toContainEqual({ type: 'carry', on: false });
    expect(b.state).toBe('falling');
  });

  it('zasypia po 20 s bez interakcji, budzi go machnięcie', () => {
    const b = awake();
    b.handle({ type: 'open_palm' }, 2000);
    expect(b.tick(2000 + SLEEP_AFTER_MS - 100)).not.toContainEqual({ type: 'play', clip: 'sleep', loop: true });
    expect(b.tick(2000 + SLEEP_AFTER_MS)).toContainEqual({ type: 'play', clip: 'sleep', loop: true });
    expect(b.state).toBe('sleeping');
    expect(b.handle({ type: 'open_palm' }, 30000)).toEqual([]);
    const w = b.handle({ type: 'wave' }, 30100);
    expect(w).toContainEqual({ type: 'play', clip: 'idle', loop: true });
    expect(w).toContainEqual({ type: 'look', target: 'camera' });
    expect(b.state).toBe('idle');
  });

  it('stuknięcie budzi śpiącego kota', () => {
    const b = awake();
    b.tick(SLEEP_AFTER_MS + 2000);
    expect(b.state).toBe('sleeping');
    expect(b.handle({ type: 'tap_cat' }, 30000)).toContainEqual({ type: 'play', clip: 'idle', loop: true });
  });

  it('menu daje te same reakcje co gesty', () => {
    const b = awake();
    expect(b.handle({ type: 'menu', action: 'sit' }, 2000)).toContainEqual({ type: 'play', clip: 'sit', loop: false, then: 'idle' });
    expect(b.handle({ type: 'menu', action: 'play_dead' }, 3000)).toContainEqual({ type: 'play', clip: 'death', loop: false });
    expect(b.handle({ type: 'menu', action: 'meow' }, 4000)).toContainEqual({ type: 'sound', name: 'meow' });
    expect(b.handle({ type: 'menu', action: 'sleep' }, 5000)).toContainEqual({ type: 'play', clip: 'sleep', loop: true });
    expect(b.state).toBe('sleeping');
  });
});

describe('menu dotykowe a śpiący kot', () => {
  it('przycisk z menu budzi kota i wykonuje sztuczkę', () => {
    const b = awake();
    b.tick(SLEEP_AFTER_MS + 2000);
    expect(b.state).toBe('sleeping');
    const a = b.handle({ type: 'menu', action: 'sit' }, 30000);
    expect(a).toContainEqual({ type: 'play', clip: 'sit', loop: false, then: 'idle' });
    expect(a).toContainEqual({ type: 'look', target: 'camera' });
    expect(b.state).toBe('trick');
  });
});

describe('leżący kot nie kręci głową', () => {
  it('pięść (padnij) wyłącza śledzenie wzrokiem', () => {
    const b = awake();
    expect(b.handle({ type: 'fist' }, 2000)).toContainEqual({ type: 'look', target: 'none' });
  });
  it('dłoń przed leżącym kotem nie włącza patrzenia', () => {
    const b = awake();
    b.handle({ type: 'fist' }, 2000);
    expect(b.handle({ type: 'hand_enter' }, 2100)).not.toContainEqual({ type: 'look', target: 'hand' });
  });
  it('następna sztuczka znowu patrzy w kamerę', () => {
    const b = awake();
    b.handle({ type: 'fist' }, 2000);
    expect(b.handle({ type: 'open_palm' }, 3500)).toContainEqual({ type: 'look', target: 'camera' });
  });
});
