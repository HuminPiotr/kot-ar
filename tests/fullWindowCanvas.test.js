import { describe, it, expect } from 'vitest';
import { canvasSizeFor } from '../src/ar/fullWindowCanvas.js';

describe('canvasSizeFor (jak XRExtras.FullWindowCanvas)', () => {
  it('iPhone pionowo: płótno nie większe niż wycinek obrazu z kamery', () => {
    // 390×844 pt, dpr 3; kamera 480×640
    expect(canvasSizeFor({ innerW: 390, innerH: 844, dpr: 3, videoW: 480, videoH: 640 })).toEqual({ w: 296, h: 640 });
  });
  it('kamera w poziomie (640×480) daje ten sam wycinek pionowo', () => {
    expect(canvasSizeFor({ innerW: 390, innerH: 844, dpr: 3, videoW: 640, videoH: 480 })).toEqual({ w: 296, h: 640 });
  });
  it('obraz z kamery większy niż ekran → rozdzielczość ekranu', () => {
    expect(canvasSizeFor({ innerW: 200, innerH: 400, dpr: 1, videoW: 1080, videoH: 1920 })).toEqual({ w: 200, h: 400 });
  });
  it('ekran w poziomie → płótno w poziomie', () => {
    expect(canvasSizeFor({ innerW: 844, innerH: 390, dpr: 3, videoW: 480, videoH: 640 })).toEqual({ w: 640, h: 296 });
  });
});
