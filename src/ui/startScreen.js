// "Tap to wake the cat" screen. `onTap` runs inside the tap itself, which iOS
// requires for camera, motion sensors and sound.
export function showStartScreen(uiEl, onTap) {
  const el = document.createElement('div');
  el.className = 'start';
  el.innerHTML = `
    <style>
      .start{position:fixed;inset:0;display:grid;place-items:center;background:radial-gradient(120% 90% at 50% 30%,#3a2d7a,#1d1640);text-align:center;padding:24px}
      .start h1{font:800 34px/1.1 system-ui,-apple-system,sans-serif;margin:0 0 10px}
      .start p{margin:0 0 28px;color:#cfc6ff}
      .start button{font:800 18px system-ui,-apple-system,sans-serif;color:#1d1000;background:#ff9a3d;border:0;border-radius:999px;padding:16px 28px;min-height:52px;box-shadow:0 10px 30px #ff7a1a55}
      .start button:disabled{opacity:.6}
    </style>
    <div>
      <h1>Kot AR</h1>
      <p>Wyceluj telefonem w stół albo podłogę.</p>
      <button id="start" disabled>Ładuję kota…</button>
    </div>`;
  uiEl.append(el);
  const btn = el.querySelector('#start');
  return {
    enable() { btn.disabled = false; btn.textContent = 'Dotknij, aby obudzić kota'; },
    done: new Promise((resolve) => {
      btn.addEventListener('click', () => {
        const result = onTap();
        el.remove();
        resolve(result);
      }, { once: true });
    }),
  };
}
