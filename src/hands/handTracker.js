// MediaPipe Gesture Recognizer -> HandFrame (see gestures.js). Runs the model
// at most `maxFps` times a second; between runs it returns the last result.
import { FilesetResolver, GestureRecognizer } from '@mediapipe/tasks-vision';

export async function createHandTracker({ wasmBase, modelUrl, maxFps = 15 }) {
  const fileset = await FilesetResolver.forVisionTasks(wasmBase);
  const make = (delegate) => GestureRecognizer.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: modelUrl, delegate },
    runningMode: 'VIDEO',
    numHands: 1,
  });
  let recognizer;
  try { recognizer = await make('GPU'); } catch { recognizer = await make('CPU'); }

  const minGap = 1000 / maxFps;
  const MAX_ERRORS = 5; // in a row; then `failed` tells the app to switch to touch
  let lastRun = -Infinity, lastTs = -1, last = null, errors = 0;

  const tracker = {
    failed: false,
    // `source`: video, canvas or ImageBitmap (stage 2 passes 8th Wall frames).
    detect(source, nowMs) {
      // No picture (camera restarting): no hand, never a stale one.
      if (source.readyState !== undefined && source.readyState < 2) { last = null; return null; }
      if (nowMs - lastRun < minGap) return last;
      const ts = Math.max(Math.round(nowMs), lastTs + 1); // MediaPipe needs increasing timestamps
      lastTs = ts; lastRun = nowMs;
      let r;
      try { r = recognizer.recognizeForVideo(source, ts); errors = 0; } catch (e) {
        last = null;
        if (++errors >= MAX_ERRORS && !tracker.failed) { tracker.failed = true; console.warn('hand tracking failed', e); }
        return null;
      }
      if (!r.landmarks?.length) { last = null; return null; }
      const g = r.gestures?.[0]?.[0];
      const w = source.videoWidth || source.width, h = source.videoHeight || source.height;
      last = { landmarks: r.landmarks[0], gesture: g?.categoryName ?? 'None', score: g?.score ?? 0, aspect: w && h ? w / h : 1 };
      return last;
    },
  };
  return tracker;
}
