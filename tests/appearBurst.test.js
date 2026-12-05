import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createAppearBurst } from '../src/fx/appearBurst.js';

describe('appearBurst', () => {
  it('błysk rośnie razem z kotem (skala)', () => {
    const scene = new THREE.Scene();
    const b = createAppearBurst(scene);
    const ring = scene.children.find((o) => o.isMesh);
    b.fire(new THREE.Vector3(0, 0, -1), 5);
    b.update(0.45);
    expect(ring.scale.x).toBeCloseTo(5 * (1 + 0.5 * 4), 1);
  });
});
