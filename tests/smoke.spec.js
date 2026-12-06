import { test, expect, devices } from '@playwright/test';

// Fraction of non-transparent pixels on the scene canvas.
export async function catPixelRatio(page) {
  return page.evaluate(() => {
    const c = document.querySelector('#scene');
    const tmp = document.createElement('canvas');
    tmp.width = c.width; tmp.height = c.height;
    const g = tmp.getContext('2d');
    g.drawImage(c, 0, 0);
    const d = g.getImageData(0, 0, tmp.width, tmp.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 10) n++;
    return n / (d.length / 4);
  });
}

export async function start(page) {
  await page.waitForFunction(() => window.__kot?.ready === true, null, { timeout: 30000 });
  await page.click('#start');
  await page.waitForFunction(() => window.__kot?.mode && window.__kot.frames > 5, null, { timeout: 20000 });
  await page.waitForFunction(() => window.__kot.state === 'idle', null, { timeout: 15000 }); // entrance done
}

test('strona się ładuje i rysuje kota', async ({ page }) => {
  await page.goto('/');
  await start(page);
  expect(await catPixelRatio(page)).toBeGreaterThan(0.02);
});

test('po dotknięciu startu kot pojawia się nad kamerą', async ({ page }) => {
  await page.goto('/');
  await start(page);
  expect(await page.evaluate(() => window.__kot.mode)).toBe('camera');
  expect(await page.evaluate(() => !document.querySelector('#cam').paused)).toBe(true);
  expect(await page.evaluate(() => window.__kot.state)).toBe('idle');
});

test('odmowa kamery → tryb bez kamery', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('denied', 'NotAllowedError'));
  });
  await page.goto('/');
  await start(page);
  expect(await page.evaluate(() => window.__kot.mode)).toBe('nocamera');
  expect(await catPixelRatio(page)).toBeGreaterThan(0.02);
  expect(errors).toEqual([]);
});

test('powrót do karty wznawia obraz', async ({ page }) => {
  await page.goto('/');
  await start(page);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    document.querySelector('#cam').pause();
  });
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForFunction(() => !document.querySelector('#cam').paused, null, { timeout: 10000 });
  const f1 = await page.evaluate(() => window.__kot.frames);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.__kot.frames)).toBeGreaterThan(f1);
});

test('tracker startuje bez błędów', async ({ page }) => {
  await page.goto('/');
  await start(page);
  await page.waitForFunction(() => window.__kot.handTracker === 'ready', null, { timeout: 30000 });
  expect(await page.evaluate(() => window.__kot.handTracker)).toBe('ready');
});

test('mózg steruje kotem', async ({ page }) => {
  await page.goto('/?test');
  await start(page);
  await page.evaluate(() => window.__kot.inject({ type: 'open_palm' }));
  expect(await page.evaluate(() => window.__kot.state)).toBe('trick');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__kot.clip)).toBe('sit');
  await page.waitForTimeout(2500);
  // grab, move, release -> lands back in idle
  await page.evaluate(() => window.__kot.inject({ type: 'grab' }));
  expect(await page.evaluate(() => window.__kot.state)).toBe('carried');
  await page.evaluate(() => window.__kot.inject({ type: 'pinch_move', point: { x: 0.6, y: 0.0 } }));
  // headless renders ~4 fps: wait for the spring instead of a fixed time
  await page.waitForFunction(() => window.__kot.catHeight > 0.02, null, { timeout: 5000 });
  await page.evaluate(() => window.__kot.inject({ type: 'release' }));
  await page.waitForFunction(() => window.__kot.state === 'idle', null, { timeout: 5000 });
});

test('menu dotykowe wywołuje sztuczki', async ({ page }) => {
  await page.goto('/');
  await start(page);
  await page.click('#menu-toggle');
  await page.click('[data-action="play_dead"]');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__kot.clip)).toBe('death');
});

test('przeciągnięcie kota palcem', async ({ page }) => {
  await page.goto('/');
  await start(page);
  const r = await page.evaluate(() => window.__kot.catScreenRect);
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx - 20, cy - 60, { steps: 5 });
  expect(await page.evaluate(() => window.__kot.state)).toBe('carried');
  await page.mouse.move(cx - 40, cy - 100, { steps: 5 });
  await page.mouse.up();
  await page.waitForFunction(() => window.__kot.state === 'idle', null, { timeout: 5000 });
});

test('wolny telefon przechodzi w tryb dotykowy', async ({ page }) => {
  await page.goto('/?test');
  await start(page);
  await page.evaluate(() => window.__kot.simulateFps(15, 3500));
  await page.waitForFunction(() => window.__kot.mode === 'touch', null, { timeout: 5000 });
  expect(await page.evaluate(() => window.__kot.handTracker)).toBe('off');
});

