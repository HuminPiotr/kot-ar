// Kot AR — wires camera, scene, cat, brain and sound together.
import * as THREE from 'three';
import { CAT, CAMERA_FOV_DEG, MP, XR_FLIP_PIXELS, SLAM, CARDS } from './config.js';
import { poseFromImage, toLocal, toWorld, averagePose } from './ar/anchor.js';
import { createStage, stageFrom } from './scene/stage.js';
import { startOrientation } from './scene/orientation.js';
import { startRearCamera } from './camera/cameraSource.js';
import { loadCat } from './cat/catModel.js';
import { createCatAnimator } from './cat/catAnimator.js';
import { createCatBrain } from './cat/catBrain.js';
import { applyLook, applyDangle } from './cat/procedural.js';
import { videoToScreen, isNearCat } from './hands/handToWorld.js';
import { createSounds } from './audio/sounds.js';
import { showStartScreen } from './ui/startScreen.js';
import { createHandTracker } from './hands/handTracker.js';
import { createGestureClassifier } from './hands/gestures.js';
import { createGestureIndicator } from './ui/gestureIndicator.js';
import { createTouchFallback } from './ui/touchFallback.js';
import { createOnboarding, renderOnboarding } from './ui/onboarding.js';
import { createPerfGuard } from './perf/perfGuard.js';
import { createAppearBurst } from './fx/appearBurst.js';
import { withTimeout } from './util/timeout.js';
import { xr8Loaded, xr8Supported, startXr8, rayToFloor } from './ar/xr8Source.js';
import { createTreasure } from './treasure/treasure.js';
import { createInventory } from './ui/inventory.js';
import { stepToward, landingHeight, screenToFeed, guideLegTarget, shouldFollow, legToward, chestSpot } from './cat/locomotion.js';

window.THREE = THREE; // 8th Wall's three.js module looks for a global THREE

const kot = (window.__kot = { ready: false, slam: 'off', mode: null, state: 'hidden', frames: 0, catScreenRect: null, handTracker: 'off', lastGesture: null });

const video = document.querySelector('#cam');
const ui = document.querySelector('#ui');
let stage = createStage(document.querySelector('#scene'), {
  fovDeg: CAMERA_FOV_DEG,
  videoSize: () => ({ w: video.videoWidth, h: video.videoHeight }),
});
video.addEventListener('loadedmetadata', stage.resize);
video.addEventListener('resize', stage.resize); // phone rotated: camera picture flips
const sounds = createSounds('/sounds'); // synthesized: the user preferred them to the CC0 recordings

// Invisible floor that only receives the cat's shadow.
const shadowFloor = new THREE.Mesh(new THREE.CircleGeometry(0.12, 48), new THREE.ShadowMaterial({ opacity: 0.28 }));
shadowFloor.rotation.x = -Math.PI / 2;
shadowFloor.receiveShadow = true;

let cat = null, animator = null, brain = null;
let catScale = 1; // stage 2: a bigger cat on the floor
let tracker = null;
const classifier = createGestureClassifier();
const indicator = createGestureIndicator(ui);

let perf = null;            // starts watching once hand tracking runs
let perfFrom = Infinity;     // grace period after the model starts
const onboarding = createOnboarding();
let onboardingView = null;
let onboardingPending = false;
let burst = createAppearBurst(stage.scene);
let shake = -1;              // seconds since landing, for the shake-off

function onboardingEvent(type) {
  if (onboarding.onEvent(type)) onboardingView?.refresh();
}

// Let go of a carried cat (hand tracking stopped, tab hidden, camera lost).
function dropCat() {
  look.target = 'camera';
  if (brain?.state === 'carried') applyActions(brain.handle({ type: 'release' }, performance.now()));
}

// Slow phone: stop hand tracking and keep the demo smooth on touch.
function degradeToTouch() {
  if (kot.mode === 'touch') return;
  tracker = null; perf = null;
  dropCat();
  kot.handTracker = 'off';
  kot.mode = 'touch';
  onboarding.skip(); onboardingView?.refresh();
  toast('Tryb dotykowy: przeciągnij kota palcem');
}

function toast(text, ms = 3500) {
  const t = document.createElement('div');
  t.textContent = text;
  t.setAttribute('style', 'position:fixed;left:50%;top:calc(18px + env(safe-area-inset-top));transform:translateX(-50%);background:#1d1640d9;color:#fff;border-radius:999px;padding:8px 14px;font:600 14px system-ui,-apple-system,sans-serif;transition:opacity .4s');
  ui.append(t);
  setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 500); }, ms);
}

function startHands() {
  kot.handTracker = 'loading';
  const pill = document.createElement('div');
  pill.className = 'hands-loading';
  pill.textContent = 'Ładuję rozpoznawanie dłoni…';
  ui.append(pill);
  const done = () => pill.remove();
  createHandTracker(MP).finally(done).then((t) => {
    if (kot.mode === 'touch') return; // already degraded while loading
    tracker = t; kot.handTracker = 'ready';
    perf = createPerfGuard(); perfFrom = performance.now() + 2000;
    // stage 2 loads hands while you aim at the floor; the tips wait for the cat
    if (brain?.state === 'hidden') onboardingPending = true;
    else onboardingView = renderOnboarding(ui, onboarding);
  },
    (e) => { console.warn('hand tracking unavailable', e); degradeToTouch(); kot.handTracker = 'error'; });
}

// --- carrying --------------------------------------------------------------
const ground = new THREE.Vector3();
const carry = { on: false, falling: false, weight: 0, target: new THREE.Vector3(), vel: new THREE.Vector3(), yv: 0, tilt: new THREE.Vector2() };
let handScreen = null; // last hand position on screen (px)

