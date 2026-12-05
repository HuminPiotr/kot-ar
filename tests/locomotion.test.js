import { describe, it, expect } from 'vitest';
import { stepToward, landingHeight, screenToFeed, guideLegTarget, shouldFollow, legToward, chestSpot } from '../src/cat/locomotion.js';

describe('stepToward', () => {
  it('idzie w stronę celu z zadaną prędkością', () => {
    const r = stepToward({ x: 0, z: 0 }, { x: 1, z: 0 }, 0.5, 0.2);
    expect(r.x).toBeCloseTo(0.1); expect(r.z).toBeCloseTo(0); expect(r.arrived).toBe(false);
    expect(r.yaw).toBeCloseTo(Math.PI / 2); // +x
  });
  it('nie przeskakuje celu', () => {
    const r = stepToward({ x: 0, z: 0 }, { x: 0.05, z: 0 }, 1, 0.2);
    expect(r.x).toBeCloseTo(0.05); expect(r.arrived).toBe(true);
  });
});

describe('landingHeight', () => {
  const pts = (arr) => arr.map(([x, y, z]) => ({ position: { x, y, z } }));
  it('punkty łóżka pod kotem → ich wysokość', () => {
    expect(landingHeight(pts([[0.02, 0.5, -1], [-0.03, 0.52, -1.02], [0.01, 0.49, -0.98]]), { x: 0, z: -1 }, 0.6)).toBeCloseTo(0.5, 1);
  });
  it('pojedynczy punkt (szum) się nie liczy', () => {
    expect(landingHeight(pts([[0, 0.5, -1]]), { x: 0, z: -1 }, 0.6)).toBe(0);
  });
  it('punkty daleko w bok się nie liczą', () => {
    expect(landingHeight(pts([[1, 0.5, -1], [1.02, 0.5, -1], [0.98, 0.5, -1]]), { x: 0, z: -1 }, 0.6)).toBe(0);
  });
  it('punkty na podłodze → 0', () => {
    expect(landingHeight(pts([[0, 0.01, -1], [0.02, 0.02, -1], [0.01, 0, -1]]), { x: 0, z: -1 }, 0.6)).toBe(0);
  });
});

describe('screenToFeed', () => {
  it('środek ekranu = środek obrazu z kamery', () => {
    expect(screenToFeed(0.5, 0.5, { screenW: 390, screenH: 844, videoW: 480, videoH: 640 })).toEqual({ x: 0.5, y: 0.5 });
  });
  it('lewa krawędź ekranu leży w głębi obrazu (boki są ucięte)', () => {
    const f = screenToFeed(0, 0.5, { screenW: 390, screenH: 844, videoW: 480, videoH: 640 });
    // visible width fraction = (390/844) / (480/640) ≈ 0.616
    expect(f.x).toBeCloseTo(0.5 - 0.616 / 2, 2);
    expect(f.y).toBeCloseTo(0.5);
  });
});

describe('landingHeight – szum i ściany (po recenzji)', () => {
  const pts = (arr) => arr.map(([x, y, z]) => ({ position: { x, y, z } }));
  it('ten sam punkt zwrócony kilka razy to jeden punkt, nie grupa', () => {
    expect(landingHeight(pts([[0, 0.5, -1], [0, 0.5, -1], [0, 0.5, -1]]), { x: 0, z: -1 }, 0.6)).toBe(0);
  });
  it('punkty wyżej niż miejsce upuszczenia (ściana, wezgłowie) się nie liczą', () => {
    const bed = [[0.02, 0.5, -1], [-0.03, 0.51, -1.02], [0.01, 0.49, -0.98]];
    const wall = [[0.05, 0.9, -1.05], [0.06, 0.91, -1.04], [0.04, 0.9, -1.06]];
    expect(landingHeight(pts([...bed, ...wall]), { x: 0, z: -1 }, 0.6, { maxY: 0.7 })).toBeCloseTo(0.5, 1);
  });
  it('wygrywa najliczniejsza grupa, nie najwyższa', () => {
    const pillow = [[0.02, 0.62, -1], [0.03, 0.63, -1], [0.01, 0.61, -1]];
    const mattress = [[0, 0.45, -1], [0.05, 0.46, -1.01], [-0.05, 0.44, -0.99], [0.02, 0.45, -1.03], [-0.02, 0.46, -0.97], [0.04, 0.44, -1.02]];
    expect(landingHeight(pts([...pillow, ...mattress]), { x: 0, z: -1 }, 0.6, { maxY: 1 })).toBeCloseTo(0.45, 1);
  });
});

