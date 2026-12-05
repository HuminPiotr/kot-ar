// three.js renderer over the camera video: transparent, with a shadow catcher.
import * as THREE from 'three';
import { coverFovY } from './fov.js';

// Lights, shadow and screen<->world helpers for any scene + camera
// (stage 1's own renderer, or the 8th Wall scene in stage 2).
export function stageFrom({ scene, camera, renderer, onFrame, resize = () => {}, stop = () => {}, shadowSize = 0.3 }) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8e86b8, 2.1));
  const sun = new THREE.DirectionalLight(0xffffff, 2.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -shadowSize, right: shadowSize, top: shadowSize, bottom: -shadowSize, near: 0.01, far: shadowSize * 10 });
  scene.add(sun, sun.target);

  // Light and shadow follow a point on the "floor".
  function setGround(point) {
    const k = shadowSize / 0.3;
    sun.position.set(point.x + 0.25 * k, point.y + 0.8 * k, point.z + 0.35 * k);
    sun.target.position.copy(point);
  }

  const v = new THREE.Vector3();
  function projectRect(obj) {
    const box = new THREE.Box3().setFromObject(obj);
    if (box.isEmpty()) return { x: 0, y: 0, w: 0, h: 0 };
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, seen = 0;
    for (const cx of [box.min.x, box.max.x]) for (const cy of [box.min.y, box.max.y]) for (const cz of [box.min.z, box.max.z]) {
      v.set(cx, cy, cz).project(camera);
      if (v.z > 1) continue; // behind the camera: its projection is mirrored nonsense
      seen++;
      const sx = (v.x + 1) / 2 * innerWidth, sy = (1 - v.y) / 2 * innerHeight;
      x0 = Math.min(x0, sx); y0 = Math.min(y0, sy); x1 = Math.max(x1, sx); y1 = Math.max(y1, sy);
    }
    if (!seen) return null; // wholly behind the phone: not on screen
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(innerWidth, x1); y1 = Math.min(innerHeight, y1);
    if (x1 <= x0 || y1 <= y0) return null; // off screen
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  // Point under a screen pixel, at the given depth in front of the camera.
  function screenToPlanePoint(px, distanceM) {
    const ndc = new THREE.Vector3((px.x / innerWidth) * 2 - 1, -(px.y / innerHeight) * 2 + 1, 0.5);
    ndc.unproject(camera);
    const pos = camera.getWorldPosition(new THREE.Vector3());
    const dir = ndc.sub(pos).normalize();
    const fwd = camera.getWorldDirection(new THREE.Vector3());
    const t = distanceM / Math.max(dir.dot(fwd), 1e-3);
    return pos.addScaledVector(dir, t);
  }

  return { resize, stop, scene, camera, renderer, onFrame, projectRect, screenToPlanePoint, setGround };
}

// Stage 1: own transparent renderer over the <video>.
// `fovDeg`: camera angle across the longer side of the picture; `videoSize()` gives
// the camera picture size (0×0 before it starts) so the 3D view matches the crop.
export function createStage(canvas, { fovDeg, videoSize = () => ({ w: 0, h: 0 }) }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fovDeg, 1, 0.01, 20);
  scene.add(camera);

  const callbacks = [];
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    for (const cb of callbacks) cb(dt, now);
    renderer.render(scene, camera);
  });

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const v = videoSize();
    camera.fov = coverFovY({ videoW: v.w, videoH: v.h, screenW: w, screenH: h, longSideFovDeg: fovDeg });
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  const stop = () => { renderer.setAnimationLoop(null); removeEventListener('resize', resize); };
  return stageFrom({ scene, camera, renderer, onFrame: (cb) => callbacks.push(cb), resize, stop });
}
