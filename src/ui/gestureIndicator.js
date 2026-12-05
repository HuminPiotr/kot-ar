// Small pill showing the last recognised gesture (for testing; `?pokaz` hides it).
const LABELS = {
  hand_enter: 'dłoń w kadrze', hand_leave: 'brak dłoni', open_palm: 'otwarta dłoń', fist: 'pięść', thumb_up: 'kciuk w górę',
  wave: 'machanie', pinch_start: 'chwyt', pinch_end: 'puszczenie',
};

export function createGestureIndicator(uiEl, { hidden = new URLSearchParams(location.search).has('pokaz') } = {}) {
  if (hidden) return { show() {} };
  const el = document.createElement('div');
  el.setAttribute('style', 'position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));transform:translateX(-50%);background:#1d1640cc;color:#fff;border-radius:999px;padding:6px 14px;font:600 14px system-ui,-apple-system,sans-serif;opacity:0;transition:opacity .2s;pointer-events:none');
  uiEl.append(el);
  let timer;
  return {
    show(type) {
      if (!LABELS[type]) return;
      el.textContent = `● ${LABELS[type]}`;
      el.style.opacity = '1';
      clearTimeout(timer);
      timer = setTimeout(() => { el.style.opacity = '0'; }, 1500);
    },
  };
}
