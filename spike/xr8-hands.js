// THROWAWAY spike (Task 10): can 8th Wall SLAM and MediaPipe hands share the
// camera on an iPhone, fast enough? Shows numbers in the corner.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MP, CAT } from '../src/config.js';
import { createHandTracker } from '../src/hands/handTracker.js';
import { createGestureClassifier } from '../src/hands/gestures.js';

window.THREE = THREE; // the 8th Wall three.js module looks for a global THREE

const hud = document.querySelector('#hud');
const dots = document.querySelector('#dots');
const dctx = dots.getContext('2d');
const stats = { status: 'czekam', fps: 0, handRuns: 0, handHz: 0, hand: '-', gesture: '-', placed: false, flip: false, scale: '?' };
const showHud = () => {
  hud.textContent = `kamera: ${stats.status}\nrender: ${stats.fps.toFixed(0)} kl/s\ndłonie: ${stats.handHz.toFixed(1)} /s\ndłoń: ${stats.hand}  gest: ${stats.gesture}\nkot: ${stats.placed ? 'stoi' : 'stuknij w stół'}\nskala: ${stats.scale}`;
};

const xr8 = () => new Promise((res) => (window.XR8 ? res(window.XR8) : addEventListener('xrloaded', () => res(window.XR8), { once: true })));

let tracker = null;
const classifier = createGestureClassifier();
const pixCanvas = document.createElement('canvas');
const pctx = pixCanvas.getContext('2d', { willReadFrequently: false });
let lastHand = 0, frames = 0, fpsFrom = performance.now(), handFrom = performance.now(), handRuns = 0;

function drawLandmarks(lm, cols, rows) {
  dots.width = innerWidth; dots.height = innerHeight;
  dctx.clearRect(0, 0, dots.width, dots.height);
  if (!lm) return;
  const scale = Math.max(innerWidth / cols, innerHeight / rows);
  const ox = (innerWidth - cols * scale) / 2, oy = (innerHeight - rows * scale) / 2;
  dctx.fillStyle = '#ff9a3d';
  for (const p of lm) {
    const y = stats.flip ? 1 - p.y : p.y;
    dctx.beginPath(); dctx.arc(ox + p.x * cols * scale, oy + y * rows * scale, 4, 0, Math.PI * 2); dctx.fill();
  }
}

const handsModule = {
  name: 'kot-hands',
  onUpdate: ({ processGpuResult }) => {
    const now = performance.now();
    frames++;
    if (now - fpsFrom > 1000) { stats.fps = frames * 1000 / (now - fpsFrom); frames = 0; fpsFrom = now; }
    if (now - handFrom > 1000) { stats.handHz = handRuns * 1000 / (now - handFrom); handRuns = 0; handFrom = now; }
    const cpa = processGpuResult?.camerapixelarray;
    if (!tracker || !cpa?.pixels || now - lastHand < 80) { showHud(); return; }
    lastHand = now;
    const { cols, rows, pixels } = cpa;
    if (pixCanvas.width !== cols || pixCanvas.height !== rows) { pixCanvas.width = cols; pixCanvas.height = rows; }
    pctx.putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer, pixels.byteOffset, cols * rows * 4), cols, rows), 0, 0);
    const frame = tracker.detect(pixCanvas, now);
    handRuns++;
    stats.hand = frame ? 'TAK' : 'nie';
    for (const e of classifier.update(frame, now)) stats.gesture = e.type;
    drawLandmarks(frame?.landmarks, cols, rows);
    showHud();
  },
  onCameraStatusChange: ({ status }) => { stats.status = status; showHud(); },
};

document.querySelector('#go').addEventListener('click', async (ev) => {
  ev.currentTarget.remove();
  const XR8 = await xr8();
  XR8.XrController.configure({ scale: 'absolute' });
  XR8.addCameraPipelineModules([
    XR8.GlTextureRenderer.pipelineModule(),
    XR8.Threejs.pipelineModule(),
    XR8.XrController.pipelineModule(),
    XR8.CameraPixelArray.pipelineModule({ luminance: false, maxDimension: 320 }),
    handsModule,
    {
      name: 'kot-scene',
      onStart: () => {
        const { scene, camera } = XR8.Threejs.xrScene();
        scene.add(new THREE.HemisphereLight(0xffffff, 0x8e86b8, 2.2));
        const cat = new THREE.Group();
        new GLTFLoader().load(CAT.url, (g) => {
          const m = g.scene;
          m.traverse((o) => { if (o.isMesh && /LOD/.test(o.name) && o.name !== CAT.lod) o.visible = false; });
          const box = new THREE.Box3().setFromObject(m);
          m.scale.setScalar(CAT.heightM / (box.max.y - box.min.y));
          cat.add(m);
        });
        cat.visible = false;
        scene.add(cat);
        XR8.XrController.updateCameraProjectionMatrix({ origin: camera.position, facing: camera.quaternion });
        addEventListener('pointerdown', (e) => {
          const hits = XR8.XrController.hitTest(e.clientX / innerWidth, e.clientY / innerHeight, ['FEATURE_POINT', 'ESTIMATED_SURFACE']);
          if (!hits.length) return;
          cat.position.set(hits[0].position.x, hits[0].position.y, hits[0].position.z);
          cat.lookAt(camera.position.x, hits[0].position.y, camera.position.z);
          cat.visible = true; stats.placed = true;
        });
      },
      onTrackingStatus: ({ status, reason }) => { stats.scale = `${status}${reason ? ' / ' + reason : ''}`; },
    },
  ]);
  XR8.run({ canvas: document.querySelector('#xr') });
  createHandTracker({ ...MP, maxFps: 12 }).then((t) => { tracker = t; }, (e) => { stats.hand = 'błąd: ' + e.message; });
  // double-tap the HUD to flip the landmark overlay if it is upside down
  hud.addEventListener('dblclick', () => { stats.flip = !stats.flip; });
});
showHud();
