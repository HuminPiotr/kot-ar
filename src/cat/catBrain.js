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
const GUIDE_LEGS = 3; // "come with me": walk, turn, call – three times
const walkTo = (mode, pace = 'walk') => [look('none'), { type: 'walk', mode, pace }, play(pace === 'run' ? 'run' : 'walk', true)];

export function createCatBrain(nowMs, { durations = DEFAULT_DURATIONS, sleepAfterMs = SLEEP_AFTER_MS } = {}) {
  const dur = (clip) => (durations[clip] ?? 1) * 1000;
  let lastInput = nowMs;
  let busyUntil = Infinity; // when the current one-shot clip hands back to idle
  let lying = false;        // playing dead: keep the head still
  let leg = 0, waiting = false; // guiding: current leg, turned round and calling

  const brain = {
    state: 'hidden',
    toTreasure: false, // set by the app: guiding leads to the hidden treasure (no leg limit)
    reward: false,     // set by the app: the end of ordinary guiding shows the chest (plan B)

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
      if (input.type === 'reset') { // "place again": hide, ready for a new appear
        brain.state = 'hidden'; busyUntil = Infinity; lying = false; waiting = false;
        return [{ type: 'stop' }];
      }
      if (input.type === 'grab' || input.type === 'tap_cat' || input.type === 'menu' || GESTURE_TRICK[input.type]) lying = false;

      const walking = s === 'guiding' || s === 'following';
      if (input.type === 'grab') {
        if (s === 'carried') return [];
        brain.state = 'carried';
        busyUntil = Infinity;
        return [...(walking ? [{ type: 'stop' }] : []), { type: 'carry', on: true }, play('hit', false, 'idle'), sound('meow_angry')];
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

      if (s === 'guiding') {
        if (input.type === 'arrived') {
          if (input.final) { // beside the treasure: sit, meow, show it
            brain._settle(now);
            return [{ type: 'face', target: 'camera' }, play('sit', false, 'idle'), sound('meow'), look('camera'), { type: 'reveal' }];
          }
          waiting = true;
          return [{ type: 'face', target: 'camera' }, play('call', false, 'idle'), sound('meow'), look('camera')];
        }
        if (input.type === 'near') {
          if (!waiting) return [];
          waiting = false;
          if (leg >= GUIDE_LEGS && !brain.toTreasure) return [...brain._settle(now), ...(brain.reward ? [{ type: 'reveal' }] : [])];
          leg++;
          return walkTo('guide');
        }
        if (input.type === 'far' || input.type === 'thumb_up' || (input.type === 'menu' && input.action === 'come')) return [];
      }
      if (s === 'following') {
        if (input.type === 'arrived') return [{ type: 'face', target: 'camera' }, ...brain._settle(now)];
        if (input.type === 'far' || input.type === 'near') return [];
      }
      if (input.type === 'arrived' || input.type === 'near') return [];

      // Start walking: "come with me" (👍 / menu) or the person walked away.
      const come = input.type === 'thumb_up' || (input.type === 'menu' && input.action === 'come');
      if ((come || input.type === 'far') && s !== 'appearing' && !walking) {
        lying = false;
        busyUntil = Infinity;
        if (come) { brain.state = 'guiding'; leg = 1; waiting = false; return walkTo('guide'); }
        brain.state = 'following';
        return walkTo('follow', input.run ? 'run' : 'walk');
      }
      if (input.type === 'far') return [];

      // Any other trick or gesture interrupts walking.
      const stop = walking && (GESTURE_TRICK[input.type] || input.type === 'menu' || input.type === 'tap_cat') ? [{ type: 'stop' }] : [];
      if (stop.length) brain.state = 'idle';
      const rest = brain._normal(input, now, brain.state);
      return stop.length ? [...stop, ...rest] : rest;
    },

    _normal(input, now, s) {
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
      if (input.type === 'tap_cat') {
        if (s === 'trick') { brain.state = 'idle'; busyUntil = Infinity; }
        return [play('idle_alt', false, 'idle'), sound('purr'), look('camera')];
      }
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

    // Sit down facing you and purr (end of guiding / following).
    _settle(now) {
      brain.state = 'trick';
      busyUntil = now + dur('sit');
      return [play('sit', false, 'idle'), sound('purr'), look('camera')];
    },

    _sleep() {
      brain.state = 'sleeping';
      busyUntil = Infinity;
      return [play('sleep', true), look('none')];
    },
  };
  return brain;
}