// Where hand tracking gets its frames: the <video> (stage 1) or 8th Wall's copies (stage 2).
let handSource = video;
function toScreen(pt) {
  const vw = handSource.videoWidth || handSource.width || innerWidth, vh = handSource.videoHeight || handSource.height || innerHeight;
  return videoToScreen(pt, { w: vw, h: vh }, { w: innerWidth, h: innerHeight });
}
function catDepth() {
  const fwd = stage.camera.getWorldDirection(new THREE.Vector3());
  return Math.max(0.15, cat.root.position.clone().sub(stage.camera.getWorldPosition(new THREE.Vector3())).dot(fwd));
}
// The cat hangs under the fingers: its feet sit ~85% of its height below them.
function setCarryTarget(screenPx) {
  const finger = stage.screenToPlanePoint(screenPx, catDepth());
  carry.target.copy(finger).add(new THREE.Vector3(0, -CAT.heightM * catScale * 0.85, 0));
  carry.target.y = Math.max(carry.target.y, ground.y + 0.02);
}

function handleEvent(e, now) {
  kot.lastGesture = e.type;
  indicator.show(e.type);
  onboardingEvent(e.type);
  if (e.point) handScreen = toScreen(e.point);
  if (e.type === 'pinch_start' && treasure && handScreen) {
    if (treasure.state.phase === 'open' && treasure.key.visible && inRect(handScreen, kot.keyRect, 0.6)) { takeKey(handScreen); return; }
    if (treasure.state.phase === 'shown' && inRect(handScreen, kot.chestRect)) { treasure.state.tapChest(); openChest(); return; }
  }
  if (e.type === 'pinch_start') {
    if (kot.catScreenRect && isNearCat(handScreen, kot.catScreenRect) && brain.state !== 'hidden') {
      setCarryTarget(handScreen);
      applyActions(brain.handle({ type: 'grab' }, now));
    }
    return;
  }
  if (e.type === 'pinch_move') { if (carry.on) setCarryTarget(handScreen); return; }
  if (e.type === 'thumb_up' && !canGuide()) return;
  applyActions(brain.handle(e, now));
}

// In full AR 👍 / "Chodź" only make sense with a hidden treasure to lead to.
function canGuide() {
  const phase = treasure?.state.phase ?? 'none';
  if (kot.mode !== 'slam' || phase === 'hidden' || brain?.state === 'guiding') return true;
  toast(phase === 'shown' || phase === 'open' ? 'Skarb już znaleziony – weź klucz ze skrzyni'
    : phase === 'taken' ? 'Skarb zebrany – żeby zagrać jeszcze raz: menu łapki → „Ukryj skarb”'
      : 'Najpierw ukryj skarb (menu łapki → „Ukryj skarb”)');
  sounds.play('meow');
  return false;
}

function onGestures(events, now) {
  for (const e of events) handleEvent(e, now);
}

function stepCarry(dt, now) {
  const p = cat.root.position, prev = p.clone();
  if (carry.on) {
    const k = 40, d = 12; // spring towards the fingers, slightly lagging
    const acc = carry.target.clone().sub(p).multiplyScalar(k).addScaledVector(carry.vel, -d);
    carry.vel.addScaledVector(acc, dt);
    p.addScaledVector(carry.vel, dt);
  } else if (carry.falling) {
    carry.vel.multiplyScalar(0.96);
    carry.yv -= 9.8 * dt;
    p.x += carry.vel.x * dt; p.z += carry.vel.z * dt; p.y += carry.yv * dt;
    if (p.y <= ground.y) {
      p.y = ground.y; carry.falling = false; carry.vel.set(0, 0, 0);
      shadowFloor.position.set(p.x, ground.y + 0.001, p.z);
      stage.setGround(p);
      applyActions(brain.handle({ type: 'landed' }, now));
      shake = 0;
      animator.play('jump', { then: 'idle', startAt: 0.55 }); // landing part of the jump
    }
  }
  const vel = p.clone().sub(prev).divideScalar(Math.max(dt, 1e-3));
  // pendulum-like tilt against the movement, only while held
  const tx = carry.on ? THREE.MathUtils.clamp(vel.z * 3, -0.5, 0.5) : 0;
  const tz = carry.on ? THREE.MathUtils.clamp(-vel.x * 3, -0.5, 0.5) : 0;
  carry.tilt.x += (tx - carry.tilt.x) * Math.min(1, dt * 6);
  carry.tilt.y += (tz - carry.tilt.y) * Math.min(1, dt * 6);
  cat.root.rotation.x = carry.tilt.x; cat.root.rotation.z = carry.tilt.y;
  if (carry.on || carry.falling) shadowFloor.position.set(p.x, ground.y + 0.001, p.z);
  carry.weight += ((carry.on ? 1 : 0) - carry.weight) * Math.min(1, dt * (carry.on ? 8 : 5));
  return vel;
}
const look = { target: 'camera', weight: 0, point: new THREE.Vector3() };

function applyActions(actions) {
  for (const a of actions) {
    if (a.type === 'carry') {
      carry.on = a.on;
      walk = null;
      if (a.on) { carry.falling = false; carry.vel.set(0, 0, 0); } else { carry.falling = true; carry.yv = 0; ground.y = landingY(); }
    } else if (a.type === 'walk') {
      if (a.mode === 'guide') guideLeg++; // 1st, 2nd, 3rd leg (reset when guiding ends)
      walk = { mode: a.mode, pace: a.pace, target: null }; faceCam = false;
    }
    else if (a.type === 'stop') walk = null;
    else if (a.type === 'face') faceCam = true;
    else if (a.type === 'reveal') onArrivedAtTreasure();
    else if (a.type === 'play') animator.play(a.clip, { loop: a.loop, then: a.then });
    else if (a.type === 'sound') sounds.play(a.name);
    else if (a.type === 'look') look.target = a.target;
  }
  if (brain.state !== 'guiding') guideLeg = 0;
  kot.state = brain.state;
}

