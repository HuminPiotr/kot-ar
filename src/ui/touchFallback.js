// Touch controls that work without hand tracking: drag the cat to carry it,
// tap it to pet it, and a small corner menu with every trick.
const ACTIONS = [
  ['sit', 'Siad'], ['play_dead', 'Padnij'], ['meow', 'Miau'], ['come', 'Chodź'], ['sleep', 'Śpij'],
];

export function createTouchFallback(uiEl, { isOnCat, onMenu, onDragStart, onDragMove, onDragEnd, onTapCat, extraActions = [] }) {
  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <style>
      .tf-btn{position:fixed;right:calc(14px + env(safe-area-inset-right));bottom:calc(14px + env(safe-area-inset-bottom));width:52px;height:52px;border-radius:50%;border:0;background:#1d1640aa;color:#fff;display:grid;place-items:center;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
      .tf-btn svg{width:26px;height:26px}
      .tf-menu{position:fixed;right:calc(14px + env(safe-area-inset-right));bottom:calc(76px + env(safe-area-inset-bottom));display:none;flex-direction:column;gap:8px}
      .tf-menu.open{display:flex}
      .tf-menu button{min-height:46px;min-width:120px;border:0;border-radius:14px;background:#fffffff0;color:#1d1640;font:700 16px system-ui,-apple-system,sans-serif;box-shadow:0 6px 20px #0003}
    </style>
    <button class="tf-btn" id="menu-toggle" aria-label="Sztuczki">
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="6" cy="9" r="2.2"/><circle cx="10" cy="5.5" r="2.2"/><circle cx="14" cy="5.5" r="2.2"/><circle cx="18" cy="9" r="2.2"/><path d="M12 11c-3.3 0-6 3.4-6 6 0 1.7 1.3 2.6 3 2.6 1.2 0 2-.6 3-.6s1.8.6 3 .6c1.7 0 3-.9 3-2.6 0-2.6-2.7-6-6-6z"/></svg>
    </button>
    <div class="tf-menu" role="menu">
      ${[...ACTIONS, ...extraActions].map(([a, l]) => `<button role="menuitem" data-action="${a}">${l}</button>`).join('')}
    </div>`;
  uiEl.append(wrap);
  const menu = wrap.querySelector('.tf-menu');
  wrap.querySelector('#menu-toggle').addEventListener('click', () => menu.classList.toggle('open'));
  menu.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    menu.classList.remove('open');
    onMenu(b.dataset.action);
  });

  // Drag / tap on the cat (anywhere outside the UI controls).
  let down = null, dragging = false;
  addEventListener('pointerdown', (e) => {
    if (e.target.closest?.('.tf-btn, .tf-menu, button')) return;
    const p = { x: e.clientX, y: e.clientY };
    if (!isOnCat(p)) return;
    down = p; dragging = false;
  });
  addEventListener('pointermove', (e) => {
    if (!down) return;
    const p = { x: e.clientX, y: e.clientY };
    if (!dragging && Math.hypot(p.x - down.x, p.y - down.y) > 8) { dragging = true; onDragStart(p); }
    if (dragging) onDragMove(p);
  });
  const up = () => {
    if (!down) return;
    if (dragging) onDragEnd(); else onTapCat();
    down = null; dragging = false;
  };
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
}
