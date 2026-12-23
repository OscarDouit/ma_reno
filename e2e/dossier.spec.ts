import { test, expect, type Page } from '@playwright/test';
import { erreurs, exemple } from './outils';

// Lot 1E (audit passe 4) : dossier de mairie juste.

async function dossier(page: Page) {
  await exemple(page);
  await page.click('nav [data-go=dossier]');
  await expect(page.locator('.dpm').first()).toBeVisible();
}
const etatDpc4 = (page: Page) => page.locator('.dpp', { hasText: 'Façades et toitures' }).locator('.dps');
async function choisir(page: Page, cle: string, texte: string) {
  const b = page.locator(`[data-mzc="${cle}"]`);
  const choix = b.locator('xpath=..').locator('.pmo', { hasText: texte }).first();
  // un défilement referme les listes : amener la case à l'écran d'abord, comme une personne
  await expect(async () => { await b.scrollIntoViewIfNeeded(); await b.click(); await expect(choix).toBeVisible({ timeout: 500 }); }).toPass({ timeout: 10_000 });
  await choix.click();
}

test('Q33 : façades avant et après repérées, « Prête » seulement une fois matériaux et couleurs donnés', async ({ page }) => {
  const errs = erreurs(page);
  await dossier(page);
  await expect(etatDpc4(page)).toHaveText('À compléter');
  const planches = page.locator('.dpm svg');
  await expect(planches).toHaveCount(2);
  for (const i of [0, 1]) await expect(planches.nth(i).locator('[data-rep]')).toHaveCount(7);
  // façades seules, sans le titre ni le tableau : les dessins eux-mêmes diffèrent
  const dessin = (i: number) => planches.nth(i).evaluate((s) => [...s.querySelectorAll('g[transform*=scale]')].map((g) => g.innerHTML).join(''));
  expect(await dessin(0)).not.toBe(await dessin(1));
  await expect(planches.first()).toContainText('À préciser');
  for (const [k, t] of [['*|mat0', 'Bois'], ['*|col0', 'Blanc cassé'], ['*|mat', 'Aluminium'], ['*|col', 'Gris anthracite']]) await choisir(page, k, t);
  await expect(etatDpc4(page)).toHaveText('Prête');
  await expect(planches.nth(1)).not.toContainText('À préciser');
  // une seule diffère, avec une teinte hors liste, tapée au clavier
  await choisir(page, 'o-ex6|col', 'Autre teinte');
  await expect(page.locator('[data-mzt="o-ex6|col"]')).toBeFocused();
  await page.keyboard.type('RAL 7039');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-mzc="o-ex6|col"]')).toHaveText('RAL 7039');
  await page.waitForTimeout(300);
  await expect(page.locator('[data-mzc="o-ex6|col"]')).toBeFocused();
  await expect(page.locator('[data-mzc="*|col"]')).toHaveText('Différents');
  await expect(planches.nth(1)).toContainText('RAL 7039');
  expect(errs).toEqual([]);
});