// --- walking ("come with me", following you) -----------------------------
let walk = null;      // { mode: 'guide'|'follow', pace, target }
let faceCam = false;  // turn round to face the camera
let arrivedAt = -1, farSince = -1, guideLeg = 0;
const catH = () => CAT.heightM * catScale;
const flat = (v) => new THREE.Vector3(v.x, 0, v.z);
const turnToward = (yaw, dt, rate = 6) => {
  const r = cat.root.rotation;
  const diff = Math.atan2(Math.sin(yaw - r.y), Math.cos(yaw - r.y));
  r.y += diff * Math.min(1, dt * rate);
  return Math.abs(diff);
};

function stepWalk(dt, now) {
  if (!brain || brain.state === 'hidden' || carry.on || carry.falling) return;
  const h = catH(), p = cat.root.position;
  const cam = stage.camera.getWorldPosition(new THREE.Vector3());
  if (walk) {
    if (walk.mode === 'guide' && !walk.target && treasure?.state.phase === 'hidden') {
      const t = legToward({ cat: { x: p.x, z: p.z }, target: treasure.state.spot, h });
      walk.target = new THREE.Vector3(t.x, 0, t.z);
      walk.final = t.final;
    }
    if (walk.mode === 'guide' && !walk.target) {
      const fwd = stage.camera.getWorldDirection(new THREE.Vector3());
      const t = guideLegTarget({ cat: { x: p.x, z: p.z }, cam: { x: cam.x, z: cam.z }, camFwd: { x: fwd.x, z: fwd.z }, h, leg: guideLeg, sideways: kot.mode !== 'slam' });
      walk.target = new THREE.Vector3(t.x, 0, t.z);
    }
    if (walk.mode === 'follow') { // a spot ~2 heights in front of you, on the floor
      const fwd = flat(stage.camera.getWorldDirection(new THREE.Vector3())).normalize();
      walk.target = flat(cam).addScaledVector(fwd, 2 * h);
    }
    const r = stepToward({ x: p.x, z: p.z }, walk.target, (walk.pace === 'run' ? 3 : 1.2) * h * (kot.speed || 1), dt);
    p.x = r.x; p.z = r.z; p.y = ground.y;
    turnToward(r.yaw, dt);
    ground.set(p.x, ground.y, p.z);
    shadowFloor.position.set(p.x, ground.y + 0.001, p.z);
    stage.setGround(ground);
    if (r.arrived) { const final = !!walk.final; walk = null; arrivedAt = now; applyActions(brain.handle({ type: 'arrived', final }, now)); }
  }
  if (faceCam) {
    const to = flat(cam).sub(flat(p));
    if (turnToward(Math.atan2(to.x, to.z), dt, 5) < 0.05) faceCam = false;
  }
  // You came close (guiding) / walked away (following). Stage 1 can't see you move:
  // the next leg starts by itself.
  const d = flat(cam).distanceTo(flat(p));
  if (brain.state === 'guiding' && !walk) {
    const near = kot.mode === 'slam' ? d < 3 * h : arrivedAt >= 0 && now - arrivedAt > 2500;
    if (near) applyActions(brain.handle({ type: 'near' }, now));
  }
  if (shouldFollow({ slam: kot.mode === 'slam', walking: !!walk, state: brain.state, d, h, groundY: ground.y, enabled: SLAM.follow })) {
    if (farSince < 0) farSince = now;
    if (now - farSince >= 1000) { farSince = -1; applyActions(brain.handle({ type: 'far', run: d > 8 * h }, now)); }
  } else farSince = -1;
}

// After a drop in stage 2: land on furniture (bed, table, sofa) if 8th Wall has
// points on it under the cat, otherwise on the floor.
let xrRef = null;
function landingY() {
  if (!xrRef || kot.mode !== 'slam') return ground.y;
  const p = cat.root.position;
  const s = p.clone().project(stage.camera);
  const sx = (s.x + 1) / 2, sy = (1 - s.y) / 2;
  const size = { screenW: innerWidth, screenH: innerHeight, videoW: handSource.width, videoH: handSource.height };
  const hits = [];
  for (const dx of [-0.06, -0.03, 0, 0.03, 0.06]) for (const dy of [-0.02, 0.02, 0.06, 0.1, 0.14]) {
    const f = screenToFeed(sx + dx, sy + dy, size);
    hits.push(...(xrRef.hitTest(f.x, f.y, ['FEATURE_POINT']) || []));
  }
  const y = landingHeight(hits, { x: p.x, z: p.z }, catH(), { maxY: p.y }); // can't land above the drop
  kot.landedOn = y > 0 ? 'furniture' : 'floor';
  kot.landingY = y;
  return y;
}

// Stand the cat on the ground in front of the camera, facing it.
// Always at the same spot on screen (62% down), so the cat stays in view
// whatever the field of view; with sensors this lands on the real floor/table.
function placeCat() {
  const px = { x: innerWidth / 2, y: innerHeight * 0.62 };
  placeCatAt(stage.screenToPlanePoint(px, CAT.distanceM));
}
function placeCatAt(point) {
  ground.copy(point);
  cat.root.position.copy(ground);
  const toCam = stage.camera.getWorldPosition(new THREE.Vector3()).sub(ground);
  cat.root.rotation.set(0, Math.atan2(toCam.x, toCam.z), 0);
  shadowFloor.position.copy(ground).add(new THREE.Vector3(0, 0.001, 0));
  stage.setGround(ground);
  stage.scene.add(cat.root, shadowFloor);
}

