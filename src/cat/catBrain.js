// The cat's behaviour: inputs (gestures, touch, physics) -> actions
// (animation clips, sounds, gaze, carrying). Pure logic, time from caller.
import { SLEEP_AFTER_MS } from '../config.js';

// Clip lengths in seconds of the Vuena cat; overridable for other pets.
const DEFAULT_DURATIONS = { jump: 1.33, sit: 2, call: 1.6, hit: 0.6, death: 1.33, sleep: 3, idle: 2, idle_alt: 2.4 };

const play = (clip, loop = false, then) => (then ? { type: 'play', clip, loop, then } : { type: 'play', clip, loop });
const sound = (name) => ({ type: 'sound', name });
const look = (target) => ({ type: 'look', target });

const TRICKS = {
  sit: () => [play('sit', false, 'idle'), sound('blip'), look('camera')],
  play_dead: () => [play('death'), sound('blip'), look('none')], // lying still: no head tracking
  meow: () => [play('call', false, 'idle'), sound('meow'), look('camera')],
};
const GESTURE_TRICK = { open_palm: 'sit', fist: 'play_dead', wave: 'meow' };

export function createCatBrain(nowMs, { durations = DEFAULT_DURATIONS, sleepAfterMs = SLEEP_AFTER_MS } = {}) {
  const dur = (clip) => (durations[clip] ?? 1) * 1000;
  let lastInput = nowMs;
  let busyUntil = Infinity; // when the current one-shot clip hands back to idle
  let lying = false;        // playing dead: keep the head still

  const brain = {
    state: 'hidden',

    handle(input, now) {
      const s = brain.state;
      if (s === 'hidden') {
        if (input.type !== 'appear') return [];
        brain.state = 'appearing';
        lastInput = now;
        busyUntil = now + dur('jump');
        return [play('jump', false, 'idle'), sound('pop'), look('camera')];
      }

      lastInput = now;
      if (input.type === 'grab' || input.type === 'tap_cat' || input.type === 'menu' || GESTURE_TRICK[input.type]) lying = false;

      if (input.type === 'grab') {
        if (s === 'carried') return [];
        brain.state = 'carried';
        busyUntil = Infinity;
        return [{ type: 'carry', on: true }, play('hit', false, 'idle'), sound('meow_angry')];
      }
      if (s === 'carried') {
        if (input.type === 'release' || input.type === 'pinch_end') {
          brain.state = 'falling';
          return [{ type: 'carry', on: false }];
        }
        return [];
      }
      if (s === 'falling') {
        if (input.type !== 'landed') return [];
        brain.state = 'idle';
        busyUntil = Infinity;
        return [play('jump', false, 'idle'), sound('purr')];
      }

      if (input.type === 'hand_enter') return s === 'sleeping' || lying ? [] : [look('hand')];
      if (input.type === 'hand_leave') return s === 'sleeping' || lying ? [] : [look('camera')];

      const trick = input.type === 'menu' ? input.action : GESTURE_TRICK[input.type];

      if (s === 'sleeping') {
        if (input.type === 'wave' || input.type === 'tap_cat') {
          brain.state = 'idle';
          return [play('idle', true), look('camera'), sound('purr')];
        }
        // A menu button is a deliberate request: wake up and do the trick.
        if (input.type === 'menu' && TRICKS[trick]) {
          brain.state = 'trick';
          busyUntil = trick === 'play_dead' ? Infinity : now + dur(trick === 'sit' ? 'sit' : 'call');
          return [look('camera'), ...TRICKS[trick]()];
        }
        return [];
      }

      if (trick === 'sleep') return brain._sleep();
      if (trick && TRICKS[trick]) {
        if (s === 'appearing') return [];
        brain.state = 'trick';
        busyUntil = trick === 'play_dead' ? Infinity : now + dur(trick === 'sit' ? 'sit' : 'call');
        lying = trick === 'play_dead';
        return TRICKS[trick]();
      }
      if (input.type === 'tap_cat') return [play('idle_alt', false, 'idle'), sound('purr')];
      return [];
    },

    tick(now) {
      const s = brain.state;
      if ((s === 'appearing' || s === 'trick') && now >= busyUntil) {
        brain.state = 'idle';
        busyUntil = Infinity;
      }
      if ((brain.state === 'idle' || brain.state === 'trick') && now - lastInput >= sleepAfterMs) {
        return brain._sleep();
      }
      return [];
    },

    _sleep() {
      brain.state = 'sleeping';
      busyUntil = Infinity;
      return [play('sleep', true), look('none')];
    },
  };
  return brain;
}
