// Walking on the floor plane (x, z) and finding what the cat stands on. Pure helpers.

// One step from `pos` toward `target` at `speed` (units/s) over `dt` s.
// yaw: rotation about +y that faces the direction of travel (model faces +z).
export function stepToward(pos, target, speed, dt) {
  const dx = target.x - pos.x, dz = target.z - pos.z;
  const d = Math.hypot(dx, dz);
  const yaw = Math.atan2(dx, dz);
  const step = speed * dt;
  if (d <= step || d < 1e-6) return { x: target.x, z: target.z, yaw, arrived: true };
  return { x: pos.x + (dx / d) * step, z: pos.z + (dz / d) * step, yaw, arrived: false };
}

// Height of the furniture under the cat from 8th Wall feature points: the highest
// group of ≥ 3 points within ~half a cat height (sideways) of where it is.
// 0 (the floor) when there is no such group or it's barely above the floor.
export function landingHeight(hits, at, catHeight) {
  const r = catHeight * 0.5, tol = catHeight * 0.08;
  const ys = hits
    .map((h) => h.position)
    .filter((p) => Math.hypot(p.x - at.x, p.z - at.z) <= r && p.y > catHeight * 0.15)
    .map((p) => p.y)
    .sort((a, b) => b - a);
  for (let i = 0; i + 2 < ys.length; i++) {
    if (ys[i] - ys[i + 2] <= tol) return (ys[i] + ys[i + 1] + ys[i + 2]) / 3;
  }
  return 0;
}

// Screen (0..1) → camera picture (0..1) when the picture covers the screen
// (object-fit: cover, centred): the screen shows only the middle of the picture.
export function screenToFeed(x, y, { screenW, screenH, videoW, videoH }) {
  const portrait = screenH >= screenW;
  const vw = portrait ? Math.min(videoW, videoH) : Math.max(videoW, videoH);
  const vh = portrait ? Math.max(videoW, videoH) : Math.min(videoW, videoH);
  const sa = screenW / screenH, va = vw / vh;
  const fx = sa < va ? sa / va : 1, fy = sa < va ? 1 : va / sa; // visible fraction of the picture
  return { x: 0.5 + (x - 0.5) * fx, y: 0.5 + (y - 0.5) * fy };
}
