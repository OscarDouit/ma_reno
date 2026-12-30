import { test, expect, devices, type Page } from '@playwright/test';
import { erreurs } from './outils';

/* Tests du 30 décembre 2026 : au téléphone, la maison en 3D a son toit, comme sur ordinateur, et la liste permet de le retirer. */
const { defaultBrowserType: _, ...TEL } = devices['iPhone 13'];
/** Nombre de pans de toit dessinés dans la 3D. */
const pans = (page: Page) => page.evaluate(() => (window as any).__app.scene3d.G3.toit?.pans.length ?? 0);

test('au téléphone, la 3D montre le toit, celui de la pièce à créer aussi ; il se retire et la recherche le remet', async ({ browser }) => {
  const page = await (await browser.newContext(TEL)).newPage(), errs = erreurs(page);
  await page.goto('/?m=exemple&debug'); await page.locator('#ptabs [data-ptab=maison]').tap(); await page.tap('[data-pmvue="3d"]'); await expect(page.locator('#three canvas')).toBeVisible({ timeout: 30_000 });
  await page.locator('#pmbas [data-phase=existant]').tap(); await expect.poll(() => pans(page)).toBe(2);
  await page.locator('#pmbas [data-phase=projet]').tap(); await expect.poll(() => pans(page)).toBe(3);
  const liste = page.locator('#pmais [data-pmo=vue]'), toit = page.locator('#pmais .pmli [data-pmvue=toit]'); await liste.tap(); await expect(toit).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#toast')).toBeHidden({ timeout: 15_000 }); // le message de passage
  // la liste passe devant les deux images : chaque ligne se touche
  expect(await page.locator('#pmais .pmli button').evaluateAll((L) => L.filter((b) => { b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }).map((b) => b.textContent))).toEqual([]);
  await toit.tap(); await expect.poll(() => pans(page)).toBe(0); await liste.tap(); await expect(toit).toHaveAttribute('aria-pressed', 'false'); await page.keyboard.press('Escape');
  await page.locator('#hcher').tap(); await page.keyboard.type('toit'); await page.locator('dialog[open] [role=option]').first().tap(); await expect.poll(() => pans(page)).toBe(3);
  expect(errs).toEqual([]); await page.context().close();
});
