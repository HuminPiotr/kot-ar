// The treasure in the scene: a chest (Quaternius "Chest", CC0, clip Chest_Open)
// that pops out, opens, and lets a golden key (Quaternius "Key", CC0) rise and spin.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createTreasureState } from './treasureState.js';

const CHEST_H = 0.6; // × cat height
const KEY_L = 0.4;   // × cat height (longest side)

function fitTo(obj, size, axis = 'y') {
  const s = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3());
  const along = axis === 'max' ? Math.max(s.x, s.y, s.z) : s[axis];
  obj.scale.multiplyScalar(size / along);
  const b = new THREE.Box3().setFromObject(obj);
  obj.position.y -= b.min.y; // stands on y = 0 of its parent
}

export async function createTreasure(scene, { h }) {
  const loader = new GLTFLoader();
  const [c, k] = await Promise.all([loader.loadAsync('/models/chest.glb'), loader.loadAsync('/models/key.glb')]);
  const state = createTreasureState();

  const root = new THREE.Group();
  root.visible = false;
  const chest = c.scene;
  chest.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  fitTo(chest, CHEST_H * h);
  const chestHolder = new THREE.Group(); // pop-in scale without touching the fitted scale
  chestHolder.add(chest);
  root.add(chestHolder);

  const key = k.scene;
  key.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  fitTo(key, KEY_L * h, 'max');
  const keyHolder = new THREE.Group();
  keyHolder.add(key);
  keyHolder.visible = false;
  root.add(keyHolder);
  scene.add(root);

  const mixer = new THREE.AnimationMixer(chest);
  const openClip = c.animations.find((a) => a.name === 'Chest_Open');
  const openAction = mixer.clipAction(openClip);
  openAction.setLoop(THREE.LoopOnce, 1);
  openAction.clampWhenFinished = true;

  let pop = -1, opened = -1, t = 0;

  function reset() {
    openAction.stop();
    mixer.setTime(0);
    keyHolder.visible = false;
    pop = opened = -1;
  }

  return {
    state,
    root,
    chest: chestHolder,
    key: keyHolder,
    // Remember where it hides; nothing is drawn.
    hide(point) { state.hide(point); root.visible = false; reset(); },
    // Pop the chest out at `point`, front towards `faceYaw`.
    revealAt(point, faceYaw = 0) {
      state.reveal();
      reset();
      root.position.set(point.x, point.y ?? 0, point.z);
      root.rotation.set(0, faceYaw, 0);
      root.visible = true;
      pop = 0;
    },
    open() {
      openAction.reset().play();
      opened = 0;
    },
    // The key is taken: it disappears from the scene.
    take() { keyHolder.visible = false; return { id: 'key', label: 'Złoty klucz', img: '/models/key-icon.png' }; },
    update(dt) {
      t += dt;
      mixer.update(dt);
      if (pop >= 0) { // overshooting pop-in
        pop += dt;
        const x = Math.min(pop / 0.45, 1);
        const u = x - 1; // easeOutBack: 0 → overshoot → 1
        chestHolder.scale.setScalar(Math.max(0.001, 1 + 2.7 * u * u * u + 1.7 * u * u));
        if (x >= 1) pop = -1;
      }
      if (opened >= 0 && state.phase === 'open') {
        opened += dt;
        if (opened > 0.55) { // the lid is up: the key rises out and hovers, turning
          keyHolder.visible = true;
          const rise = Math.min((opened - 0.55) / 0.6, 1);
          keyHolder.position.set(0, (0.25 + 0.75 * rise) * CHEST_H * h + Math.sin(t * 2.2) * 0.04 * h, 0);
          keyHolder.rotation.set(0, t * 1.6, 0.35);
        }
      }
    },
  };
}
