import { describe, it, expect } from 'vitest';
import { poseFromImage, anchorMove } from '../src/ar/anchor.js';

const q = (yaw) => ({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }); // rotation about +y

describe('poseFromImage', () => {
  it('pozycja, szerokość i obrót karty leżącej płasko', () => {
    const p = poseFromImage({ position: { x: 1, y: 0.02, z: -2 }, rotation: q(0.5), scaledWidth: 0.4 });
    expect(p.x).toBe(1); expect(p.y).toBe(0.02); expect(p.z).toBe(-2); expect(p.w).toBe(0.4);
    expect(p.yaw).toBeCloseTo(0.5);
  });
});

describe('anchorMove', () => {
  const a = { x: 0, y: 0, z: -1, yaw: 0, w: 0.4 };
  it('bez zmiany → punkt bez zmiany', () => {
    const m = anchorMove(a, a);
    expect(m({ x: 0.5, y: 0, z: -1.5 })).toEqual({ x: 0.5, y: 0, z: -1.5 });
  });
  it('przesunięcie karty przesuwa punkt tak samo', () => {
    const m = anchorMove(a, { ...a, x: 0.3, z: -0.8 });
    const p = m({ x: 0.5, y: 0, z: -1.5 });
    expect(p.x).toBeCloseTo(0.8); expect(p.z).toBeCloseTo(-1.3);
  });
  it('obrót karty o 90° obraca punkt wokół karty', () => {
    const m = anchorMove(a, { ...a, yaw: Math.PI / 2 });
    const p = m({ x: 0, y: 0, z: -2 }); // 1 przed kartą (−z) → po obrocie o +90° wokół y: −x
    expect(p.x).toBeCloseTo(-1); expect(p.z).toBeCloseTo(-1);
  });
  it('karta „urosła” (zmiana skali świata) → odległości od karty rosną tak samo', () => {
    const m = anchorMove(a, { ...a, w: 0.8 });
    const p = m({ x: 0.5, y: 0.1, z: -1 });
    expect(p.x).toBeCloseTo(1); expect(p.y).toBeCloseTo(0.2);
  });
});

import { toLocal, toWorld, averagePose } from '../src/ar/anchor.js';

describe('toLocal / toWorld (położenie względem kartki)', () => {
  const card = { x: 1, y: 0, z: -2, yaw: 0.7, w: 0.5 };
  it('w tę i z powrotem daje ten sam punkt', () => {
    const p = { x: 2.3, y: 0.1, z: -4.1 };
    const q = toWorld(card, toLocal(card, p));
    expect(q.x).toBeCloseTo(p.x); expect(q.y).toBeCloseTo(p.y); expect(q.z).toBeCloseTo(p.z);
  });
  it('karta obrócona i większa → punkt obraca się i oddala razem z nią', () => {
    const local = toLocal({ x: 0, y: 0, z: 0, yaw: 0, w: 1 }, { x: 0, y: 0, z: -2 });
    const q = toWorld({ x: 0, y: 0, z: 0, yaw: Math.PI / 2, w: 2 }, local);
    expect(q.x).toBeCloseTo(-4); expect(q.z).toBeCloseTo(0);
  });
});

describe('averagePose', () => {
  it('kąty po obu stronach ±π uśrednia do ±π, nie do 0', () => {
    const a = averagePose([{ x: 0, y: 0, z: 0, yaw: 3.1, w: 1 }, { x: 0, y: 0, z: 0, yaw: -3.1, w: 1 }]);
    expect(Math.abs(Math.abs(a.yaw) - Math.PI)).toBeLessThan(0.01);
  });
  it('szum się uśrednia: kryjówka 4 m dalej nie „pływa” jak przy pojedynczych odczytach', () => {
    const local = toLocal({ x: 0, y: 0, z: 0, yaw: 0, w: 1 }, { x: 0, y: 0, z: -16 }); // 16 card widths away
    const noisy = Array.from({ length: 12 }, (_, i) => ({ x: 0, y: 0, z: 0, yaw: (i % 2 ? 1 : -1) * 0.1, w: 1 }));
    const q = toWorld(averagePose(noisy), local);
    expect(Math.abs(q.x)).toBeLessThan(0.05); // a single ±0.1 rad reading would move it 1.6
  });
});
