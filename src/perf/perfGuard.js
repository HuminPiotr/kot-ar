// Watches frame rate; says when the phone is too slow for hand tracking.
import { PERF } from '../config.js';

export function createPerfGuard({ minFps = PERF.minFps, windowMs = PERF.windowMs } = {}) {
  let stamps = [];
  return {
    frame(now) {
      stamps.push(now);
      const from = now - windowMs;
      while (stamps.length && stamps[0] < from) stamps.shift();
    },
    fps() {
      if (stamps.length < 2) return 0;
      const span = stamps[stamps.length - 1] - stamps[0];
      return span > 0 ? ((stamps.length - 1) * 1000) / span : 0;
    },
    shouldDegrade() {
      if (stamps.length < 2) return false;
      const span = stamps[stamps.length - 1] - stamps[0];
      return span >= windowMs * 0.95 && this.fps() < minFps;
    },
  };
}
