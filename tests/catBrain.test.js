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

const walk = (mode, pace = 'walk') => ({ type: 'walk', mode, pace });

describe('chodź za mną (prowadzenie)', () => {
  it('kciuk w górę: kot rusza, nie śledzi wzrokiem', () => {
    const b = awake();
    const a = b.handle({ type: 'thumb_up' }, 2000);
    expect(b.state).toBe('guiding');
    expect(a).toContainEqual(walk('guide'));
    expect(a).toContainEqual({ type: 'play', clip: 'walk', loop: true });
    expect(a).toContainEqual({ type: 'look', target: 'none' });
  });
  it('przycisk „Chodź” działa tak samo', () => {
    const b = awake();
    expect(b.handle({ type: 'menu', action: 'come' }, 2000)).toContainEqual(walk('guide'));
  });
  it('po dojściu odwraca się i woła', () => {
    const b = awake();
    b.handle({ type: 'thumb_up' }, 2000);
    const a = b.handle({ type: 'arrived' }, 3000);
    expect(a).toContainEqual({ type: 'face', target: 'camera' });
    expect(a).toContainEqual({ type: 'play', clip: 'call', loop: false, then: 'idle' });
    expect(a).toContainEqual({ type: 'sound', name: 'meow' });
    expect(b.state).toBe('guiding');
  });
  it('„blisko” w trakcie chodu nic nie robi; po zawołaniu – kolejny odcinek', () => {
    const b = awake();
    b.handle({ type: 'thumb_up' }, 2000);
    expect(b.handle({ type: 'near' }, 2500)).toEqual([]);
    b.handle({ type: 'arrived' }, 3000);
    expect(b.handle({ type: 'near' }, 4000)).toContainEqual(walk('guide'));
  });
  it('po trzech odcinkach siada i mruczy', () => {
    const b = awake();
    b.handle({ type: 'thumb_up' }, 2000);
    let t = 3000;
    for (let leg = 1; leg < 3; leg++) { b.handle({ type: 'arrived' }, t); b.handle({ type: 'near' }, t + 500); t += 2000; }
    b.handle({ type: 'arrived' }, t);
    const a = b.handle({ type: 'near' }, t + 500);
    expect(a).toContainEqual({ type: 'play', clip: 'sit', loop: false, then: 'idle' });
    expect(a).toContainEqual({ type: 'sound', name: 'purr' });
    expect(b.state).toBe('trick');
  });
  it('pięść przerywa prowadzenie', () => {
    const b = awake();
    b.handle({ type: 'thumb_up' }, 2000);
    const a = b.handle({ type: 'fist' }, 2500);
    expect(a).toContainEqual({ type: 'stop' });
    expect(a).toContainEqual({ type: 'play', clip: 'death', loop: false });
    expect(b.state).toBe('trick');
  });
  it('chwyt w trakcie chodu zatrzymuje i podnosi', () => {
    const b = awake();
    b.handle({ type: 'thumb_up' }, 2000);
    const a = b.handle({ type: 'grab' }, 2500);
    expect(a).toContainEqual({ type: 'stop' });
    expect(b.state).toBe('carried');
  });
  it('kot nie zasypia w trakcie prowadzenia', () => {
    const b = awake();
    b.handle({ type: 'thumb_up' }, 2000);
    expect(b.tick(2000 + SLEEP_AFTER_MS + 1000)).toEqual([]);
    expect(b.state).toBe('guiding');
  });
});

describe('kot idzie za tobą', () => {
  it('daleko → idzie', () => {
    const b = awake();
    const a = b.handle({ type: 'far', run: false }, 2000);
    expect(b.state).toBe('following');
    expect(a).toContainEqual(walk('follow'));
    expect(a).toContainEqual({ type: 'play', clip: 'walk', loop: true });
  });
  it('bardzo daleko → biegnie', () => {
    const b = awake();
    const a = b.handle({ type: 'far', run: true }, 2000);
    expect(a).toContainEqual(walk('follow', 'run'));
    expect(a).toContainEqual({ type: 'play', clip: 'run', loop: true });
  });
  it('śpiący kot budzi się i idzie', () => {
    const b = awake();
    b.tick(SLEEP_AFTER_MS + 2000);
    expect(b.state).toBe('sleeping');
    expect(b.handle({ type: 'far', run: false }, 30000)).toContainEqual(walk('follow'));
  });
  it('w trakcie prowadzenia ignoruje oddalenie', () => {
    const b = awake();
    b.handle({ type: 'thumb_up' }, 2000);
    expect(b.handle({ type: 'far', run: false }, 2500)).toEqual([]);
  });
  it('po dojściu siada przodem do ciebie', () => {
    const b = awake();
    b.handle({ type: 'far', run: false }, 2000);
    const a = b.handle({ type: 'arrived' }, 4000);
    expect(a).toContainEqual({ type: 'face', target: 'camera' });
    expect(a).toContainEqual({ type: 'play', clip: 'sit', loop: false, then: 'idle' });
    expect(b.state).toBe('trick');
  });
});

describe('pogłaskanie w trakcie sztuczki', () => {
  it('wraca do idle', () => {
    const b = awake();
    b.handle({ type: 'fist' }, 2000);
    b.handle({ type: 'tap_cat' }, 3000);
    expect(b.state).toBe('idle');
  });
});

describe('postaw ponownie', () => {
  it('reset chowa kota i zatrzymuje chód; potem może się znów pojawić', () => {
    const b = awake();
    b.handle({ type: 'thumb_up' }, 2000);
    expect(b.handle({ type: 'reset' }, 2500)).toContainEqual({ type: 'stop' });
    expect(b.state).toBe('hidden');
    b.handle({ type: 'appear' }, 3000);
    expect(b.state).toBe('appearing');
  });
});

describe('skarb', () => {
  const guide = (b, t = 2000) => { b.handle({ type: 'thumb_up' }, t); };
  it('do skarbu: bez limitu 3 odcinków', () => {
    const b = awake(); b.toTreasure = true; guide(b);
    let t = 3000;
    for (let leg = 1; leg <= 4; leg++) {
      b.handle({ type: 'arrived' }, t);
      expect(b.handle({ type: 'near' }, t + 500)).toContainEqual(walk('guide'));
      t += 2000;
    }
  });
  it('ostatni odcinek: siada, miauczy i odsłania skarb', () => {
    const b = awake(); b.toTreasure = true; guide(b);
    const a = b.handle({ type: 'arrived', final: true }, 3000);
    expect(a).toContainEqual({ type: 'face', target: 'camera' });
    expect(a).toContainEqual({ type: 'play', clip: 'sit', loop: false, then: 'idle' });
    expect(a).toContainEqual({ type: 'sound', name: 'meow' });
    expect(a).toContainEqual({ type: 'reveal' });
    expect(b.state).toBe('trick');
  });
  it('plan B: koniec 3. odcinka z nagrodą', () => {
    const b = awake(); b.reward = true; guide(b);
    let t = 3000, a;
    for (let leg = 1; leg <= 3; leg++) { b.handle({ type: 'arrived' }, t); a = b.handle({ type: 'near' }, t + 500); t += 2000; }
    expect(a).toContainEqual({ type: 'reveal' });
  });
  it('bez nagrody: koniec bez reveal', () => {
    const b = awake(); guide(b);
    let t = 3000, a;
    for (let leg = 1; leg <= 3; leg++) { b.handle({ type: 'arrived' }, t); a = b.handle({ type: 'near' }, t + 500); t += 2000; }
    expect(a).not.toContainEqual({ type: 'reveal' });
  });
});
