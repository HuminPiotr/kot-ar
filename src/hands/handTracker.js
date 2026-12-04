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
  let lastRun = -Infinity, lastTs = -1, last = null;

  return {
    // `source`: video, canvas or ImageBitmap (stage 2 passes 8th Wall frames).
    detect(source, nowMs) {
      if (nowMs - lastRun < minGap) return last;
      if (source.readyState !== undefined && source.readyState < 2) return last;
      const ts = Math.max(Math.round(nowMs), lastTs + 1); // MediaPipe needs increasing timestamps
      lastTs = ts; lastRun = nowMs;
      const r = recognizer.recognizeForVideo(source, ts);
      if (!r.landmarks?.length) { last = null; return null; }
      const g = r.gestures?.[0]?.[0];
      last = { landmarks: r.landmarks[0], gesture: g?.categoryName ?? 'None', score: g?.score ?? 0 };
      return last;
    },
  };
}
