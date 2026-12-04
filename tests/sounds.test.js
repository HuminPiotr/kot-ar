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
