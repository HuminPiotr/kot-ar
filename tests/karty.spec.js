import { test, expect, devices } from '@playwright/test';

// iPhone emulation (8th Wall runs headless) with a fake camera showing the printed
// cards: 'kolko' for 4 s, then 'krzyzyk' for 4 s, looping (tests/global-setup.js makes it).
const { defaultBrowserType, ...iphone } = devices['iPhone 13']; // eslint-disable-line no-unused-vars
test.use({
    ...iphone,
    launchOptions: {
      executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
      args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-gl=angle', '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader', '--use-file-for-fake-video-capture=tests/fixtures/karty.mjpeg'],
    },
});

test.describe('iPhone (emulacja) + wydrukowane karty', () => {

  test('kółko: kot wyskakuje na kartce bez stukania', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => window.__kot?.ready === true, null, { timeout: 30000 });
    await page.click('#start');
    await page.waitForFunction(() => window.__kot.mode === 'slam', null, { timeout: 30000 });
    await page.waitForFunction(() => window.__kot.state !== 'hidden', null, { timeout: 20000 });
    expect(await page.evaluate(() => window.__kot.placedBy)).toBe('kolko');
  });

  test('👍 bez ukrytego skarbu: kot nie rusza, jest podpowiedź', async ({ page }) => {
    await page.goto('/?test');
    await page.waitForFunction(() => window.__kot?.ready === true, null, { timeout: 30000 });
    await page.click('#start');
    await page.waitForFunction(() => window.__kot.mode === 'slam' && window.__kot.state === 'idle', null, { timeout: 30000 });
    await page.evaluate(() => window.__kot.inject({ type: 'thumb_up' }));
    await expect(page.getByText('Najpierw ukryj skarb')).toBeVisible();
    expect(await page.evaluate(() => window.__kot.state)).not.toBe('guiding');
    await page.click('#menu-toggle');
    await page.click('[data-action="come"]');
    expect(await page.evaluate(() => window.__kot.state)).not.toBe('guiding');
  });

  test('krzyżyk zobaczony przy przygotowaniach (bez ukrywania) nie odsłania skarbu', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => window.__kot?.ready === true, null, { timeout: 30000 });
    await page.click('#start');
    await page.waitForFunction(() => window.__kot.mode === 'slam' && window.__kot.state === 'idle', null, { timeout: 30000 });
    test.setTimeout(120000);
    await page.waitForFunction(() => window.__kot.cards?.krzyzyk, null, { timeout: 50000 }); // the cross was in view
    await page.waitForTimeout(1500);
    expect(['none', undefined]).toContain(await page.evaluate(() => window.__kot.treasure));
  });

  test('krzyżyk: zapamiętany przy „Ukryj skarb”, a potem skrzynia wyskakuje na nim', async ({ page }) => {
    test.setTimeout(150000); // headless detection is slow: the cross may be caught only on a later loop of the video
    await page.goto('/?test');
    await page.waitForFunction(() => window.__kot?.ready === true, null, { timeout: 30000 });
    await page.click('#start');
    await page.waitForFunction(() => window.__kot.mode === 'slam' && window.__kot.state === 'idle', null, { timeout: 30000 });
    await page.click('#menu-toggle');
    await page.click('[data-action="hide"]');
    await expect(page.getByText('kartkę z krzyżykiem')).toBeVisible();
    await page.waitForFunction(() => window.__kot.treasure === 'hidden', null, { timeout: 50000 });
    await expect(page.getByText('Skarb ukryty')).toBeVisible();
    // the cross stays in view / comes back while nobody is searching: nothing pops out
    const seen = await page.evaluate(() => window.__kot.cards.krzyzyk);
    await page.waitForFunction((t) => window.__kot.cards.krzyzyk > t + 300, seen, { timeout: 50000 }); // the old code revealed on the very next sighting
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.__kot.treasure)).toBe('hidden');
    // 👍 now works (the treasure is hidden), and seeing the cross while led brings the chest out on it
    await page.evaluate(() => window.__kot.inject({ type: 'thumb_up' }));
    await expect(page.getByText('Najpierw ukryj skarb')).toHaveCount(0);
    expect(['guiding', 'trick']).toContain(await page.evaluate(() => window.__kot.state)); // trick: the cross was in view – arrived at once
    await page.waitForFunction(() => ['shown', 'open'].includes(window.__kot.treasure), null, { timeout: 50000 });
    expect(await page.evaluate(() => window.__kot.chestOn)).toBe('krzyzyk');
  });
});