if (import.meta.env.DEV || new URLSearchParams(location.search).has('test')) {
  kot.simulateFps = (fps, ms) => {
    perf = createPerfGuard(); perfFrom = 0;
    const end = performance.now();
    for (let t = end - ms; t <= end; t += 1000 / fps) perf.frame(t);
  };
  kot.hideAt = async (pt) => { (await ensureTreasure()).hide(pt); };
  kot.inject = (e) => {
    const now = performance.now();
    if (e.type === 'grab') {
      handScreen = { x: kot.catScreenRect.x + kot.catScreenRect.w / 2, y: kot.catScreenRect.y };
      setCarryTarget(handScreen);
      applyActions(brain.handle({ type: 'grab' }, now));
    } else handleEvent(e, now);
  };
}

// Camera gone for good (busy or revoked after an app switch): carry on without it.
function cameraLost() {
  tracker = null; perf = null;
  dropCat();
  kot.handTracker = 'off';
  kot.mode = 'nocamera';
  document.body.classList.add('nocamera');
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { dropCat(); perf?.reset(); }
  else sounds.resume();
});
addEventListener('pointerdown', () => sounds.resume(), { passive: true });

// Stage 1: own camera <video>, cat at a fixed spot on screen.
function startStage1() {
  const orient = startOrientation(stage.camera);
  const camera = startRearCamera(video, { onLost: cameraLost }).then(() => 'camera', () => 'nocamera');
  // Only the camera decides the mode; a sensor prompt that never answers mustn't block the cat.
  return camera.then(async (mode) => [mode, await withTimeout(orient, 1500, false)]);
}

const start = showStartScreen(ui, () => {
  // Everything that needs the tap itself (iOS) starts here.
  sounds.unlock(); // not awaited: a silent cat still appears
  showStarting();
  if (PROSTY) { kot.slam = 'skipped'; return startStage1(); } // plan B
  if (!xr8Supported()) { kot.slam = 'unsupported'; return startStage1(); }
  // Stage 2: 8th Wall finds the real table; if it can't start, fall back to stage 1.
  kot.slam = 'starting';
  const xrCanvas = Object.assign(document.createElement('canvas'), { id: 'xr' });
  document.body.prepend(xrCanvas);
  const imageTargets = [CARDS.home, CARDS.treasure].map((name) => ({ name, src: `/targets/${name}.png`, width: CARDS.w, height: CARDS.h }));
  return startXr8({ canvas: xrCanvas, flipPixels: XR_FLIP_PIXELS, onError: xrFailed, imageTargets }).then((xr) => ['slam', xr], (e) => {
    console.warn('8th Wall unavailable, stage 1', e);
    kot.slam = 'failed';
    kot.slamError = String(e?.message || e);
    const note = document.createElement('div'); // say it, so a silent fallback can't fool us again
    note.className = 'slam-failed';
    note.textContent = `Pełny AR nie ruszył – wersja uproszczona (${kot.slamError})`;
    ui.append(note);
    setTimeout(() => note.remove(), 8000);
    xrCanvas.remove();
    return startStage1();
  });
});

// Plan B doesn't wait for the AR engine (it still downloads: the static <script>
// tag is what worked on the iPhone; injecting it was reverted).
const PROSTY = new URLSearchParams(location.search).has('prosty');
Promise.all([loadCat(CAT), PROSTY ? false : xr8Loaded()]).then(([c]) => {
  cat = c;
  animator = createCatAnimator(cat.root, cat.clips);
  brain = createCatBrain(performance.now());
  kot.ready = true;
  start.enable();
});

function catAppears() {
  applyActions(brain.handle({ type: 'appear' }, performance.now()));
  burst.fire(ground, catScale);
  setTimeout(() => ensureTreasure().catch(() => {}), 0); // preload the chest + key models
  if (onboardingPending) { onboardingPending = false; onboardingView = renderOnboarding(ui, onboarding); }
}

// Stage 2: switch to the 8th Wall scene and wait for a tap on the table.
function enterSlam(xr) {
  kot.mode = 'slam'; kot.slam = 'running';
  stage.stop();
  document.body.classList.add('slam');
  stage = stageFrom({ ...xr, shadowSize: SLAM.catHeightM * 2.5 });
  catScale = SLAM.catHeightM / CAT.heightM;
  shadowFloor.scale.setScalar(catScale);
  burst = createAppearBurst(stage.scene);
  handSource = xr.handCanvas;
  xrRef = xr;
  stage.onFrame(frameLoop);

  hideStarting();
  xr.onImage(onCard);
  findHome(true);
}

// --- printed cards -----------------------------------------------------------
// 'kolko': the cat appears on it, and every later sighting pulls everything placed
// against it back into place (8th Wall drifts when you walk away and come back).
let anchor = null;      // last pose of the home card
let homeWait = null;    // waiting for the home card: { first, hint, timer }
let hidingByCard = false;
let pendingRevealAt = null;

