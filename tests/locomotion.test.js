import { describe, it, expect } from 'vitest';
import { stepToward, landingHeight, screenToFeed } from '../src/cat/locomotion.js';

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
