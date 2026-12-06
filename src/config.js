// Every tunable number of the demo lives here.

export const CAT = {
  url: '/models/kot.glb',
  heightM: 0.12,       // miniature, 10–15 cm
  distanceM: 0.35,     // in front of the camera (stage 1)
  lod: 'cat_LOD1',     // mobile mesh by default
};

export const GESTURE = {
  holdMs: 300,
  cooldownMs: 1200,
  pinchOnRatio: 0.25,
  pinchOffRatio: 0.40,
  lostHandMs: 300,
  waveMinSwings: 2,
  waveWindowMs: 1200,
  waveMinAmp: 0.06,
};

export const SLEEP_AFTER_MS = 20000;

export const PERF = { minFps: 24, windowMs: 3000 };

// Phone camera's angle across the longer side of the picture (portrait: vertical).
export const CAMERA_FOV_DEG = 63;

export const MP = {
  wasmBase: '/mediapipe/wasm',                    // copied from node_modules at build
  modelUrl: '/models/gesture_recognizer.task',    // official model, sha256 97952348…0482
};

// Stage 2 (8th Wall): the cat stands on the floor, 0.6–4 m away, this tall.
// Printed cards (8th Wall image targets, public/targets/*.png, 3:4): 'kolko' = the cat's
// home and the anchor everything is placed against; 'krzyzyk' = the treasure's hiding spot.
// The cat is `catPerCardW` card widths tall, so its size follows the real card (1.3 looked too big).
export const CARDS = { home: 'kolko', treasure: 'krzyzyk', w: 960, h: 1280, catPerCardW: 1.0, waitMs: 8000 };
export const SLAM = { catHeightM: 0.6, minM: 0.6, maxM: 3, follow: false }; // maxM ≤ follow distance (5h); follow: the cat walks after you (off – the user found it unnecessary) // 0.3 looked tiny on the iPhone
// Stage 2: flip 8th Wall's camera pixel rows before hand tracking (set after the iPhone check).
export const XR_FLIP_PIXELS = false;