test('przejście w tryb dotykowy w trakcie niesienia upuszcza kota', async ({ page }) => {
  await page.goto('/?test');
  await start(page);
  await page.evaluate(() => window.__kot.inject({ type: 'grab' }));
  expect(await page.evaluate(() => window.__kot.state)).toBe('carried');
  await page.evaluate(() => window.__kot.simulateFps(15, 3500));
  await page.waitForFunction(() => window.__kot.mode === 'touch', null, { timeout: 5000 });
  await page.waitForFunction(() => window.__kot.state === 'idle', null, { timeout: 5000 });
});

test('wyjście z karty w trakcie niesienia upuszcza kota', async ({ page }) => {
  await page.goto('/?test');
  await start(page);
  await page.evaluate(() => window.__kot.inject({ type: 'grab' }));
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
  });
  expect(await page.evaluate(() => window.__kot.state)).not.toBe('carried');
});

test('kamera nie wraca po przełączeniu → tryb bez kamery', async ({ page }) => {
  await page.goto('/');
  await start(page);
  await page.evaluate(() => {
    document.querySelector('#cam').srcObject.getTracks().forEach((t) => t.stop());
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('busy', 'NotReadableError'));
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForFunction(() => window.__kot.mode === 'nocamera', null, { timeout: 5000 });
  expect(await page.evaluate(() => document.body.classList.contains('nocamera'))).toBe(true);
  expect(await page.evaluate(() => window.__kot.handTracker)).toBe('off');
});

test('brak modelu dłoni → tryb dotykowy z komunikatem', async ({ page }) => {
  await page.route('**/gesture_recognizer.task', (r) => r.fulfill({ status: 404, body: '' }));
  await page.goto('/');
  await start(page);
  await page.waitForFunction(() => window.__kot.mode === 'touch', null, { timeout: 30000 });
  await expect(page.getByText('Tryb dotykowy')).toBeVisible();
});

test('bez wsparcia SLAM wraca do etapu 1', async ({ page }) => {
  await page.goto('/');
  await start(page);
  expect(await page.evaluate(() => window.__kot.slam)).toBe('unsupported');
  expect(await page.evaluate(() => window.__kot.mode)).not.toBe('slam');
  expect(await catPixelRatio(page)).toBeGreaterThan(0.02);
});

test('?prosty wymusza wersję z pierwszego etapu', async ({ page }) => {
  await page.goto('/?prosty');
  await start(page);
  expect(await page.evaluate(() => window.__kot.slam)).toBe('skipped');
  expect(await page.evaluate(() => window.__kot.mode)).toBe('camera');
});

test('„Chodź” z menu: kot odchodzi, odwraca się i woła', async ({ page }) => {
  await page.goto('/?test');
  await start(page);
  const before = await page.evaluate(() => window.__kot.catScreenRect);
  await page.click('#menu-toggle');
  await page.click('[data-action="come"]');
  expect(await page.evaluate(() => window.__kot.state)).toBe('guiding');
  await page.waitForFunction(() => window.__kot.clip === 'walk', null, { timeout: 3000 });
  // headless swiftshader renders ~4 fps (dt capped at 50 ms), so walking is slow here
  await page.waitForFunction(() => window.__kot.clip === 'call', null, { timeout: 30000 });
  const after = await page.evaluate(() => window.__kot.catScreenRect);
  // stage 1 can't see you follow: the cat walks across the view and keeps its size
  expect(Math.abs((after.x + after.w / 2) - (before.x + before.w / 2))).toBeGreaterThan(30);
  expect(after.h).toBeGreaterThan(before.h * 0.85);
});

test('napis ładowania, dopóki rozpoznawanie dłoni się nie wczyta', async ({ page }) => {
  await page.route('**/gesture_recognizer.task', async (r) => { await new Promise((res) => setTimeout(res, 3000)); await r.continue(); });
  await page.goto('/');
  await start(page);
  await expect(page.getByText('Ładuję rozpoznawanie dłoni')).toBeVisible();
  await page.waitForFunction(() => window.__kot.handTracker === 'ready', null, { timeout: 30000 });
  await expect(page.getByText('Ładuję rozpoznawanie dłoni')).toHaveCount(0);
});

test('dźwięki syntetyczne (wybór użytkownika) – bez plików z nagraniami', async ({ page }) => {
  const files = [];
  page.on('request', (r) => { if (r.url().includes('/sounds/')) files.push(r.url()); });
  await page.goto('/');
  await start(page);
  await page.waitForTimeout(1000);
  expect(files).toEqual([]);
});

test('„Uruchamiam kamerę…”, dopóki kamera nie ruszy', async ({ page }) => {
  await page.addInitScript(() => {
    const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = (c) => new Promise((res) => setTimeout(() => res(orig(c)), 2500));
  });
  await page.goto('/');
  await page.waitForFunction(() => window.__kot?.ready === true, null, { timeout: 30000 });
  await page.click('#start');
  await expect(page.getByText('Uruchamiam kamerę')).toBeVisible();
  await page.waitForFunction(() => window.__kot.frames > 5 && window.__kot.state === 'idle', null, { timeout: 30000 });
  await expect(page.getByText('Uruchamiam kamerę')).toHaveCount(0);
});

test.describe('iPhone (emulacja): pełny AR', () => {
  const { defaultBrowserType, ...iphone } = devices['iPhone 13']; // eslint-disable-line no-unused-vars
  test.use(iphone);

  test('kot pojawia się dopiero po stuknięciu', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => window.__kot?.ready === true, null, { timeout: 30000 });
    await page.click('#start');
    await page.waitForFunction(() => window.__kot.mode === 'slam' && window.__kot.aim === 'floor', null, { timeout: 30000 });
    await page.waitForTimeout(3000);
    expect(await page.evaluate(() => window.__kot.state)).toBe('hidden');
    await page.touchscreen.tap(195, 500);
    await page.waitForFunction(() => window.__kot.state !== 'hidden', null, { timeout: 5000 });
  });

  test('prezenter ukrywa skarb (menu → Ukryj skarb → stuknięcie)', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => window.__kot?.ready === true, null, { timeout: 30000 });
    await page.click('#start');
    await page.waitForFunction(() => window.__kot.mode === 'slam' && window.__kot.aim === 'floor', null, { timeout: 30000 });
    await page.touchscreen.tap(195, 500);
    await page.waitForFunction(() => window.__kot.state === 'idle', null, { timeout: 15000 });
    await page.click('#menu-toggle');
    await page.click('[data-action="hide"]');
    await expect(page.getByText('Wskaż kryjówkę')).toBeVisible();
    await page.waitForFunction(() => window.__kot.aim === 'floor', null, { timeout: 10000 });
    // anywhere but the cat (it fills much of the emulated screen): the treasure goes into the ring
    const free = await page.evaluate(() => {
      const r = window.__kot.catScreenRect, m = 0.2;
      const pts = [[195, 30], [20, 330], [370, 330], [20, 60], [370, 60], [195, 640]];
      return pts.find(([x, y]) => !(x >= r.x - r.w * m && x <= r.x + r.w * (1 + m) && y >= r.y - r.h * m && y <= r.y + r.h * (1 + m))
        && !document.elementFromPoint(x, y)?.closest('button, [data-action]')) || [195, 30];
    });
    await page.touchscreen.tap(free[0], free[1]);
    await page.waitForFunction(() => window.__kot.treasure === 'hidden', null, { timeout: 5000 });
    await expect(page.getByText('Skarb ukryty')).toBeVisible();
    expect(await page.evaluate(() => window.__kot.state)).not.toBe('hidden'); // the cat stays
  });

  test('kciuk w górę: kot prowadzi do ukrytego skarbu i go odsłania', async ({ page }) => {
    await page.goto('/?test');
    await page.waitForFunction(() => window.__kot?.ready === true, null, { timeout: 30000 });
    await page.click('#start');
    await page.waitForFunction(() => window.__kot.mode === 'slam' && window.__kot.aim === 'floor', null, { timeout: 30000 });
    await page.touchscreen.tap(195, 500);
    await page.waitForFunction(() => window.__kot.state === 'idle', null, { timeout: 15000 });
    await page.evaluate(() => { window.__kot.speed = 5; window.__kot.hideAt({ x: 2.2, z: -2.6 }); });
    await page.waitForFunction(() => window.__kot.treasure === 'hidden', null, { timeout: 5000 });
    const d0 = await page.evaluate(() => window.__kot.spotDist);
    await page.evaluate(() => window.__kot.inject({ type: 'thumb_up' }));
    let closest = d0;
    for (let i = 0; i < 30 && (await page.evaluate(() => window.__kot.treasure)) !== 'shown'; i++) {
      await page.waitForTimeout(1500);
      const d = await page.evaluate(() => window.__kot.spotDist);
      if (d != null) closest = Math.min(closest, d);
      await page.evaluate(() => window.__kot.inject({ type: 'near' })); // the emulated camera doesn't walk
    }
    expect(await page.evaluate(() => window.__kot.treasure)).toBe('shown');
    expect(closest).toBeLessThan(d0 * 0.8); // it walked towards the hiding spot
  });

  test('drugie „Ukryj skarb” nie otwiera drugiego celownika', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => window.__kot?.ready === true, null, { timeout: 30000 });
    await page.click('#start');
    await page.waitForFunction(() => window.__kot.mode === 'slam' && window.__kot.aim === 'floor', null, { timeout: 30000 });
    await page.touchscreen.tap(195, 500);
    await page.waitForFunction(() => window.__kot.state === 'idle', null, { timeout: 15000 });
    for (let i = 0; i < 2; i++) { await page.click('#menu-toggle'); await page.click('[data-action="hide"]'); }
    expect(await page.locator('.slam-hint').count()).toBe(1);
  });

  test('silnik AR pada przy starcie → wersja zapasowa z komunikatem i powodem', async ({ page }) => {
    await page.addInitScript(() => {
      let x;
      Object.defineProperty(window, 'XR8', { configurable: true, get: () => x, set: (v) => { v.run = () => { throw new Error('test: brak sesji AR'); }; x = v; } });
    });
    await page.goto('/?kropki');
    await start(page);
    expect(await page.evaluate(() => window.__kot.slam)).toBe('failed');
    expect(await page.evaluate(() => window.__kot.slamError)).toContain('brak sesji AR');
    await expect(page.getByText('Pełny AR nie ruszył')).toBeVisible();
  });
});

