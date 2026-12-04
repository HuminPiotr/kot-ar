// Every tunable number of the demo lives here.

export const CAT = {
  url: '/models/kot.glb',
  heightM: 0.12,       // miniature, 10–15 cm
  distanceM: 0.35,     // in front of the camera (stage 1)
  belowCameraM: 0.18,  // below the camera (stage 1)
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

export const CAMERA_FOV_DEG = 63;

export const MP = {
  wasmBase: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm',
  modelUrl: 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/latest/gesture_recognizer.task',
};
