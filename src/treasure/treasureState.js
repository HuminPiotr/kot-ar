// The hidden treasure's life: none → hidden (spot known) → shown (chest out) →
// open (key hovering) → taken. Pure; the scene follows it.
export function createTreasureState() {
  const t = {
    phase: 'none',
    spot: null,
    hide(spot) { t.phase = 'hidden'; t.spot = { x: spot.x, z: spot.z }; },
    reveal() { if (t.phase === 'none' || t.phase === 'hidden' || t.phase === 'taken') t.phase = 'shown'; },
    // Camera within 2 cat heights of the shown chest opens it.
    approach(distH) { if (t.phase !== 'shown' || distH >= 2) return false; t.phase = 'open'; return true; },
    tapChest() { if (t.phase !== 'shown') return false; t.phase = 'open'; return true; },
    take() { if (t.phase !== 'open') return false; t.phase = 'taken'; return true; },
  };
  return t;
}
