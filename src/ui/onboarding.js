// Three short hints for first-time users; each step also accepts its touch twin.
const ACCEPTS = {
  open_palm: ['open_palm', 'menu:sit'],
  fist: ['fist', 'menu:play_dead'],
  pinch_start: ['pinch_start', 'grab'],
};

export function createOnboarding(steps = ['open_palm', 'fist', 'pinch_start']) {
  let i = 0, skipped = false;
  return {
    current: () => (skipped || i >= steps.length ? null : steps[i]),
    onEvent(type) {
      const step = this.current();
      if (!step || !(ACCEPTS[step] ?? [step]).includes(type)) return false;
      i++;
      return true;
    },
    skip() { skipped = true; },
  };
}

const HINTS = {
  open_palm: { text: 'Pokaż kotu otwartą dłoń', icon: '<path d="M8 13V5.5a1.5 1.5 0 013 0V12m0-7.5v-1a1.5 1.5 0 013 0V12m0-7a1.5 1.5 0 013 0v7m0-4.5a1.5 1.5 0 013 0V15a7 7 0 01-7 7h-1.2a6 6 0 01-4.4-1.9L3.6 15.6a1.6 1.6 0 012.3-2.2L8 15"/>' },
  fist: { text: 'Zaciśnij pięść – „bang!”', icon: '<path d="M7 9.5V8a1.8 1.8 0 013.6 0v1M10.6 9V7.5a1.8 1.8 0 013.6 0V9m0 0V8a1.8 1.8 0 013.6 0v4.5a7.5 7.5 0 01-7.5 7.5h-.7A5.6 5.6 0 014 14.4V12a1.8 1.8 0 013-1.3"/>' },
  pinch_start: { text: 'Złap kota w dwa palce i przenieś', icon: '<path d="M9 14l-2.2-2.2a1.6 1.6 0 012.3-2.3L11 11.4V4.5a1.5 1.5 0 013 0V10m0-1a1.5 1.5 0 013 0v1m0 0a1.5 1.5 0 013 0v5a7 7 0 01-7 7h-.5a6 6 0 01-4.3-1.8L5 17.5"/><circle cx="6" cy="5" r="2.2"/>' },
};

// Renders the current hint; call refresh() after onEvent/skip.
export function renderOnboarding(uiEl, ob) {
  const el = document.createElement('div');
  el.innerHTML = `
    <style>
      .ob{position:fixed;left:14px;right:14px;margin:0 auto;width:fit-content;top:calc(18px + env(safe-area-inset-top));display:flex;align-items:center;gap:12px;background:#fffffff2;color:#1d1640;border-radius:20px;padding:10px 12px 10px 14px;box-shadow:0 10px 30px #0004;font:700 16px system-ui,-apple-system,sans-serif;max-width:calc(100vw - 28px);transition:opacity .3s}
      .ob svg{width:34px;height:34px;flex:none;fill:none;stroke:#ff7a1a;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;animation:ob-wiggle 1.4s ease-in-out infinite}
      .ob button{border:0;background:none;color:#6c4cf5;font:700 14px system-ui,-apple-system,sans-serif;min-height:40px;padding:0 6px}
      @keyframes ob-wiggle{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(8deg)}}
      @media (prefers-reduced-motion:reduce){.ob svg{animation:none}}
    </style>
    <div class="ob" role="status"><svg viewBox="0 0 24 24" aria-hidden="true"></svg><span></span><button type="button">Pomiń</button></div>`;
  uiEl.append(el);
  const box = el.querySelector('.ob'), svg = el.querySelector('svg'), text = el.querySelector('span');
  el.querySelector('button').addEventListener('click', () => { ob.skip(); refresh(); });
  function refresh() {
    const step = ob.current();
    if (!step) { box.style.opacity = '0'; setTimeout(() => el.remove(), 300); return; }
    svg.innerHTML = HINTS[step].icon;
    text.textContent = HINTS[step].text;
  }
  refresh();
  return { refresh };
}
