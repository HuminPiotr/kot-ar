import { describe, it, expect } from 'vitest';
import { videoToScreen, isNearCat } from '../src/hands/handToWorld.js';

describe('videoToScreen (object-fit: cover)', () => {
  it('środek wideo to środek ekranu (pion)', () => {
    const p = videoToScreen({ x: 0.5, y: 0.5 }, { w: 1280, h: 720 }, { w: 390, h: 844 });
    expect(p.x).toBeCloseTo(195);
    expect(p.y).toBeCloseTo(422);
  });
  it('lewa krawędź wideo jest przycięta na pionowym ekranie', () => {
    const p = videoToScreen({ x: 0, y: 0.5 }, { w: 1280, h: 720 }, { w: 390, h: 844 });
    expect(p.x).toBeLessThan(0);
  });
  it('po obrocie do poziomu środek nadal pasuje', () => {
    const p = videoToScreen({ x: 0.5, y: 0.5 }, { w: 1280, h: 720 }, { w: 844, h: 390 });
    expect(p.x).toBeCloseTo(422);
    expect(p.y).toBeCloseTo(195);
  });
});

describe('isNearCat', () => {
  const cat = { x: 90, y: 90, w: 20, h: 20 };
  it('punkt na kocie', () => expect(isNearCat({ x: 100, y: 100 }, cat)).toBe(true));
  it('punkt daleko', () => expect(isNearCat({ x: 200, y: 200 }, cat)).toBe(false));
  it('punkt w marginesie 50%', () => expect(isNearCat({ x: 119, y: 100 }, cat)).toBe(true));
  it('punkt tuż za marginesem', () => expect(isNearCat({ x: 121, y: 100 }, cat)).toBe(false));
});