describe('guideLegTarget', () => {
  const cam = { x: 0, z: 0 }, fwd = { x: 0, z: -1 };
  it('pełny AR: odcinek od kamery', () => {
    const t = guideLegTarget({ cat: { x: 0, z: -1 }, cam, camFwd: fwd, h: 0.6, leg: 1, sideways: false });
    expect(t.x).toBeCloseTo(0); expect(t.z).toBeCloseTo(-1 - 1.8);
  });
  it('etap 1: w bok, ta sama głębokość, na zmianę w lewo i w prawo', () => {
    const a = guideLegTarget({ cat: { x: 0, z: -0.35 }, cam, camFwd: fwd, h: 0.12, leg: 1, sideways: true });
    const b = guideLegTarget({ cat: a, cam, camFwd: fwd, h: 0.12, leg: 2, sideways: true });
    expect(a.z).toBeCloseTo(-0.35); expect(b.z).toBeCloseTo(-0.35);
    expect(Math.sign(a.x)).toBe(-Math.sign(b.x - a.x));
    expect(Math.abs(a.x)).toBeGreaterThan(0.05);
  });
});

describe('shouldFollow', () => {
  const base = { slam: true, walking: false, state: 'idle', d: 4, h: 0.6, groundY: 0 };
  it('daleko na podłodze → tak', () => { expect(shouldFollow(base)).toBe(true); });
  it('na meblu → nie (nie chodzi w powietrzu)', () => { expect(shouldFollow({ ...base, groundY: 0.5 })).toBe(false); });
  it('blisko → nie', () => { expect(shouldFollow({ ...base, d: 2 })).toBe(false); });
  it('bez pełnego AR → nie', () => { expect(shouldFollow({ ...base, slam: false })).toBe(false); });
});

describe('legToward (do skarbu)', () => {
  const h = 0.6;
  it('daleko: odcinek 2h (kot nie odchodzi za daleko), nie ostatni', () => {
    const r = legToward({ cat: { x: 0, z: 0 }, target: { x: 0, z: -10 * h }, h });
    expect(r.z).toBeCloseTo(-2 * h); expect(r.x).toBeCloseTo(0); expect(r.final).toBe(false);
  });
  it('blisko: staje 1,2h przed celem (skrzynia wyskakuje dokładnie w kryjówce), ostatni', () => {
    const r = legToward({ cat: { x: 0, z: 0 }, target: { x: 2.5 * h, z: 0 }, h });
    expect(r.x).toBeCloseTo(1.3 * h); expect(r.final).toBe(true);
  });
  it('po ostatnim odcinku skrzynia stoi w samej kryjówce', () => {
    const spot = { x: 3 * h, z: -1 };
    const r = legToward({ cat: { x: 0, z: -1 }, target: spot, h });
    const at = chestSpot(spot, r, h);
    expect(at.x).toBeCloseTo(spot.x); expect(at.z).toBeCloseTo(spot.z);
  });
  it('cel tuż obok: zostaje w miejscu, ostatni', () => {
    const r = legToward({ cat: { x: 1, z: 1 }, target: { x: 1 + 0.5 * h, z: 1 }, h });
    expect(r.x).toBeCloseTo(1); expect(r.z).toBeCloseTo(1); expect(r.final).toBe(true);
  });
});

describe('guideLegTarget w wąskim kadrze (etap 1, pion)', () => {
  it('kot nie schodzi dalej niż 0,6h od środka', () => {
    const cam = { x: 0, z: 0 }, fwd = { x: 0, z: -1 }, h = 0.12;
    let cat = { x: 0, z: -0.35 };
    for (let leg = 1; leg <= 3; leg++) {
      cat = guideLegTarget({ cat, cam, camFwd: fwd, h, leg, sideways: true });
      expect(Math.abs(cat.x)).toBeLessThanOrEqual(0.6 * h + 1e-9);
    }
  });
});

describe('chestSpot', () => {
  it('kryjówka pod kotem → skrzynia odsunięta na 1,2h', () => {
    const p = chestSpot({ x: 0.1, z: -1 }, { x: 0, z: -1 }, 0.6);
    expect(Math.hypot(p.x - 0, p.z + 1)).toBeCloseTo(0.72);
  });
  it('kryjówka dalej niż 1,2h → bez zmian', () => {
    expect(chestSpot({ x: 2, z: -1 }, { x: 0, z: -1 }, 0.6)).toEqual({ x: 2, z: -1 });
  });
});

describe('shouldFollow – wyłączone', () => {
  it('gdy chodzenie za tobą jest wyłączone → nigdy', () => {
    expect(shouldFollow({ slam: true, walking: false, state: 'idle', d: 10, h: 0.6, groundY: 0, enabled: false })).toBe(false);
  });
});