const tapRect = async (page, name) => {
  const r = await page.evaluate((n) => window.__kot[n], name);
  await page.mouse.click(r.x + r.w / 2, r.y + r.h / 2);
};

test('plan B: „Chodź” kończy się skrzynią, klucz trafia do ekwipunku', async ({ page }) => {
  await page.goto('/?test');
  await start(page);
  await page.evaluate(() => { window.__kot.speed = 5; });
  await page.click('#menu-toggle');
  await page.click('[data-action="come"]');
  await page.waitForFunction(() => window.__kot.treasure === 'shown', null, { timeout: 60000 });
  await page.waitForFunction(() => window.__kot.chestRect?.w > 10, null, { timeout: 5000 });
  await tapRect(page, 'chestRect');
  await page.waitForFunction(() => window.__kot.treasure === 'open', null, { timeout: 5000 });
  expect(await page.evaluate(() => window.__kot.state)).not.toBe('carried');
  await page.waitForFunction(() => window.__kot.keyRect?.w > 5, null, { timeout: 10000 });
  await tapRect(page, 'keyRect');
  await page.waitForFunction(() => window.__kot.treasure === 'taken', null, { timeout: 5000 });
  await expect(page.locator('[data-item="key"]')).toBeVisible();
  // again: ordinary guiding, no second chest
  await page.click('#menu-toggle');
  await page.click('[data-action="come"]');
  await page.waitForFunction(() => window.__kot.state === 'trick' || window.__kot.state === 'idle', null, { timeout: 60000 });
  expect(await page.evaluate(() => window.__kot.treasure)).toBe('taken');
});

