import { describe, it, expect, vi, beforeEach } from 'vitest';

let recognize;
vi.mock('@mediapipe/tasks-vision', () => ({
  FilesetResolver: { forVisionTasks: async () => ({}) },
  GestureRecognizer: { createFromOptions: async () => ({ recognizeForVideo: (...a) => recognize(...a) }) },
}));
const { createHandTracker } = await import('../src/hands/handTracker.js');

const pinchResult = {
  landmarks: [Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }))],
  gestures: [[{ categoryName: 'None', score: 0.9 }]],
};
const video = (readyState = 4) => ({ readyState, videoWidth: 720, videoHeight: 1280 });

describe('createHandTracker', () => {
  beforeEach(() => { recognize = () => pinchResult; });

  it('podaje proporcje obrazu w klatce', async () => {
    const t = await createHandTracker({ wasmBase: '', modelUrl: '' });
    expect(t.detect(video(), 0).aspect).toBeCloseTo(720 / 1280);
  });

  it('kamera bez obrazu → brak dłoni, nie ostatnia klatka', async () => {
    const t = await createHandTracker({ wasmBase: '', modelUrl: '' });
    expect(t.detect(video(), 0)).not.toBeNull();
    expect(t.detect(video(0), 1000)).toBeNull();
  });

  it('błąd modelu nie wychodzi na zewnątrz, a seria błędów ustawia failed', async () => {
    recognize = () => { throw new Error('GPU context lost'); };
    const t = await createHandTracker({ wasmBase: '', modelUrl: '' });
    for (let i = 0; i < 4; i++) expect(t.detect(video(), i * 100)).toBeNull();
    expect(t.failed).toBe(false);
    t.detect(video(), 500);
    expect(t.failed).toBe(true);
  });

  it('udana klatka zeruje licznik błędów', async () => {
    let fail = true;
    recognize = () => { if (fail) throw new Error('x'); return pinchResult; };
    const t = await createHandTracker({ wasmBase: '', modelUrl: '' });
    for (let i = 0; i < 4; i++) t.detect(video(), i * 100);
    fail = false; t.detect(video(), 400);
    fail = true; for (let i = 5; i < 9; i++) t.detect(video(), i * 100);
    expect(t.failed).toBe(false);
  });
});
