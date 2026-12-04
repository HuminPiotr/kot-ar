// Turns the 3D camera with the phone (3 degrees of freedom), so the cat keeps
// its place when the phone rotates. Tilt follows gravity; only the starting
// heading is zeroed. Must be called from a tap (iOS asks for permission).
// Resolves true after the first sensor reading, false if none comes.
import * as THREE from 'three';

export function startOrientation(camera, { waitMs = 700 } = {}) {
  const D = globalThis.DeviceOrientationEvent;
  if (!D) return Promise.resolve(false);
  const ask = typeof D.requestPermission === 'function' ? D.requestPermission() : Promise.resolve('granted');

  return ask.then((answer) => new Promise((resolve) => {
    if (answer !== 'granted') return resolve(false);
    const zee = new THREE.Vector3(0, 0, 1), yAxis = new THREE.Vector3(0, 1, 0);
    const euler = new THREE.Euler();
    const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)); // -90° around X
    const qs = new THREE.Quaternion(), q = new THREE.Quaternion();
    let base = null;
    const timer = setTimeout(() => resolve(false), waitMs);
    const screenAngle = () => THREE.MathUtils.degToRad(screen.orientation?.angle ?? globalThis.orientation ?? 0);

    addEventListener('deviceorientation', (e) => {
      if (e.alpha == null) return;
      const deg = THREE.MathUtils.degToRad;
      euler.set(deg(e.beta), deg(e.alpha), -deg(e.gamma), 'YXZ');
      q.setFromEuler(euler).multiply(q1).multiply(qs.setFromAxisAngle(zee, -screenAngle()));
      if (!base) {
        const heading = new THREE.Euler().setFromQuaternion(q, 'YXZ').y;
        base = new THREE.Quaternion().setFromAxisAngle(yAxis, -heading);
        clearTimeout(timer);
        camera.quaternion.copy(base).multiply(q);
        resolve(true);
        return;
      }
      camera.quaternion.copy(base).multiply(q);
    });
  })).catch(() => false);
}
