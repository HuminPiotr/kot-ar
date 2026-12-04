import { describe, it, expect } from 'vitest';
import { pickHit } from '../src/ar/xr8Source.js';

// Fake 8th Wall hitTest: feature points at given normalized screen spots.
function fakeHitTest({ points = [], surface = null }) {
  return (x, y, types) => {
    const out = [];
    if (types.includes('FEATURE_POINT')) {
      for (const p of points) if (Math.abs(p.x - x) < 0.005 && Math.abs(p.y - y) < 0.005) out.push({ type: 'FEATURE_POINT', position: p.pos, distance: p.d });
    }
    if (surface && (types.includes('ESTIMATED_SURFACE') || types.includes('DETECTED_SURFACE'))) out.push(surface);
    return out;
  };
}

describe('pickHit', () => {
  it('punkt pod palcem wygrywa z podłogą', () => {
    const ht = fakeHitTest({ points: [{ x: 0.5, y: 0.6, pos: { x: 0, y: -0.3, z: -0.5 }, d: 0.6 }], surface: { type: 'ESTIMATED_SURFACE', position: { x: 0, y: -1.2, z: -1.5 } } });
    expect(pickHit(ht, 0.5, 0.6, { allowSurface: true })).toEqual({ point: { x: 0, y: -0.3, z: -0.5 }, how: 'table' });
  });
  it('z kilku punktów bierze najbliższy aparatowi', () => {
    const ht = (x, y, t) => (t.includes('FEATURE_POINT') && x === 0.5 && y === 0.5
      ? [{ type: 'FEATURE_POINT', position: { x: 0, y: -1, z: -2 }, distance: 2.2 }, { type: 'FEATURE_POINT', position: { x: 0, y: -0.3, z: -0.5 }, distance: 0.6 }]
      : []);
    expect(pickHit(ht, 0.5, 0.5).point).toEqual({ x: 0, y: -0.3, z: -0.5 });
  });
  it('punkt obok stuknięcia, gdy pod palcem nic nie ma', () => {
    const ht = fakeHitTest({ points: [{ x: 0.52, y: 0.6, pos: { x: 0.01, y: -0.3, z: -0.5 }, d: 0.6 }] });
    expect(pickHit(ht, 0.5, 0.6)).toEqual({ point: { x: 0.01, y: -0.3, z: -0.5 }, how: 'near' });
  });
  it('bez punktów i bez zgody na podłogę → null', () => {
    const ht = fakeHitTest({ surface: { type: 'ESTIMATED_SURFACE', position: { x: 0, y: -1.2, z: -1.5 } } });
    expect(pickHit(ht, 0.5, 0.6, { allowSurface: false })).toBeNull();
  });
  it('bez punktów, ze zgodą → szacowana powierzchnia', () => {
    const ht = fakeHitTest({ surface: { type: 'ESTIMATED_SURFACE', position: { x: 0, y: -1.2, z: -1.5 } } });
    expect(pickHit(ht, 0.5, 0.6, { allowSurface: true })).toEqual({ point: { x: 0, y: -1.2, z: -1.5 }, how: 'surface' });
  });
});

describe('pickHit – rozsądna odległość', () => {
  const at = (pos) => (x, y, t) => (t.includes('FEATURE_POINT') && x === 0.5 && y === 0.5 ? [{ type: 'FEATURE_POINT', position: pos }] : []);
  const from = { x: 0, y: 0, z: 0 };
  it('punkt 3 m dalej → odrzucony (kot byłby malutki)', () => {
    expect(pickHit(at({ x: 0, y: -1, z: -2.8 }), 0.5, 0.5, { from })).toBeNull();
  });
  it('punkt 10 cm od aparatu → odrzucony (kot byłby ogromny)', () => {
    expect(pickHit(at({ x: 0, y: -0.05, z: -0.08 }), 0.5, 0.5, { from })).toBeNull();
  });
  it('punkt 60 cm → przyjęty', () => {
    expect(pickHit(at({ x: 0, y: -0.3, z: -0.5 }), 0.5, 0.5, { from })?.how).toBe('table');
  });
});

describe('pickHit – kot na podłodze', () => {
  const from = { x: 0, y: 1.3, z: 0 };
  const floor = { type: 'ESTIMATED_SURFACE', position: { x: 0, y: 0, z: -1.5 } };
  const point = { type: 'FEATURE_POINT', position: { x: 0, y: 0.7, z: -0.8 }, distance: 0.85 };
  const ht = (x, y, t) => [...(t.includes('FEATURE_POINT') ? [point] : []), ...(t.includes('ESTIMATED_SURFACE') ? [floor] : [])];
  it('podłoga dokładnie pod palcem wygrywa z punktem na meblu', () => {
    expect(pickHit(ht, 0.5, 0.7, { prefer: 'surface', from, minM: 0.5, maxM: 4 })).toEqual({ point: { x: 0, y: 0, z: -1.5 }, how: 'surface' });
  });
  it('podłoga za daleko (6 m) → odrzucona', () => {
    const far = (x, y, t) => (t.includes('ESTIMATED_SURFACE') ? [{ type: 'ESTIMATED_SURFACE', position: { x: 0, y: 0, z: -6 } }] : []);
    expect(pickHit(far, 0.5, 0.5, { prefer: 'surface', from, minM: 0.5, maxM: 4 })).toBeNull();
  });
});
