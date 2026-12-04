import { describe, it, expect } from 'vitest';
import { createOnboarding } from '../src/ui/onboarding.js';

describe('createOnboarding', () => {
  it('kroki idą po kolei', () => {
    const o = createOnboarding();
    expect(o.current()).toBe('open_palm');
    expect(o.onEvent('open_palm')).toBe(true);
    expect(o.current()).toBe('fist');
    expect(o.onEvent('fist')).toBe(true);
    expect(o.current()).toBe('pinch_start');
    expect(o.onEvent('pinch_start')).toBe(true);
    expect(o.current()).toBe(null);
  });
  it('zdarzenie spoza bieżącego kroku nie przesuwa', () => {
    const o = createOnboarding();
    expect(o.onEvent('fist')).toBe(false);
    expect(o.current()).toBe('open_palm');
  });
  it('pominięcie kończy wprowadzenie', () => {
    const o = createOnboarding();
    o.skip();
    expect(o.current()).toBe(null);
    expect(o.onEvent('open_palm')).toBe(false);
  });
  it('akcje z menu i chwyt palcem zaliczają kroki', () => {
    const o = createOnboarding();
    expect(o.onEvent('menu:sit')).toBe(true);
    expect(o.onEvent('menu:play_dead')).toBe(true);
    expect(o.onEvent('grab')).toBe(true);
    expect(o.current()).toBe(null);
  });
});
