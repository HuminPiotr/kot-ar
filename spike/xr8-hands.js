// THROWAWAY spike (Task 10): can 8th Wall SLAM and MediaPipe hands share the
// camera on an iPhone, fast enough? Shows numbers in the corner.
import * as THREE from 'three';
import { MP, CAT } from '../src/config.js';
import { createHandTracker } from '../src/hands/handTracker.js';
import { createGestureClassifier } from '../src/hands/gestures.js';
import { loadCat } from '../src/cat/catModel.js';
import { createCatAnimator } from '../src/cat/catAnimator.js';

window.THREE = THREE; // the 8th Wall three.js module looks for a global THREE

const hud = document.querySelector('#hud');
const dots = document.querySelector('#dots');
const dctx = dots.getContext('2d');
const stats = { status: 'czekam', fps: 0, handRuns: 0, handHz: 0, hand: '-', gesture: '-', placed: false, flip: false, scale: '?', model: 'ładuję', tap: '-', dist: '-' };
let compact = true; // tap the box to show all numbers
const showHud = () => {
  if (compact) { hud.textContent = `${stats.fps.toFixed(0)} kl/s · dłonie ${stats.handHz.toFixed(0)}/s · ${stats.placed ? 'kot: ' + stats.tap : 'stuknij w stół'}${stats.model === 'ok' ? '' : ' · model: ' + stats.model}`; return; }
  hud.textContent = `kamera: ${stats.status}\nrender: ${stats.fps.toFixed(0)} kl/s\ndłonie: ${stats.handHz.toFixed(1)} /s\ndłoń: ${stats.hand}  gest: ${stats.gesture}\nkot: ${stats.placed ? 'stoi' : 'stuknij w stół'}  model: ${stats.model}\nstuknięcie: ${stats.tap}  odl.: ${stats.dist}\nśledzenie: ${stats.scale}`;
};

const xr8 = () => new Promise((res) => (window.XR8 ? res(window.XR8) : addEventListener('xrloaded', () => res(window.XR8), { once: true })));

let tracker = null;
let animator = null, lastAnim = performance.now();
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

// The tap must reach XR8.run directly (iOS permissions), so the button waits for the engine.
const go = document.querySelector('#go');
go.disabled = true; go.textContent = 'Ładuję silnik AR…';
xr8().then(() => { go.disabled = false; go.textContent = 'Start próby'; });

go.addEventListener('click', async (ev) => {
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
        const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(1, 3, 2); scene.add(sun);
        // the same loader as the main demo (one LOD, frustum culling off, origin between the paws)
        const cat = new THREE.Group(); cat.visible = false; scene.add(cat);
        loadCat(CAT).then((c) => {
          cat.add(c.root);
          animator = createCatAnimator(c.root, c.clips);
          animator.play('idle', { loop: true });
          stats.model = 'ok';
        }, (e) => { stats.model = 'błąd: ' + e.message; });
        XR8.XrController.updateCameraProjectionMatrix({ origin: camera.position, facing: camera.quaternion });

        const place = (p, how) => {
          cat.position.copy(p);
          cat.lookAt(camera.position.x, p.y, camera.position.z);
          cat.visible = true; stats.placed = true;
          stats.tap = how; stats.dist = camera.position.distanceTo(p).toFixed(2) + ' m';
        };
        // Points found on the table beat the estimated surface: 8th Wall's
        // ESTIMATED_SURFACE is the *floor*, so a table tap without points lands under it.
        const nearestPoint = (x, y) => {
          for (const r of [0, 0.02, 0.04, 0.07]) {           // widen the search around the tap
            const offs = r === 0 ? [[0, 0]] : [[r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, r], [r, -r], [-r, -r]];
            const hits = offs.flatMap(([dx, dy]) => XR8.XrController.hitTest(x + dx, y + dy, ['FEATURE_POINT']));
            if (hits.length) {
              hits.sort((a, b) => a.distance - b.distance);  // the front-most surface under the finger
              return { hit: hits[0], r };
            }
          }
          return null;
        };
        addEventListener('pointerdown', (e) => {
          if (e.target === hud) return;
          const x = e.clientX / innerWidth, y = e.clientY / innerHeight;
          const found = nearestPoint(x, y);
          if (found) {
            const p = found.hit.position;
            place(new THREE.Vector3(p.x, p.y, p.z), found.r === 0 ? 'punkt na stole' : 'punkt obok stuknięcia');
            return;
          }
          const surf = XR8.XrController.hitTest(x, y, ['DETECTED_SURFACE', 'ESTIMATED_SURFACE']);
          if (surf.length) {
            const p = surf[0].position;
            place(new THREE.Vector3(p.x, p.y, p.z), surf[0].type === 'DETECTED_SURFACE' ? 'wykryta powierzchnia' : 'podłoga (brak punktów)');
            return;
          }
          const ray = new THREE.Raycaster();
          ray.setFromCamera(new THREE.Vector2(x * 2 - 1, -y * 2 + 1), camera);
          place(camera.position.clone().addScaledVector(ray.ray.direction, 0.5), 'brak trafień → 0,5 m');
        });
      },
      onUpdate: () => {
        const now = performance.now();
        animator?.update(Math.min((now - lastAnim) / 1000, 0.05));
        lastAnim = now;
      },
      onTrackingStatus: ({ status, reason }) => { stats.scale = `${status}${reason ? ' / ' + reason : ''}`; },
    },
  ]);
  // Full-window canvas (what XRExtras.FullWindowCanvas does): without it the camera
  // picture is drawn into the canvas's default 300×150 pixels.
  const canvas = document.querySelector('#xr');
  const fit = () => { const r = Math.min(devicePixelRatio, 2); canvas.width = Math.round(innerWidth * r); canvas.height = Math.round(innerHeight * r); };
  fit(); addEventListener('resize', fit);
  XR8.run({ canvas });
  createHandTracker({ ...MP, maxFps: 12 }).then((t) => { tracker = t; }, (e) => { stats.hand = 'błąd: ' + e.message; });
  // double-tap the HUD to flip the landmark overlay if it is upside down
  hud.addEventListener('dblclick', () => { stats.flip = !stats.flip; });
  hud.addEventListener('click', () => { compact = !compact; showHud(); });
});
showHud();