function findHome(first) {
  const hint = document.createElement('div');
  hint.className = 'slam-hint';
  hint.textContent = 'Skieruj telefon na kartkę z kółkiem';
  ui.append(hint);
  homeWait = { first, hint, timer: setTimeout(() => { // no card: the aiming ring as well
    hint.remove();
    aimAndPlace(first, 'Nie widzę kartki z kółkiem – pokaż ją albo wyceluj kółkiem w podłogę i stuknij');
  }, CARDS.waitMs) };
}
function stopHomeWait() {
  if (!homeWait) return null;
  clearTimeout(homeWait.timer); homeWait.hint.remove();
  const w = homeWait; homeWait = null;
  return w;
}

function onCard(kind, d) {
  if (kind === 'lost' || !d?.position) return;
  if (d.name === CARDS.home) onHomeCard(poseFromImage(d));
  else if (d.name === CARDS.treasure) onTreasureCard(kind, poseFromImage(d));
}

// Card readings are noisy (yaw jumps by 0.1–1 rad): use the mean of the last second, and
// keep the cat, the hiding spot and the chest as positions relative to the card, so the
// noise can't add up (applying each change in turn moved a far spot by tens of cm).
const homeHist = [];
const local = { cat: null, spot: null, chest: null };
function homeRef(now = performance.now()) {
  while (homeHist.length && now - homeHist[0].t > 1000) homeHist.shift();
  return homeHist.length >= 3 ? averagePose(homeHist.map((h) => h.pose)) : null;
}

function onHomeCard(pose) {
  const now = performance.now();
  kot.cards = { ...kot.cards, [CARDS.home]: now };
  kot.homePose = pose;
  homeHist.push({ pose, t: now });
  if (brain?.state === 'hidden' && (homeWait || aiming)) { // place the cat on the card
    const w = stopHomeWait();
    aiming?.cancel();
    catScale = (CARDS.catPerCardW * pose.w) / CAT.heightM;
    shadowFloor.scale.setScalar(catScale);
    placeCatAt(new THREE.Vector3(pose.x, pose.y, pose.z));
    catAppears();
    kot.placedBy = CARDS.home;
    anchor = pose;
    local.cat = { u: 0, v: 0, h: 0 };
    if (w ? w.first : firstPlacement) { firstPlacement = false; setupTouch(); startHands(); }
    return;
  }
  const ref = homeRef(now);
  if (!ref) return;
  anchor = ref;
  kot.homeAvg = ref;
  if (!local.cat) local.cat = toLocal(ref, cat.root.position); // the cat was placed by the ring
}

// Every frame with a fresh card reading: pull the cat, the spot and the chest back to where
// they are relative to the card. A cat that moves (walks, is carried) gets its new place
// relative to the card instead.
function followCard(now) {
  // the average worked out at the latest sighting: a slow camera (few readings a second)
  // still pulls the cat back
  const ref = anchor && now - (kot.cards?.[CARDS.home] ?? -1e9) < 1000 ? kot.homeAvg : null;
  const moving = !!walk || carry.on || carry.falling || brain?.state === 'guiding' || brain?.state === 'carried' || brain?.state === 'falling';
  if (!anchor || !cat || brain?.state === 'hidden') return;
  if (moving || !local.cat) { local.cat = toLocal(anchor, cat.root.position); return; }
  if (!ref) return;
  const p = toWorld(ref, local.cat), k = 0.2;
  const dx = (p.x - cat.root.position.x) * k, dy = (p.y - cat.root.position.y) * k, dz = (p.z - cat.root.position.z) * k;
  cat.root.position.x += dx; cat.root.position.y += dy; cat.root.position.z += dz;
  ground.set(ground.x + dx, ground.y + dy, ground.z + dz);
  shadowFloor.position.set(shadowFloor.position.x + dx, shadowFloor.position.y + dy, shadowFloor.position.z + dz);
  stage.setGround(ground);
  if (treasure) {
    if (local.spot && treasure.state.phase === 'hidden') { const q = toWorld(ref, local.spot); treasure.state.spot = { x: q.x, z: q.z }; }
    if (local.chest && treasure.root.visible) treasure.root.position.lerp(new THREE.Vector3().copy(toWorld(ref, local.chest)), k);
  }
}

// 'krzyzyk': remembered as the hiding spot while hiding; once hidden, its sightings are the
// truth for the spot, and the chest comes out on it.
const crossHist = [];
async function onTreasureCard(kind, pose) {
  const now = performance.now();
  kot.cards = { ...kot.cards, [CARDS.treasure]: now };
  crossHist.push({ pose, t: now });
  while (crossHist.length && now - crossHist[0].t > 1000) crossHist.shift();
  if (!brain || brain.state === 'hidden') return;
  let t;
  try { t = await ensureTreasure(); } catch { return; }
  const avg = averagePose(crossHist.map((h) => h.pose));
  const at = new THREE.Vector3(avg.x, avg.y, avg.z);
  const remember = () => { if (anchor) local.spot = toLocal(anchor, at); };
  if (hidingByCard) {
    hidingByCard = false;
    aiming?.cancel();
    t.hide(at);
    t.byCard = true;
    hideSpotMarker();
    remember();
    kot.chestOn = null;
    toast('Skarb ukryty 🤫');
    return;
  }
  const phase = t.state.phase;
  // A hidden treasure comes out only for someone being led to it (👍) or once the cat has
  // got there – not while it is being hidden (the cross is still in view then) or set up.
  if (phase === 'hidden') { t.state.spot = { x: at.x, z: at.z }; remember(); }
  if (phase === 'hidden' && (brain.state === 'guiding' || awaitingCross)) {
    awaitingCross = false;
    kot.chestOn = CARDS.treasure;
    hideSpotMarker();
    if (brain.state === 'guiding') { // the cat was leading: it has arrived
      walk = null;
      pendingRevealAt = at;
      applyActions(brain.handle({ type: 'arrived', final: true }, now));
    } else revealTreasure(at);
    return;
  }
  if (kot.chestOn === CARDS.treasure && (phase === 'shown' || phase === 'open')) {
    t.root.position.lerp(at, 0.35); // keep it on the card
    if (anchor) local.chest = toLocal(anchor, t.root.position);
  }
}

