import { describe, it, expect } from 'vitest';
import { coverFovY } from '../src/scene/fov.js';

const deg = (r) => (r * 180) / Math.PI;
const rad = (d) => (d * Math.PI) / 180;

describe('coverFovY', () => {
  it('pionowe wideo na pionowym ekranie: pion = kąt dłuższego boku', () => {
    expect(coverFovY({ videoW: 720, videoH: 1280, screenW: 390, screenH: 693, longSideFovDeg: 63 })).toBeCloseTo(63, 0);
  });
  it('poziomo: pion widać węższy niż 63°', () => {
    const expected = deg(2 * Math.atan(Math.tan(rad(31.5)) * 720 / 1280));
    const got = coverFovY({ videoW: 1280, videoH: 720, screenW: 1280, screenH: 720, longSideFovDeg: 63 });
    expect(got).toBeCloseTo(expected, 0);
    expect(got).toBeLessThan(45);
  });
  it('ekran przycina obraz (cover): węższy ekran pokazuje mniejszy kąt', () => {
    const wide = coverFovY({ videoW: 720, videoH: 1280, screenW: 720, screenH: 1280, longSideFovDeg: 63 });
    const cropped = coverFovY({ videoW: 720, videoH: 1280, screenW: 720, screenH: 1000, longSideFovDeg: 63 });
    expect(cropped).toBeLessThan(wide);
  });
  it('bez wideo: ekran traktowany jak obraz z kamery', () => {
    expect(coverFovY({ videoW: 0, videoH: 0, screenW: 390, screenH: 844, longSideFovDeg: 63 })).toBeCloseTo(63, 0);
  });
});