test('plan B: skrzynia wczytana wcześniej, kot nie znika przy błysku, są podpowiedzi', async ({ page }) => {
  let chestAsked = null;
  page.on('request', (r) => { if (r.url().endsWith('/models/chest.glb') && chestAsked === null) chestAsked = Date.now(); });
  await page.goto('/?test');
  await start(page);
  await page.waitForTimeout(500);
  expect(chestAsked).not.toBeNull(); // preloaded once the cat is out
  await page.evaluate(() => { window.__kot.speed = 5; });
  await page.click('#menu-toggle');
  await page.click('[data-action="come"]');
  await page.waitForFunction(() => window.__kot.treasure === 'shown', null, { timeout: 60000 });
  const w0 = await page.evaluate(() => window.__kot.catScreenRect.w);
  let minW = w0;
  for (let i = 0; i < 12; i++) { await page.waitForTimeout(100); minW = Math.min(minW, await page.evaluate(() => window.__kot.catScreenRect.w)); }
  expect(minW).toBeGreaterThan(w0 * 0.85);
  await expect(page.getByText('stuknij skrzynię')).toBeVisible();
  await page.waitForFunction(() => window.__kot.chestRect?.w > 10, null, { timeout: 5000 });
  await tapRect(page, 'chestRect');
  await page.waitForFunction(() => window.__kot.keyRect?.w > 5, null, { timeout: 10000 });
  await expect(page.getByText('stuknij klucz')).toBeVisible();
});