// The cat reached a spot hidden with the cross, but the cross isn't in view yet: mark the
// place and ask for the card – the chest then comes out exactly on it (no drift).
let spotMarker = null;
let awaitingCross = false; // the cat is at the spot, waiting for the cross card to be seen
function showSpotMarker(at) {
  awaitingCross = true;
  if (!spotMarker) {
    spotMarker = new THREE.Mesh(new THREE.RingGeometry(0.75, 1, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.85, depthTest: false }));
    stage.scene.add(spotMarker);
  }
  spotMarker.scale.setScalar(catH() * 0.5);
  spotMarker.position.set(at.x, ground.y + 0.003, at.z);
  spotMarker.visible = true;
}
function hideSpotMarker() { awaitingCross = false; if (spotMarker) spotMarker.visible = false; }

// Aiming ring + tap to place; also used by "Postaw ponownie" from the touch menu.
// Aiming ring on the floor where the screen's aim point (62% down) meets it; computed
// with the same three.js camera that draws the cat, so things land exactly on the ring.
// Used to place the cat and to hide the treasure. Any tap but on a button counts, and it is
// caught first (capture), so it never also drags or pets the cat.
let aiming = null; // the one aiming session (cat placement or hiding); a new one replaces it
function aimAt({ hint: text, onPlace }) {
  aiming?.cancel();
  const hint = document.createElement('div');
  hint.className = 'slam-hint';
  hint.textContent = text;
  ui.append(hint);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(SLAM.catHeightM * 0.4, SLAM.catHeightM * 0.52, 48).rotateX(-Math.PI / 2), // about the cat's footprint
    new THREE.MeshBasicMaterial({ color: 0xff9a3d, transparent: true, opacity: 0.9, depthTest: false }),
  );
  ring.visible = false;
  stage.scene.add(ring);
  const ray = new THREE.Raycaster();
  let aim = null;
  stage.onFrame((dt, now) => {
    if (!ring.parent) return;
    ray.setFromCamera(new THREE.Vector2(0, -(0.62 * 2 - 1)), stage.camera);
    aim = rayToFloor(ray.ray.origin, ray.ray.direction, { minM: SLAM.minM, maxM: SLAM.maxM });
    ring.visible = !!aim;
    if (aim) { ring.position.set(aim.x, 0.002, aim.z); ring.scale.setScalar(1 + 0.06 * Math.sin(now / 180)); }
    kot.aim = aim ? 'floor' : 'none';
  });
  const onTap = (e) => {
    if (e.target.closest?.('button, [data-action]')) return;
    e.stopPropagation();
    if (!aim) { hint.textContent = 'Opuść telefon – kółko musi leżeć na podłodze 1–2 m przed tobą'; return; }
    session.cancel();
    kot.aim = 'done';
    onPlace(new THREE.Vector3(aim.x, 0, aim.z));
  };
  const session = {
    cancel() {
      removeEventListener('pointerdown', onTap, { capture: true });
      hint.remove();
      stage.scene.remove(ring);
      ring.geometry.dispose(); ring.material.dispose();
      if (aiming === session) aiming = null;
    },
  };
  aiming = session;
  addEventListener('pointerdown', onTap, { capture: true });
}

let firstPlacement = true;
function aimAndPlace(first, hint = 'Wyceluj kółkiem w podłogę 1–2 m przed sobą i stuknij') {
  aimAt({
    hint,
    onPlace: (point) => {
      stopHomeWait();
      placeCatAt(point);
      catAppears();
      kot.placedBy = 'ring';
      if (first && firstPlacement) { firstPlacement = false; setupTouch(); startHands(); } // hands load after placing
    },
  });
}

// --- treasure --------------------------------------------------------------
let treasureP = null, treasure = null, inventory = null, keyHinted = false; // treasure: set once the models load
function ensureTreasure() {
  if (!treasureP) {
    treasureP = createTreasure(stage.scene, { h: catH() }).then((t) => (treasure = t));
    treasureP.catch((e) => { console.warn('treasure models failed', e); treasureP = null; });
  }
  return treasureP;
}
function hideTreasure() {
  hidingByCard = kot.mode === 'slam';
  aimAt({
    hint: kot.mode === 'slam' ? 'Skieruj telefon na kartkę z krzyżykiem – albo wskaż kryjówkę kółkiem i stuknij' : 'Wskaż kryjówkę skarbu i stuknij',
    onPlace: async (point) => {
      hidingByCard = false;
      try {
        const t = await ensureTreasure();
        t.hide(point); t.byCard = false; kot.chestOn = null;
        if (anchor) local.spot = toLocal(anchor, point);
        toast('Skarb ukryty 🤫');
      }
      catch { toast('Nie udało się wczytać skarbu – sprawdź internet i spróbuj jeszcze raz'); }
    },
  });
}

