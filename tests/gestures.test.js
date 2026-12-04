import { describe, it, expect } from 'vitest';
import { createGestureClassifier } from '../src/hands/gestures.js';
import { GESTURE } from '../src/config.js';

// 21 landmarks: wrist (0) at (wristX, 0.7), middle MCP (9) 0.2 above it,
// thumb tip (4) and index tip (8) apart by pinchRatio * hand length.
function hand({ gesture = 'None', pinchRatio = 0.6, wristX = 0.5 } = {}) {
  const L = 0.2;
  const pts = Array.from({ length: 21 }, () => ({ x: wristX, y: 0.55, z: 0 }));
  pts[0] = { x: wristX, y: 0.7, z: 0 };
  pts[9] = { x: wristX, y: 0.7 - L, z: 0 };
  const gap = pinchRatio * L;
  pts[4] = { x: wristX - gap / 2, y: 0.35, z: 0 };
  pts[8] = { x: wristX + gap / 2, y: 0.35, z: 0 };
  return { landmarks: pts, gesture, score: 0.9 };
}

const GESTURES = new Set(['open_palm', 'fist', 'wave', 'pinch_start', 'pinch_move', 'pinch_end']);
const only = (evs) => evs.filter((e) => GESTURES.has(e.type)).map((e) => e.type);

describe('createGestureClassifier', () => {
  it('open_palm dopiero po 300 ms', () => {
    const c = createGestureClassifier(GESTURE);
    expect(only(c.update(hand({ gesture: 'Open_Palm' }), 0))).toEqual([]);
    expect(only(c.update(hand({ gesture: 'Open_Palm' }), 100))).toEqual([]);
    expect(only(c.update(hand({ gesture: 'Open_Palm' }), 200))).toEqual([]);
    expect(only(c.update(hand({ gesture: 'Open_Palm' }), 300))).toEqual(['open_palm']);
    expect(only(c.update(hand({ gesture: 'Open_Palm' }), 400))).toEqual([]);
  });

  it('cooldown 1200 ms po geście', () => {
    const c = createGestureClassifier(GESTURE);
    const seen = [];
    for (let t = 0; t <= 1400; t += 100) seen.push(...only(c.update(hand({ gesture: 'Closed_Fist' }), t)).map((e) => [e, t]));
    expect(seen).toEqual([['fist', 300]]);
    c.update(hand({ gesture: 'None' }), 1450);
    const later = [];
    for (let t = 1500; t <= 1800; t += 100) later.push(...only(c.update(hand({ gesture: 'Closed_Fist' }), t)).map((e) => [e, t]));
    expect(later).toEqual([['fist', 1800]]);
  });

  it('krótkie mignięcie pięści nie odpala', () => {
    const c = createGestureClassifier(GESTURE);
    const all = [];
    for (let t = 0; t <= 200; t += 100) all.push(...only(c.update(hand({ gesture: 'Closed_Fist' }), t)));
    for (let t = 300; t <= 800; t += 100) all.push(...only(c.update(hand({ gesture: 'None' }), t)));
    expect(all).toEqual([]);
  });

  it('machanie (amplituda 0.10) daje wave', () => {
    const c = createGestureClassifier(GESTURE);
    const xs = [0.4, 0.5, 0.4, 0.5, 0.4];
    const all = xs.flatMap((x, i) => only(c.update(hand({ gesture: 'Open_Palm', wristX: x }), i * 200)));
    expect(all).toContain('wave');
    expect(all).not.toContain('open_palm');
  });

  it('małe ruchy (amplituda 0.03) to nie machanie', () => {
    const c = createGestureClassifier(GESTURE);
    const xs = [0.4, 0.43, 0.4, 0.43, 0.4];
    const all = xs.flatMap((x, i) => only(c.update(hand({ gesture: 'Open_Palm', wristX: x }), i * 200)));
    expect(all).not.toContain('wave');
  });

  it('szczypnięcie z histerezą', () => {
    const c = createGestureClassifier(GESTURE);
    expect(only(c.update(hand({ pinchRatio: 0.5 }), 0))).toEqual([]);
    const start = c.update(hand({ pinchRatio: 0.2 }), 100).find((e) => e.type === 'pinch_start');
    expect(start).toBeTruthy();
    expect(start.point.x).toBeCloseTo(0.5);
    expect(start.point.y).toBeCloseTo(0.35);
    expect(only(c.update(hand({ pinchRatio: 0.3 }), 200))).toEqual(['pinch_move']);
    expect(only(c.update(hand({ pinchRatio: 0.45 }), 300))).toEqual(['pinch_end']);
  });

  it('utrata dłoni kończy szczypnięcie', () => {
    const c = createGestureClassifier(GESTURE);
    c.update(hand({ pinchRatio: 0.2 }), 0);
    expect(c.update(null, 100).map((e) => e.type)).toEqual([]);
    expect(c.update(null, 200).map((e) => e.type)).toEqual([]);
    expect(c.update(null, 300).map((e) => e.type)).toEqual(['pinch_end', 'hand_leave']);
  });

  it('podczas szczypnięcia nie ma open_palm ani fist', () => {
    const c = createGestureClassifier(GESTURE);
    const all = [];
    for (let t = 0; t <= 800; t += 100) all.push(...only(c.update(hand({ gesture: 'Closed_Fist', pinchRatio: 0.2 }), t)));
    expect(all).not.toContain('fist');
    expect(all).not.toContain('open_palm');
    expect(all[0]).toBe('pinch_start');
  });

  it('hand_enter przy pojawieniu się dłoni', () => {
    const c = createGestureClassifier(GESTURE);
    expect(c.update(hand(), 0).map((e) => e.type)).toContain('hand_enter');
    expect(c.update(hand(), 100).map((e) => e.type)).not.toContain('hand_enter');
  });
});
