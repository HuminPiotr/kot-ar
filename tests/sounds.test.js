import { describe, it, expect } from 'vitest';
import { createSounds } from '../src/audio/sounds.js';

// AudioContext whose resume() is refused (silent switch / locked audio on iOS).
class LockedAudioContext {
  constructor() { this.state = 'suspended'; this.currentTime = 0; this.destination = {}; this.sampleRate = 44100; }
  resume() { return Promise.reject(new Error('NotAllowedError')); }
  createGain() { throw new Error('audio is locked'); }
  createOscillator() { throw new Error('audio is locked'); }
  createBuffer() { throw new Error('audio is locked'); }
}

describe('createSounds', () => {
  it('brak dźwięku nie psuje demo', async () => {
    const s = createSounds('/sounds', { AudioContextImpl: LockedAudioContext, fetchImpl: () => Promise.reject(new Error('offline')) });
    await expect(s.unlock()).resolves.toBeUndefined();
    expect(() => s.play('meow')).not.toThrow();
    expect(() => s.play('purr')).not.toThrow();
  });

  it('bez AudioContext w ogóle też nie rzuca', async () => {
    const s = createSounds('/sounds', { AudioContextImpl: undefined });
    await expect(s.unlock()).resolves.toBeUndefined();
    expect(() => s.play('pop')).not.toThrow();
  });
});

// AudioContext that iOS interrupted (call, app switch) after it was running.
class InterruptedAudioContext {
  constructor() { this.state = 'running'; this.resumes = 0; this.currentTime = 0; this.destination = {}; this.sampleRate = 44100; this.created = 0; }
  resume() { this.resumes++; this.state = 'running'; return Promise.resolve(); }
  createOscillator() { this.created++; return { type: '', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, start() {}, stop() {} }; }
  createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
  createBiquadFilter() { return { frequency: { value: 0 }, Q: { value: 0 }, connect() {} }; }
}

describe('przerwany dźwięk na iOS', () => {
  it('play() wznawia przerwany AudioContext', async () => {
    let made;
    const Impl = class extends InterruptedAudioContext { constructor() { super(); made = this; } };
    const s = createSounds('/sounds', { AudioContextImpl: Impl });
    await s.unlock();
    made.state = 'interrupted';
    const before = made.resumes;
    s.play('pop');
    expect(made.resumes).toBe(before + 1);
    s.play('pop');
    expect(made.created).toBeGreaterThan(0);
  });
  it('resume() wznawia kontekst po powrocie do karty', async () => {
    let made;
    const Impl = class extends InterruptedAudioContext { constructor() { super(); made = this; } };
    const s = createSounds('/sounds', { AudioContextImpl: Impl });
    await s.unlock();
    made.state = 'suspended';
    s.resume();
    expect(made.state).toBe('running');
  });
});

describe('dźwięk przy wyciszonym telefonie', () => {
  it('unlock ustawia audioSession na playback', async () => {
    const nav = { audioSession: { type: 'auto' } };
    const s = createSounds('/sounds', { AudioContextImpl: InterruptedAudioContext, navigatorImpl: nav });
    await s.unlock();
    expect(nav.audioSession.type).toBe('playback');
  });
});
