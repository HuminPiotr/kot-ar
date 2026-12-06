// The printed card as an anchor: its pose from 8th Wall image events, and how a move
// of the card (= the tracker's drift, seen when the card comes back into view) maps
// every point placed relative to it. Pure; works in 8th Wall world units.

const rotate = (q, v) => { // quaternion {x,y,z,w} applied to vector v
  const { x, y, z, w } = q;
  const ix = w * v.x + y * v.z - z * v.y, iy = w * v.y + z * v.x - x * v.z;
  const iz = w * v.z + x * v.y - y * v.x, iw = -x * v.x - y * v.y - z * v.z;
  return { x: ix * w + iw * -x + iy * -z - iz * -y, y: iy * w + iw * -y + iz * -x - ix * -z, z: iz * w + iw * -z + ix * -y - iy * -x };
};

// {x,y,z} position, yaw (rotation about +y of the card's in-plane axis) and w (card width).
// A card lying flat has one local axis pointing up; the yaw comes from whichever of its
// local Z / Y axes lies flatter, so it stays the same axis from frame to frame.
export function poseFromImage({ position, rotation, scaledWidth }) {
  const az = rotate(rotation, { x: 0, y: 0, z: 1 }), ay = rotate(rotation, { x: 0, y: 1, z: 0 });
  const flat = Math.hypot(az.x, az.z) >= Math.hypot(ay.x, ay.z) ? az : ay;
  return { x: position.x, y: position.y, z: position.z, yaw: Math.atan2(flat.x, flat.z), w: scaledWidth };
}

// Maps a point placed while the card was at `a` to where it is with the card at `b`.
export function anchorMove(a, b) {
  const k = b.w / a.w, t = b.yaw - a.yaw, c = Math.cos(t), s = Math.sin(t);
  return (p) => {
    const dx = (p.x - a.x) * k, dz = (p.z - a.z) * k;
    return { x: b.x + dx * c + dz * s, y: b.y + (p.y - a.y) * k, z: b.z - dx * s + dz * c };
  };
}

// A point as seen from the card: along/across it in card widths (u, v) and height (h).
// Kept instead of world coordinates, so a noisy card reading can't add up over time.
export function toLocal(card, p) {
  const c = Math.cos(card.yaw), s = Math.sin(card.yaw), dx = p.x - card.x, dz = p.z - card.z;
  return { u: (dx * c - dz * s) / card.w, v: (dx * s + dz * c) / card.w, h: (p.y - card.y) / card.w };
}
export function toWorld(card, l) {
  const c = Math.cos(card.yaw), s = Math.sin(card.yaw), u = l.u * card.w, v = l.v * card.w;
  return { x: card.x + u * c + v * s, y: card.y + l.h * card.w, z: card.z - u * s + v * c };
}

// Mean of several card readings (yaw as a circular mean).
export function averagePose(poses) {
  const n = poses.length;
  const m = poses.reduce((a, p) => ({ x: a.x + p.x, y: a.y + p.y, z: a.z + p.z, w: a.w + p.w, s: a.s + Math.sin(p.yaw), c: a.c + Math.cos(p.yaw) }),
    { x: 0, y: 0, z: 0, w: 0, s: 0, c: 0 });
  return { x: m.x / n, y: m.y / n, z: m.z / n, w: m.w / n, yaw: Math.atan2(m.s, m.c) };
}