// The cat got there. Hidden with the cross card and the card not in view: show where and
// wait for the card (the chest comes out on it). Otherwise the chest comes out now.
function onArrivedAtTreasure() {
  const crossSeen = performance.now() - (kot.cards?.[CARDS.treasure] ?? -1e9) < 500;
  if (crossSeen && !pendingRevealAt && treasure?.state.phase === 'hidden' && crossHist.length) {
    // arrived with the cross in view: the chest comes out on the card itself
    const avg = averagePose(crossHist.map((h) => h.pose));
    kot.chestOn = CARDS.treasure;
    hideSpotMarker();
    revealTreasure(new THREE.Vector3(avg.x, avg.y, avg.z));
    return;
  }
  if (pendingRevealAt || !treasure?.byCard || crossSeen || treasure.state.phase !== 'hidden') { revealTreasure(); return; }
  const sp = treasure.state.spot;
  showSpotMarker(new THREE.Vector3(sp.x, ground.y, sp.z));
  burst.fire(new THREE.Vector3(sp.x, ground.y, sp.z), catScale * 0.5);
  toast('Kot znalazł kryjówkę! Skieruj telefon na kartkę z krzyżykiem', 6000);
}

// The cat got there (or, in plan B, finished guiding): the chest pops out – at the
// hiding spot, or beside the cat – facing you.
let chestBurst = null; // its own sparkle: the cat's `burst` also drives the cat's pop-in scale
async function revealTreasure(onCardAt = null) {
  let t;
  try { t = await ensureTreasure(); } catch { return; }
  const h = catH(), p = cat.root.position;
  const cam = stage.camera.getWorldPosition(new THREE.Vector3());
  const card = onCardAt || pendingRevealAt; // exactly on the 'krzyzyk' card
  pendingRevealAt = null;
  let at;
  if (card) at = card.clone();
  else if (t.state.phase === 'hidden') { const c = chestSpot(t.state.spot, { x: p.x, z: p.z }, h); at = new THREE.Vector3(c.x, 0, c.z); }
  else { // beside the cat, on the side of the middle of the view (so both stay in frame)
    const fwd = flat(stage.camera.getWorldDirection(new THREE.Vector3())).normalize();
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const side = flat(p).sub(flat(cam)).dot(right) > 0 ? -1 : 1;
    at = flat(p).addScaledVector(right, side * 1.1 * h);
  }
  if (!card) at.y = ground.y; // on the floor the cat stands on (the card's floor in full AR)
  const to = flat(cam).sub(at);
  t.revealAt(at, Math.atan2(to.x, to.z));
  if (anchor) local.chest = toLocal(anchor, at);
  chestBurst ??= createAppearBurst(stage.scene);
  chestBurst.fire(at, catScale * 0.7);
  sounds.play('pop');
  toast('Skarb! Podejdź albo stuknij skrzynię');
}

function openChest() {
  treasure.open();
  sounds.play('blip');
}

function takeKey(fromPx) {
  if (!treasure.state.take()) return;
  const item = treasure.take();
  inventory ??= createInventory(ui);
  inventory.add(item, fromPx);
  sounds.play('purr');
  if (brain.state === 'idle' || brain.state === 'trick') animator.play('jump', { then: 'idle', startAt: 0.3 });
}

// Taps on the chest / key come first (capture), so they never drag or pet the cat.
const inRect = (p, r, m = 0.25) => r && p.x >= r.x - r.w * m && p.x <= r.x + r.w * (1 + m) && p.y >= r.y - r.h * m && p.y <= r.y + r.h * (1 + m);
addEventListener('pointerdown', (e) => {
  if (!treasure || e.target.closest?.('button, [data-action]')) return;
  const p = { x: e.clientX, y: e.clientY };
  if (treasure.state.phase === 'shown' && inRect(p, kot.chestRect)) {
    treasure.state.tapChest(); openChest();
  } else if (treasure.state.phase === 'open' && treasure.key.visible && inRect(p, kot.keyRect, 0.6)) {
    takeKey(p);
  } else return;
  e.stopPropagation(); e.preventDefault();
}, { capture: true });

function placeAgain() {
  walk = null; carry.on = carry.falling = false;
  applyActions(brain.handle({ type: 'reset' }, performance.now()));
  stage.scene.remove(cat.root, shadowFloor);
  findHome(false);
}

// "Starting the camera…" between the tap and the first picture (prompts, engine start).
let startingPill = null;
function showStarting() {
  startingPill = document.createElement('div');
  startingPill.className = 'hands-loading';
  startingPill.textContent = 'Uruchamiam kamerę…';
  ui.append(startingPill);
}
function hideStarting() { startingPill?.remove(); startingPill = null; }

// The AR engine failed after it started (camera lost, crash): say so, offer a reload.
function xrFailed(e) {
  console.warn('8th Wall failed after start', e);
  dropCat();
  const pill = document.createElement('button');
  pill.className = 'xr-failed';
  pill.textContent = 'Kamera przestała działać – stuknij, aby odświeżyć';
  pill.addEventListener('click', () => location.reload());
  ui.append(pill);
}

start.done.then(async (all) => {
  const [mode, xr] = await all;
  if (mode === 'slam') { enterSlam(xr); return; }
  kot.mode = mode;
  hideStarting();
  document.body.classList.toggle('nocamera', mode !== 'camera');
  placeCat();
  catAppears();
  if (mode === 'camera') startHands();
  setupTouch();
});

function setupTouch() {
  createTouchFallback(ui, {
    isOnCat: (p) => !!kot.catScreenRect && isNearCat(p, kot.catScreenRect, 0.15),
    onMenu: (action) => {
      if (action === 'replace') { placeAgain(); return; }
      if (action === 'hide') { hideTreasure(); return; }
      if (action === 'come' && !canGuide()) return;
      onboardingEvent(`menu:${action}`); applyActions(brain.handle({ type: 'menu', action }, performance.now()));
    },
    extraActions: kot.mode === 'slam' ? [['hide', 'Ukryj skarb'], ['replace', 'Postaw ponownie']] : [],
    onDragStart: (p) => { onboardingEvent('grab'); handScreen = p; setCarryTarget(p); applyActions(brain.handle({ type: 'grab' }, performance.now())); },
    onDragMove: (p) => { handScreen = p; if (carry.on) setCarryTarget(p); },
    onDragEnd: () => applyActions(brain.handle({ type: 'release' }, performance.now())),
    onTapCat: () => applyActions(brain.handle({ type: 'tap_cat' }, performance.now())),
  });
}

