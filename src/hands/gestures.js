// Turns raw per-frame hand data into stable, debounced gesture events.
// Pure logic: no DOM, no MediaPipe. Time comes from the caller.
import { GESTURE } from '../config.js';

const WRIST = 0, THUMB_TIP = 4, INDEX_TIP = 8, MIDDLE_MCP = 9;

// Landmarks are fractions of video width (x) and height (y); `aspect` = width/height
// puts both axes in the same units so the pinch ratio doesn't depend on orientation.
const dist = (a, b, aspect = 1) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);

export function createGestureClassifier(opts = GESTURE) {
  const o = { ...GESTURE, ...opts };
  let present = false;        // hand currently tracked
  let lastSeen = -Infinity;   // time of the last frame with a hand
  let pinching = false;
  let held = null;            // { name, since } candidate static gesture
  let firedHold = false;      // the current hold already produced its event
  let cooldownUntil = -Infinity;
  let track = [];             // recent wrist x samples: { t, x }

  function moving(now) {
    const recent = track.filter((s) => s.t >= now - o.holdMs);
    if (recent.length < 2) return false;
    const xs = recent.map((s) => s.x);
    return Math.max(...xs) - Math.min(...xs) >= o.waveMinAmp;
  }

  function waveDetected() {
    // count direction changes between segments that are each >= waveMinAmp
    let swings = 0, dir = 0, anchor = track[0]?.x;
    for (const s of track) {
      const d = s.x - anchor;
      if (Math.abs(d) < o.waveMinAmp) continue;
      const sign = Math.sign(d);
      if (dir !== 0 && sign !== dir) swings++;
      dir = sign;
      anchor = s.x;
    }
    return swings >= o.waveMinSwings;
  }

  function update(frame, now) {
    const out = [];

    if (!frame) {
      if (present && now - lastSeen >= o.lostHandMs) {
        if (pinching) { pinching = false; out.push({ type: 'pinch_end' }); }
        present = false;
        held = null; firedHold = false; track = [];
        out.push({ type: 'hand_leave' });
      }
      return out;
    }

    if (!present) { present = true; out.push({ type: 'hand_enter' }); }
    lastSeen = now;

    const lm = frame.landmarks;
    const aspect = frame.aspect || 1;
    const handLen = dist(lm[WRIST], lm[MIDDLE_MCP], aspect) || 1e-6;
    const ratio = dist(lm[THUMB_TIP], lm[INDEX_TIP], aspect) / handLen;
    const point = { x: (lm[THUMB_TIP].x + lm[INDEX_TIP].x) / 2, y: (lm[THUMB_TIP].y + lm[INDEX_TIP].y) / 2 };

    // Pinch has priority over every static gesture (with hysteresis), except a
    // closed fist, whose curled thumb and index tips also sit close together.
    if (!pinching && ratio < o.pinchOnRatio && frame.gesture !== 'Closed_Fist') {
      pinching = true; held = null; firedHold = false; track = [];
      out.push({ type: 'pinch_start', point });
      return out;
    }
    if (pinching) {
      if (ratio > o.pinchOffRatio) { pinching = false; out.push({ type: 'pinch_end' }); }
      else out.push({ type: 'pinch_move', point });
      return out;
    }

    // Wrist trail for waving.
    track.push({ t: now, x: lm[WRIST].x });
    track = track.filter((s) => s.t >= now - o.waveWindowMs);

    const name = frame.gesture === 'Open_Palm' ? 'open_palm' : frame.gesture === 'Closed_Fist' ? 'fist' : null;
    if (!name) { held = null; firedHold = false; return out; }

    if (name === 'open_palm' && now >= cooldownUntil && waveDetected()) {
      out.push({ type: 'wave' });
      cooldownUntil = now + o.cooldownMs;
      track = []; held = null; firedHold = true;
      return out;
    }

    if (!held || held.name !== name) { held = { name, since: now }; firedHold = false; }
    if (moving(now)) { held.since = now; return out; }   // a moving hand is not a pose
    if (!firedHold && now >= cooldownUntil && now - held.since >= o.holdMs) {
      out.push({ type: name });
      firedHold = true;
      cooldownUntil = now + o.cooldownMs;
    }
    return out;
  }

  return { update };
}
