import { test, expect } from '@playwright/test';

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

test('strona się ładuje i rysuje kota', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__kot?.ready === true, null, { timeout: 30000 });
  expect(await catPixelRatio(page)).toBeGreaterThan(0.02);
});
