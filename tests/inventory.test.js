import { describe, it, expect } from 'vitest';

function fakeDom() {
  const el = (tag) => {
    const e = { tagName: tag, children: [], dataset: {}, hidden: false, className: '', style: {},
      append(...c) { e.children.push(...c); }, setAttribute() {}, animate() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 48, height: 48 }) };
    return e;
  };
  globalThis.document = { createElement: el };
  return el('div');
}

describe('createInventory', () => {
  it('ten sam przedmiot drugi raz nie zajmuje kolejnego miejsca', async () => {
    const ui = fakeDom();
    const { createInventory } = await import('../src/ui/inventory.js');
    const inv = createInventory(ui);
    const key = { id: 'key', img: '/k.png', label: 'Klucz' };
    expect(inv.add(key)).toBe(true);
    expect(inv.add(key)).toBe(true);
    expect(inv.add(key)).toBe(true);
    expect(inv.add(key)).toBe(true); // after 3 rehearsals the pitch key still flies in
    expect(inv.items.length).toBe(1);
  });
});
