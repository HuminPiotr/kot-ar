// Inventory bar: 3 slots, bottom-left, shown from the first item. An item flies in
// from a screen point (where it was taken) to its slot.
export function createInventory(uiEl, { slots = 3 } = {}) {
  const bar = document.createElement('div');
  bar.className = 'inventory';
  bar.setAttribute('aria-label', 'Ekwipunek');
  bar.hidden = true;
  for (let i = 0; i < slots; i++) bar.append(Object.assign(document.createElement('div'), { className: 'inv-slot' }));
  uiEl.append(bar);
  const items = [];

  return {
    items,
    add(item, fromPx = null) {
      const slot = bar.children[items.length];
      if (!slot) return false;
      items.push(item);
      bar.hidden = false;
      const img = Object.assign(document.createElement('img'), { src: item.img, alt: item.label });
      slot.dataset.item = item.id;
      slot.title = item.label;
      slot.append(img);
      if (fromPx) { // fly from where it was taken
        const r = slot.getBoundingClientRect();
        const dx = fromPx.x - (r.left + r.width / 2), dy = fromPx.y - (r.top + r.height / 2);
        img.animate([
          { transform: `translate(${dx}px, ${dy}px) scale(2.2)`, opacity: 0.4 },
          { transform: 'translate(0, 0) scale(1.25)', opacity: 1, offset: 0.85 },
          { transform: 'translate(0, 0) scale(1)', opacity: 1 },
        ], { duration: 700, easing: 'cubic-bezier(.2,.8,.2,1)' });
        slot.animate([{ boxShadow: '0 0 0 0 #ffd27a' }, { boxShadow: '0 0 0 8px #ffd27a00' }], { duration: 600, delay: 600 });
      }
      return true;
    },
  };
}
