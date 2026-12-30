import { test, expect } from '@playwright/test';
import { exemple, vers } from './outils';

/** Une grande liste reste dans l'écran, avec ses noms entiers et la coche à côté. */
for (const [width, height] of [[1440, 900], [1280, 720], [2000, 1100]]) {
  test(`liste des teintes d'une fenêtre entière (${width} × ${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await exemple(page); await vers(page, 'plan');
    await page.locator('#plan [data-open=o-ex0]').click({ force: true });
    await page.getByText('Matière, vitrage, teinte').click();
    const pastille = page.locator('[data-pmk=fset]:visible', { hasText: 'Selon le matériau' });
    await pastille.click();
    const liste = page.locator('.pk.open .pmenu');
    await expect(liste).toBeVisible();
    await page.waitForTimeout(200);
    await page.screenshot({ path: `test-results/liste-${width}.png` });
    const m = await liste.evaluate((l) => {
      const r = l.getBoundingClientRect();
      const coupes = [...l.querySelectorAll<HTMLElement>('.pmo>span')].filter((s) => s.scrollWidth > s.clientWidth + 1).map((s) => s.textContent);
      return { droite: r.right, gauche: r.left, ecran: innerWidth, debord: l.scrollWidth - l.clientWidth, coupes };
    });
    expect(m.gauche).toBeGreaterThanOrEqual(0);
    expect(m.droite).toBeLessThanOrEqual(m.ecran);
    expect(m.debord).toBeLessThanOrEqual(0);
    expect(m.coupes).toEqual([]);
  });
}
