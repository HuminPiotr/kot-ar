// Plays the cat's clips with cross-fades; one-shot clips can hand over to the next.
import * as THREE from 'three';

export function createCatAnimator(root, clips) {
  const mixer = new THREE.AnimationMixer(root);
  const byName = Object.fromEntries(clips.map((c) => [c.name, c]));
  let current = null, then = null;

  mixer.addEventListener('finished', (e) => {
    if (e.action === current && then) { const next = then; then = null; play(next, { loop: true }); }
  });

  function play(name, { loop = false, fade = 0.25, then: next, startAt = 0 } = {}) {
    const clip = byName[name];
    if (!clip) return;
    const a = mixer.clipAction(clip);
    a.reset();
    a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    a.clampWhenFinished = !loop;
    a.time = clip.duration * startAt;
    if (current && current !== a) a.crossFadeFrom(current, fade, false);
    a.play();
    current = a;
    then = next ?? null;
  }

  return {
    play,
    update: (dt) => mixer.update(dt),
    duration: (name) => byName[name]?.duration ?? 0,
    current: () => current?.getClip().name ?? null,
  };
}
