import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { stageFrom } from '../src/scene/stage.js';

globalThis.innerWidth = 390; globalThis.innerHeight = 844;
const mk = () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 390 / 844, 0.01, 50);
  camera.position.set(0, 1.3, 0); camera.lookAt(0, 0, -2); camera.updateMatrixWorld();
  scene.add(camera);
  return { st: stageFrom({ scene, camera, renderer: { shadowMap: {} }, onFrame() {} }), scene };
};
const box = (x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.6, 0.3)); m.position.set(x, y, z); m.updateMatrixWorld(); return m; };

describe('projectRect', () => {
  it('obiekt za telefonem → null (nie zasłania ekranu)', () => {
    const { st } = mk();
    expect(st.projectRect(box(0, 0.3, 1))).toBeNull();
  });
  it('obiekt z boku, częściowo za kamerą → prostokąt w granicach ekranu', () => {
    const { st } = mk();
    const r = st.projectRect(box(0.6, 0.3, 0.05));
    if (r) { expect(r.x).toBeGreaterThanOrEqual(0); expect(r.x + r.w).toBeLessThanOrEqual(390); expect(r.y + r.h).toBeLessThanOrEqual(844); }
  });
  it('obiekt przed telefonem → zwykły prostokąt', () => {
    const { st } = mk();
    const r = st.projectRect(box(0, 0.3, -2));
    expect(r.w).toBeGreaterThan(10); expect(r.x).toBeGreaterThan(100); expect(r.x + r.w).toBeLessThan(290);
  });
});
