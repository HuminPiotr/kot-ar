// Little sparkle burst + glowing ring where the cat appears.
import * as THREE from 'three';

export function createAppearBurst(scene) {
  const N = 40;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3), vel = [];
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const sparks = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffd27a, size: 0.006, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.036, 48), new THREE.MeshBasicMaterial({ color: 0xffb35c, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  sparks.visible = ring.visible = false;
  scene.add(sparks, ring);
  let t = -1;

  return {
    fire(at) {
      t = 0;
      ring.position.copy(at).add(new THREE.Vector3(0, 0.002, 0));
      for (let i = 0; i < N; i++) {
        pos.set([at.x, at.y + 0.03, at.z], i * 3);
        const a = Math.random() * Math.PI * 2, up = 0.25 + Math.random() * 0.35, out = 0.1 + Math.random() * 0.15;
        vel[i] = new THREE.Vector3(Math.cos(a) * out, up, Math.sin(a) * out);
      }
      geo.attributes.position.needsUpdate = true;
      sparks.visible = ring.visible = true;
    },
    // Returns the cat's pop-in scale (0..1, with a small overshoot).
    update(dt) {
      if (t < 0) return 1;
      t += dt;
      const k = Math.min(t / 0.9, 1);
      ring.scale.setScalar(1 + k * 4);
      ring.material.opacity = 1 - k;
      sparks.material.opacity = 1 - k;
      for (let i = 0; i < N; i++) {
        vel[i].y -= 0.9 * dt;
        pos[i * 3] += vel[i].x * dt; pos[i * 3 + 1] += vel[i].y * dt; pos[i * 3 + 2] += vel[i].z * dt;
      }
      geo.attributes.position.needsUpdate = true;
      if (k >= 1) { sparks.visible = ring.visible = false; t = -1; }
      const p = Math.min(t < 0 ? 1 : t / 0.45, 1), c = 1.7; // easeOutBack
      return t < 0 ? 1 : 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2);
    },
  };
}
