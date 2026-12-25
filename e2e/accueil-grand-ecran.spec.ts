import { test, expect } from '@playwright/test';

// Accueil sans compte : ni grand vide, ni boutons étirés, du portable au très grand écran.
for (const [width, height] of [[1024, 700], [1366, 768], [1920, 1080], [2511, 1300], [3440, 1440]]) {
  test(`accueil équilibré en ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const go = page.locator('.welgo'), bouton = (await page.locator('[data-begin]').boundingBox())!, col = (await go.boundingBox())!;
    expect(bouton.width).toBeLessThanOrEqual(521);
    expect(Math.abs(bouton.x + bouton.width / 2 - (col.x + col.width / 2))).toBeLessThan(2);
    const etapes = (await page.locator('.welsteps').boundingBox())!, plan = (await page.locator('.welplan').boundingBox())!, pro = (await page.locator('.welpro').boundingBox())!;
    expect(plan.y - (etapes.y + etapes.height)).toBeLessThan(60);
    expect(pro.y + pro.height - (plan.y + plan.height)).toBeLessThanOrEqual(82);
    expect(plan.height).toBeGreaterThanOrEqual(225);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}
