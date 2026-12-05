import { describe, it, expect } from 'vitest';
import { createTreasureState } from '../src/treasure/treasureState.js';

describe('createTreasureState', () => {
  it('ukryj → pokaż → podejdź (< 2h) otwiera → weź raz', () => {
    const t = createTreasureState();
    expect(t.phase).toBe('none');
    t.hide({ x: 1, z: -2 });
    expect(t.phase).toBe('hidden'); expect(t.spot).toEqual({ x: 1, z: -2 });
    expect(t.approach(1)).toBe(false); // nie otwiera, zanim się pokaże
    t.reveal();
    expect(t.phase).toBe('shown');
    expect(t.approach(2.5)).toBe(false);
    expect(t.approach(1.5)).toBe(true);
    expect(t.phase).toBe('open');
    expect(t.take()).toBe(true);
    expect(t.phase).toBe('taken');
    expect(t.take()).toBe(false);
  });
  it('stuknięcie w pokazaną skrzynię ją otwiera; weź przed otwarciem – nie', () => {
    const t = createTreasureState();
    t.reveal();
    expect(t.take()).toBe(false);
    expect(t.tapChest()).toBe(true);
    expect(t.phase).toBe('open');
    expect(t.tapChest()).toBe(false);
  });
  it('ponowne ukrycie po znalezieniu zaczyna od nowa', () => {
    const t = createTreasureState();
    t.hide({ x: 0, z: -1 }); t.reveal(); t.tapChest(); t.take();
    t.hide({ x: 2, z: -3 });
    expect(t.phase).toBe('hidden'); expect(t.spot).toEqual({ x: 2, z: -3 });
  });
  it('plan B: reveal bez ukrycia działa', () => {
    const t = createTreasureState();
    t.reveal();
    expect(t.phase).toBe('shown');
  });
});
