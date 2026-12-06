import { fullWindowCanvasModule } from './fullWindowCanvas.js';
// Stage 2: 8th Wall SLAM. The engine owns the camera: it draws the picture,
// moves the three.js camera with the phone and finds points on the real table.
// Hand tracking gets small copies of the camera frames (CameraPixelArray).

// Search rings around the tap, in fractions of the screen.
const RINGS = [0, 0.02, 0.04, 0.07];

// Where a tap lands: a tracked point on the table under (or near) the finger;
// the engine's surfaces (mostly its *floor* estimate) only when allowed.
// `from` (camera position) + min/max keep only hits at a table-like distance:
// a wrong depth is what makes the cat come out huge or tiny.
// prefer 'surface': the engine's floor plane right under the finger comes first
// (exact spot, steady depth) – what stage 2 uses for a cat on the floor.
export function pickHit(hitTest, x, y, { allowSurface = false, prefer = 'points', from = null, minM = 0.2, maxM = 1.5 } = {}) {
  const ok = (h) => {
    if (!from) return true;
    const p = h.position, d = Math.hypot(p.x - from.x, p.y - from.y, p.z - from.z);
    return d >= minM && d <= maxM;
  };
  const surface = () => {
    const surf = (hitTest(x, y, ['DETECTED_SURFACE', 'ESTIMATED_SURFACE']) || []).filter(ok);
    if (!surf.length) return null;
    const p = surf[0].position;
    return { point: { x: p.x, y: p.y, z: p.z }, how: 'surface' };
  };
  if (prefer === 'surface') { const s = surface(); if (s) return s; }
  for (const r of RINGS) {
    const offs = r === 0 ? [[0, 0]] : [[r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, r], [r, -r], [-r, -r]];
    const hits = offs.flatMap(([dx, dy]) => hitTest(x + dx, y + dy, ['FEATURE_POINT']) || []).filter(ok);
    if (hits.length) {
      hits.sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0)); // front-most surface
      const p = hits[0].position;
      return { point: { x: p.x, y: p.y, z: p.z }, how: r === 0 ? 'table' : 'near' };
    }
  }
  return allowSurface ? surface() : null;
}

// Where a ray from the camera meets the floor (y = 0 in 8th Wall's 'responsive' scale),
// within [minM, maxM] of the camera; null when it points up or too far.
export function rayToFloor(origin, dir, { minM = 0.6, maxM = 4 } = {}) {
  if (dir.y >= -1e-6) return null;
  const t = -origin.y / dir.y;
  const p = { x: origin.x + dir.x * t, y: 0, z: origin.z + dir.z * t };
  const d = Math.hypot(p.x - origin.x, p.y - origin.y, p.z - origin.z);
  return d >= minM && d <= maxM ? p : null;
}

export function xr8Loaded(timeoutMs = 10000) {
  return new Promise((res) => {
    if (window.XR8) return res(true);
    const t = setTimeout(() => res(false), timeoutMs);
    addEventListener('xrloaded', () => { clearTimeout(t); res(true); }, { once: true });
  });
}

export function xr8Supported() {
  const XR8 = window.XR8;
  if (!XR8?.XrDevice || !XR8.XrConfig) return false;
  try { return XR8.XrDevice.isDeviceBrowserCompatible({ allowedDevices: XR8.XrConfig.device().MOBILE }); } catch { return false; }
}

