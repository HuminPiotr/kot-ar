// Cat sounds. Uses /sounds/<name>.mp3 for names listed in `files`, otherwise a small
// WebAudio synth. Never throws: a silent demo is fine, a broken one is not.

const NAMES = ['purr', 'meow', 'meow_angry', 'blip', 'pop'];

export function createSounds(baseUrl = '/sounds', {
  files = [], // names that have a real recording in baseUrl; the rest are synthesized
  AudioContextImpl = globalThis.AudioContext || globalThis.webkitAudioContext,
  fetchImpl = globalThis.fetch?.bind(globalThis),
  navigatorImpl = globalThis.navigator,
} = {}) {
  let ctx = null;
  const buffers = {};

  function safe(fn) { try { return fn(); } catch { return undefined; } }

  async function loadFile(name) {
    if (!fetchImpl || !ctx) return;
    try {
      const r = await fetchImpl(`${baseUrl}/${name}.mp3`);
      if (!r.ok) return;
      const data = await r.arrayBuffer();
      buffers[name] = await ctx.decodeAudioData(data);
    } catch { /* synth fallback */ }
  }

  // --- tiny synth -------------------------------------------------------
  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function tone(type, f0, f1, dur, peak = 0.25, filterHz = 0) {
    const t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    let node = o;
    if (filterHz) { const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = filterHz; f.Q.value = 2; o.connect(f); node = f; }
    node.connect(g); g.connect(ctx.destination);
    env(g, t, 0.02, peak, dur);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function meow(angry) {
    const t = ctx.currentTime, dur = angry ? 0.55 : 0.75;
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth';
    const base = angry ? 620 : 480;
    o.frequency.setValueAtTime(base, t);
    o.frequency.linearRampToValueAtTime(base * 1.6, t + dur * 0.35);
    o.frequency.linearRampToValueAtTime(base * 0.9, t + dur);
    f.type = 'bandpass'; f.Q.value = 3;
    f.frequency.setValueAtTime(700, t);
    f.frequency.linearRampToValueAtTime(angry ? 2200 : 1600, t + dur * 0.4); // "e-ow" vowel sweep
    f.frequency.linearRampToValueAtTime(800, t + dur);
    o.connect(f); f.connect(g); g.connect(ctx.destination);
    env(g, t, 0.06, angry ? 0.35 : 0.28, dur);
    o.start(t); o.stop(t + dur + 0.1);
  }
  function purr() {
    const t = ctx.currentTime, dur = 1.6, n = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) {
      const am = 0.5 + 0.5 * Math.sin((2 * Math.PI * 26 * i) / ctx.sampleRate); // ~26 Hz purr pulse
      d[i] = (Math.random() * 2 - 1) * am * am;
    }
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = buf; f.type = 'lowpass'; f.frequency.value = 260;
    src.connect(f); f.connect(g); g.connect(ctx.destination);
    env(g, t, 0.25, 0.6, dur - 0.25);
    src.start(t);
  }
  const SYNTH = {
    purr,
    meow: () => meow(false),
    meow_angry: () => meow(true),
    blip: () => tone('sine', 880, 1320, 0.12, 0.15),
    pop: () => tone('triangle', 300, 900, 0.18, 0.25),
  };

  return {
    async unlock() {
      // Safari 17+: 'playback' keeps sound on even with the ring/silent switch on silent.
      safe(() => { if (navigatorImpl?.audioSession) navigatorImpl.audioSession.type = 'playback'; });
      if (!AudioContextImpl) return;
      ctx = safe(() => new AudioContextImpl());
      if (!ctx) return;
      try { await ctx.resume(); } catch { /* locked: stay silent */ }
      await Promise.all(NAMES.filter((n) => files.includes(n)).map(loadFile));
    },
    // iOS suspends/interrupts the context after an app switch or a call.
    resume() {
      if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') safe(() => ctx.resume()?.catch?.(() => {}));
    },
    play(name) {
      if (!ctx) return;
      if (ctx.state !== 'running') { this.resume(); if (ctx.state !== 'running') return; }
      safe(() => {
        if (buffers[name]) {
          const s = ctx.createBufferSource(); s.buffer = buffers[name]; s.connect(ctx.destination); s.start();
        } else SYNTH[name]?.();
      });
    },
  };
}
