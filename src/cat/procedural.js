// Bone tweaks applied after the animation each frame:
// the cat looks at a target, and dangles when it is carried.
import * as THREE from 'three';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion();
const _bw = new THREE.Quaternion(), _pw = new THREE.Quaternion(), _qs = new THREE.Quaternion();

// Rotate `bone` in world space by `q` (scaled by `weight`), keeping parent space.
function rotateWorld(bone, q, weight) {
  _qs.identity().slerp(q, weight);
  bone.getWorldQuaternion(_bw);
  bone.parent.getWorldQuaternion(_pw);
  bone.quaternion.copy(_pw.invert().multiply(_qs.multiply(_bw)));
  bone.updateMatrixWorld(true);
}

// Turn neck and head so the face points at `targetWorld`.
// The face direction is the cat root's +Z axis (bones.root).
export function applyLook(bones, targetWorld, weight, maxYaw = 0.9, maxPitch = 0.5) {
  if (!bones.head || !bones.root || weight <= 0.001) return;
  const rootQ = bones.root.getWorldQuaternion(new THREE.Quaternion());
  const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(rootQ);
  const dir = _b.copy(targetWorld).sub(bones.head.getWorldPosition(_a)).normalize();
  const local = dir.clone().applyQuaternion(rootQ.clone().invert()); // in the cat's own frame
  const yaw = THREE.MathUtils.clamp(Math.atan2(local.x, local.z), -maxYaw, maxYaw);
  const pitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(local.y, -1, 1)), -maxPitch, maxPitch);
  const clamped = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).applyQuaternion(rootQ);
  _q.setFromUnitVectors(forward, clamped);
  if (bones.neck) rotateWorld(bones.neck, _q, weight * 0.4);
  rotateWorld(bones.head, _q, weight * 0.6);
}

// Legs hang down, tail and ears sway; `vel` is the carry velocity (m/s).
export function applyDangle(bones, { vel, t, weight }) {
  if (weight <= 0.01) return;
  const down = new THREE.Vector3(0, -1, 0);
  const swing = Math.min(1, vel.length() * 4); // faster hand → more flailing
  const parts = [
    ...bones.legs.map((b, i) => ({ b, kind: 'leg', i })),
    ...bones.tail.map((b, i) => ({ b, kind: 'tail', i })),
  ];
  for (const { b, kind, i } of parts) {
    const child = b.children.find((c) => c.isBone);
    if (!child) continue;
    const dir = child.getWorldPosition(_a).sub(b.getWorldPosition(_b)).normalize();
    let goal;
    if (kind === 'leg') {
      const amp = 0.08 + 0.25 * swing;
      goal = down.clone().add(new THREE.Vector3(Math.sin(t * (4 + swing * 6) + i) * amp - vel.x * 0.4, 0, Math.cos(t * 3.3 + i) * amp - vel.z * 0.4)).normalize();
    } else {
      goal = new THREE.Vector3(Math.sin(t * 3.2 + i * 0.8) * 0.6 - vel.x * 1.5, -0.9, 0.35 - vel.z * 1.5).normalize();
    }
    _q.setFromUnitVectors(dir, goal);
    rotateWorld(b, _q, (kind === 'tail' ? 0.8 : 0.9) * weight);
  }
}
