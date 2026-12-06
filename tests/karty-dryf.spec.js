import { test, expect, devices } from '@playwright/test';

// The 'kolko' card jumps 12 cm sideways halfway through the video while the floor stays put
// – what the app sees when the tracker has drifted and you look at the card again.
const { defaultBrowserType, ...iphone } = devices['iPhone 13']; // eslint-disable-line no-unused-vars
test.use({
  ...iphone,
  launchOptions: {
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-gl=angle', '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader', '--use-file-for-fake-video-capture=tests/fixtures/kolko-przesuniete.mjpeg'],
  },
});

test('kot wraca na kartkę z kółkiem, gdy ta „przesunie się” (dryf)', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('/?test');
  await page.waitForFunction(() => window.__kot?.ready === true, null, { timeout: 30000 });
  await page.click('#start');
  await page.waitForFunction(() => window.__kot.placedBy === 'kolko' && window.__kot.state === 'idle', null, { timeout: 30000 });
  const c0 = await page.evaluate(() => window.__kot.homePose);
  // wait for the card to be seen at its new place (the video's second half)
  await page.waitForFunction((x0) => window.__kot.homePose && Math.abs(window.__kot.homePose.x - x0) > 0.02, c0.x, { timeout: 40000 });
  // the cat stands on the card again (judged over 3 s, not on one noisy reading)
  let worst = 0;
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(500);
    const card = await page.evaluate(() => window.__kot.homeAvg), cat = await page.evaluate(() => window.__kot.catPos);
    if (card) worst = Math.max(worst, Math.hypot(cat.x - card.x, cat.z - card.z) / card.w);
  }
  expect(worst).toBeLessThan(0.3);
});