// ?kropki: draws the hand points exactly where the app thinks the hand is.
let dotsCtx = null;
if (new URLSearchParams(location.search).has('kropki')) {
  const c = Object.assign(document.createElement('canvas'), { id: 'dots' });
  c.setAttribute('style', 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:5');
  document.body.append(c);
  dotsCtx = c.getContext('2d');
  const info = document.createElement('div');
  info.setAttribute('style', 'position:fixed;right:6px;top:calc(6px + env(safe-area-inset-top));z-index:6;font:10px/1.3 ui-monospace,Menlo,monospace;color:#fff;background:#0008;padding:3px 6px;border-radius:6px;white-space:pre;pointer-events:none');
  document.body.append(info);
  setInterval(() => {
    const xc = document.querySelector('#xr');
    info.textContent = `tryb ${kot.mode} / ${kot.slam}\nekran ${innerWidth}×${innerHeight} @${devicePixelRatio}` +
      (xc ? `\npłótno ${xc.width}×${xc.height}` : '') +
      `\ndłonie ${handSource.videoWidth || handSource.width}×${handSource.videoHeight || handSource.height}` +
      `\ncelownik ${kot.aim ?? '-'}  kot ${kot.state ?? '-'}` +
      `\nlądowanie ${kot.landedOn ?? '-'} ${kot.landingY != null ? kot.landingY.toFixed(2) : ''}  śledzenie ${xrRef?.tracking?.() ?? '-'}`;
  }, 500);
}
function drawDots(frame) {
  const c = dotsCtx.canvas;
  if (c.width !== innerWidth || c.height !== innerHeight) { c.width = innerWidth; c.height = innerHeight; }
  dotsCtx.clearRect(0, 0, c.width, c.height);
  if (!frame) return;
  dotsCtx.fillStyle = '#ff9a3d';
  for (const p of frame.landmarks) { const q = toScreen(p); dotsCtx.beginPath(); dotsCtx.arc(q.x, q.y, 4, 0, Math.PI * 2); dotsCtx.fill(); }
}

function frameLoop(dt, now) {
  kot.frames++;
  if (!cat || !brain || brain.state === 'hidden') return;
  if (perf && now > perfFrom) {
    if (perf.shouldDegrade()) degradeToTouch();
    else perf.frame(now);
  }
  if (tracker?.failed) degradeToTouch();
  if (tracker) {
    const frame = tracker.detect(handSource, now);
    if (frame) handScreen = toScreen(frame.landmarks[9]);
    if (dotsCtx) drawDots(frame);
    onGestures(classifier.update(frame, now), now);
  }
  applyActions(brain.tick(now));
  animator.update(dt);
  const want = look.target === 'none' ? 0 : 1;
  look.weight += (want - look.weight) * Math.min(1, dt * 4);
  const vel = stepCarry(dt, now);
  stepWalk(dt, now);
  followCard(now);
  cat.root.scale.setScalar(burst.update(dt) * catScale);
  if (shake >= 0) { // quick shake-off after landing
    shake += dt;
    cat.root.rotation.z += Math.sin(shake * 40) * 0.12 * Math.max(0, 1 - shake / 0.5);
    if (shake > 0.5) shake = -1;
  }
  if (look.target === 'camera' || !handScreen) stage.camera.getWorldPosition(look.point);
  else look.point.copy(stage.screenToPlanePoint(handScreen, catDepth()));
  applyLook(cat.bones, look.point, look.weight * (1 - carry.weight * 0.5));
  applyDangle(cat.bones, { vel, t: now / 1000, weight: carry.weight });
  kot.catHeight = cat.root.position.y - ground.y;
  kot.catScreenRect = stage.projectRect(cat.root);
  kot.catPos = { x: cat.root.position.x, y: cat.root.position.y, z: cat.root.position.z };
  treasure?.update(dt);
  chestBurst?.update(dt);
  if (treasure?.key.visible && !keyHinted) { keyHinted = true; toast('Uszczypnij albo stuknij klucz, żeby go zabrać'); }
  if (treasure && !treasure.key.visible) keyHinted = false;
  const phase = treasure?.state.phase ?? 'none';
  kot.treasure = phase;
  brain.toTreasure = phase === 'hidden';
  brain.reward = kot.mode !== 'slam' && phase === 'none'; // plan B: one chest at the end of guiding
  if (treasure && phase !== 'none' && phase !== 'hidden') {
    kot.chestRect = treasure.root.visible ? stage.projectRect(treasure.chest) : null;
    kot.keyRect = treasure.key.visible ? stage.projectRect(treasure.key) : null;
    const cam = stage.camera.getWorldPosition(new THREE.Vector3());
    if (phase === 'shown' && treasure.state.approach(flat(cam).distanceTo(flat(treasure.root.position)) / catH())) openChest();
  } else kot.chestRect = kot.keyRect = null;
  kot.spotDist = phase === 'hidden' ? Math.hypot(cat.root.position.x - treasure.state.spot.x, cat.root.position.z - treasure.state.spot.z) : null;
  kot.clip = animator.current();
}
stage.onFrame(frameLoop);
