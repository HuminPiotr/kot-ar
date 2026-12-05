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

// Height of the furniture under the cat from 8th Wall feature points: the biggest
// group of ≥ 3 distinct points within ~half a cat height (sideways), between just
// above the floor and `maxY` (where it was dropped – it can't land higher, so wall
// and headboard points don't count). 0 (the floor) when there is no such group.
export function landingHeight(hits, at, catHeight, { maxY = Infinity } = {}) {
  const r = catHeight * 0.5, tol = catHeight * 0.08;
  const seen = new Set();
  const ys = [];
  for (const { position: p } of hits) {
    const key = `${Math.round(p.x * 100)},${Math.round(p.y * 100)},${Math.round(p.z * 100)}`; // 1 cm
    if (seen.has(key)) continue;
    seen.add(key);
    if (Math.hypot(p.x - at.x, p.z - at.z) <= r && p.y > catHeight * 0.15 && p.y <= maxY) ys.push(p.y);
  }
  ys.sort((a, b) => a - b);
  let best = null;
  for (let i = 0, j = 0; i < ys.length; i++) { // widest window of points within `tol`
    while (ys[i] - ys[j] > tol) j++;
    const n = i - j + 1;
    if (n >= 3 && (!best || n > best.n)) best = { n, y: ys.slice(j, i + 1).reduce((a, b) => a + b, 0) / n };
  }
  return best ? best.y : 0;
}

// Next stop of "come with me". With world tracking the cat walks 3 heights away
// from you; without it (stage 1 can't see you follow) it walks across the view,
// left and right in turn, so it keeps its distance and size.
export function guideLegTarget({ cat, cam, camFwd, h, leg, sideways }) {
  if (sideways) {
    const fl = Math.hypot(camFwd.x, camFwd.z) || 1;
    const right = { x: -camFwd.z / fl, z: camFwd.x / fl };
    const side = leg % 2 === 1 ? -1 : 1;           // 1st leg left, then right, ...
    const step = (leg === 1 ? 0.6 : 1.2) * h;       // back across the middle; stays in a portrait view
    return { x: cat.x + right.x * side * step, z: cat.z + right.z * side * step };
  }
  let ax = cat.x - cam.x, az = cat.z - cam.z;
  let l = Math.hypot(ax, az);
  if (l < 1e-6) { ax = camFwd.x; az = camFwd.z; l = Math.hypot(ax, az) || 1; }
  return { x: cat.x + (ax / l) * 3 * h, z: cat.z + (az / l) * 3 * h };
}

// Should the cat start walking after you? Only with world tracking, on the floor
// (never off furniture), when it is free and you are more than 5 heights away.
export function shouldFollow({ slam, walking, state, d, h, groundY, enabled = true }) {
  return enabled && slam && !walking && groundY < 0.02 && ['idle', 'trick', 'sleeping'].includes(state) && d > 5 * h;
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

// Next stop on the way to a target (the hidden treasure): at most `maxLegH`
// heights further (short legs: the cat doesn't shrink away from you); the last stop
// is `stopH` heights short of it, beside the chest.
export function legToward({ cat, target, h, maxLegH = 2, stopH = 1.2 }) { // stopH = chestSpot's minH: the chest comes out exactly at the spot
  const dx = target.x - cat.x, dz = target.z - cat.z;
  const d = Math.hypot(dx, dz);
  if (d <= (maxLegH + stopH) * h) {
    const go = Math.max(0, d - stopH * h);
    const k = d > 1e-6 ? go / d : 0;
    return { x: cat.x + dx * k, z: cat.z + dz * k, final: true };
  }
  const k = (maxLegH * h) / d;
  return { x: cat.x + dx * k, z: cat.z + dz * k, final: false };
}

// Where the chest pops out: the hiding spot, but at least `minH` heights from the
// cat (hidden right under it, the chest would come out inside the cat).
export function chestSpot(spot, cat, h, minH = 1.2) {
  const dx = spot.x - cat.x, dz = spot.z - cat.z, d = Math.hypot(dx, dz), min = minH * h;
  if (d >= min) return { x: spot.x, z: spot.z };
  const ux = d > 1e-6 ? dx / d : 1, uz = d > 1e-6 ? dz / d : 0;
  return { x: cat.x + ux * min, z: cat.z + uz * min };
}
