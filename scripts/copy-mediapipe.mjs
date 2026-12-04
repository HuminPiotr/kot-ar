// Copies the MediaPipe wasm runtime into public/ so the demo does not depend on a CDN.
import { cpSync, mkdirSync } from 'node:fs';
mkdirSync('public/mediapipe', { recursive: true });
cpSync('node_modules/@mediapipe/tasks-vision/wasm', 'public/mediapipe/wasm', { recursive: true });
console.log('mediapipe wasm copied');

// 8th Wall engine binary (stage 2 / spike), copied unmodified with its LICENSE.
cpSync('node_modules/@8thwall/engine-binary/dist', 'public/external/xr', { recursive: true });
console.log('8th Wall engine copied');
