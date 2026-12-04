import { describe, it, expect } from 'vitest';
import { rayToFloor } from '../src/ar/xr8Source.js';

describe('rayToFloor', () => {
  const origin = { x: 0, y: 1.3, z: 0 };
  it('promień w dół trafia w podłogę y = 0', () => {
    const d = { x: 0, y: -Math.SQRT1_2, z: -Math.SQRT1_2 }; // 45° w dół
    const p = rayToFloor(origin, d, { minM: 0.6, maxM: 4 });
    expect(p.y).toBeCloseTo(0);
    expect(p.z).toBeCloseTo(-1.3);
  });
  it('promień w górę lub poziomo → brak', () => {
    expect(rayToFloor(origin, { x: 0, y: 0.1, z: -1 }, { minM: 0.6, maxM: 4 })).toBeNull();
    expect(rayToFloor(origin, { x: 0, y: 0, z: -1 }, { minM: 0.6, maxM: 4 })).toBeNull();
  });
  it('za daleko (prawie poziomo) → brak', () => {
    const d = { x: 0, y: -0.1, z: -0.995 };
    expect(rayToFloor(origin, d, { minM: 0.6, maxM: 4 })).toBeNull();
  });
});