// Call inside the user's tap (iOS permissions). Resolves once the camera runs.
// scale 'responsive': the world scale is fixed at start from `cameraHeightM` (phone held
// standing), so the cat keeps its size; 'absolute' kept re-estimating it on the iPhone.
// `onError`: failures after the engine has started (camera lost, app exception) – once.
// `imageTargets`: printed cards to track [{ name, src, width, height }] (the 3:4 image itself).
export function startXr8({ canvas, pixelsHz = 15, flipPixels = false, timeoutMs = 30000, cameraHeightM = 1.3, onError = () => {}, imageTargets = [] }) {
  const XR8 = window.XR8;
  const THREE = window.THREE;
  const handCanvas = document.createElement('canvas');
  const hctx = handCanvas.getContext('2d');
  const tmp = document.createElement('canvas');
  const tctx = tmp.getContext('2d');
  const callbacks = [], imageCbs = [];
  let last = performance.now(), lastCopy = 0;
  let tracking = 'LIMITED'; // 'NORMAL' once the engine has a good grip on the scene


  return new Promise((resolve, reject) => {
    let settled = false;
    let reported = false;
    const fail = (why) => {
      if (settled) { if (!reported) { reported = true; onError(new Error(why)); } return; }
      settled = true; stop(); reject(new Error(why));
    };
    const timer = setTimeout(() => fail('timeout'), timeoutMs);

    function copyPixels(cpa) {
      const { cols, rows, pixels } = cpa;
      if (handCanvas.width !== cols || handCanvas.height !== rows) { handCanvas.width = tmp.width = cols; handCanvas.height = tmp.height = rows; }
      const img = new ImageData(new Uint8ClampedArray(pixels.buffer, pixels.byteOffset, cols * rows * 4), cols, rows);
      if (!flipPixels) { hctx.putImageData(img, 0, 0); return; }
      tctx.putImageData(img, 0, 0);
      hctx.setTransform(1, 0, 0, -1, 0, rows);
      hctx.drawImage(tmp, 0, 0);
      hctx.setTransform(1, 0, 0, 1, 0, 0);
    }

    function stop() {
      clearTimeout(timer);
      try { XR8.stop(); XR8.clearCameraPipelineModules(); } catch { /* not running */ }
    }

    XR8.XrController.configure({
      scale: 'responsive',
      ...(imageTargets.length ? {
        imageTargetData: imageTargets.map(({ name, src, width, height }) => ({
          name, imagePath: src, type: 'PLANAR', metadata: {},
          properties: { left: 0, top: 0, width, height, originalWidth: width, originalHeight: height, isRotated: false },
        })),
      } : {}),
    });
    XR8.addCameraPipelineModules([
      XR8.GlTextureRenderer.pipelineModule(),
      XR8.Threejs.pipelineModule(),
      XR8.XrController.pipelineModule(),
      fullWindowCanvasModule(),
      XR8.CameraPixelArray.pipelineModule({ luminance: false, maxDimension: 320 }),
      {
        name: 'kot',
        onStart: () => {
          const { scene, camera, renderer } = XR8.Threejs.xrScene();
          camera.position.set(0, cameraHeightM, 0);
          XR8.XrController.updateCameraProjectionMatrix({ origin: camera.position, facing: camera.quaternion });
          if (settled) return;
          settled = true; clearTimeout(timer);
          resolve({
            scene, camera, renderer, handCanvas, stop,
            tracking: () => tracking,
            onImage: (cb) => imageCbs.push(cb), // cb('found'|'updated'|'lost', detail)
            onFrame: (cb) => callbacks.push(cb),
            hitTest: (x, y, types) => XR8.XrController.hitTest(x, y, types),
            recenter: () => XR8.XrController.recenter(),
          });
        },
        onUpdate: ({ processGpuResult }) => {
          const now = performance.now();
          const dt = Math.min((now - last) / 1000, 0.05);
          last = now;
          const cpa = processGpuResult?.camerapixelarray;
          if (cpa?.pixels && now - lastCopy >= 1000 / pixelsHz) { lastCopy = now; copyPixels(cpa); }
          for (const cb of callbacks) cb(dt, now);
        },
        onCameraStatusChange: ({ status }) => { if (status === 'failed') fail('camera failed'); },
        listeners: [
          { event: 'reality.trackingstatus', process: ({ detail }) => { tracking = detail?.status || tracking; } },
          ...['found', 'updated', 'lost'].map((kind) => ({
            event: `reality.image${kind}`,
            process: ({ detail }) => { for (const cb of imageCbs) cb(kind, detail); },
          })),
        ],
        onException: (e) => fail(String(e?.message || e)),
      },
    ]);
    if (!THREE) { fail('no THREE'); return; }
    try { XR8.run({ canvas }); } catch (e) { fail(String(e?.message || e)); }
  });
}
