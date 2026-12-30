import { test, expect, type Page } from '@playwright/test';
import { erreurs } from './outils';

/* Passe 6, étape 5 : placard tracé dans une pièce (T5), coin coupé et longueur du mur en biais. */
const depart = async (page: Page, w: string, d: string) => {
  await page.goto('/'); await page.click('[data-begin]'); await page.locator('[data-dimafter]').press('Enter');
  await page.fill('#dimpop [name=w]', w); await page.fill('#dimpop [name=d]', d); await page.click('#dimpop [type=submit]');
  await page.click('#rqpop [data-rq=sejour]'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
};
const piece = (page: Page, t: string) => page.locator('#plan [data-room]', { hasText: t });

test('T5 : un placard tracé dans une pièce s\'y loge sans question, la suit, et rend sa place', async ({ page }) => {
  const errs = erreurs(page); await depart(page, '400', '400');
  const b = (await piece(page, 'Séjour').boundingBox())!, m = b.width / 4;
  await page.keyboard.press('r');
  await page.mouse.move(b.x + 2, b.y + 2); await page.mouse.down(); await page.mouse.move(b.x + m, b.y + m, { steps: 8 }); await page.mouse.up();
  await page.click('#rqpop [data-rq=wc]'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await expect(page.locator('#plan [data-room]')).toHaveCount(2); await expect(page.locator('[data-ovkeep]')).toHaveCount(0);
  await piece(page, 'Séjour').click();
  const surf = async () => parseFloat((await page.locator('#sc .kick').first().textContent())!.match(/([\d,]+)\s*m²/)![1].replace(',', '.'));
  const avec = await surf(); expect(avec).toBeLessThan(15.4); expect(avec).toBeGreaterThan(14);
  // l'hôte garde ses champs, et sa largeur se change sans perdre le WC
  await page.fill('[data-rf=w]', '450'); await page.keyboard.press('Enter'); await expect(page.locator('[data-rf=w]')).toHaveValue('450');
  await expect.poll(surf).toBeGreaterThan(avec + 1.5);
  await piece(page, 'WC').click(); await page.keyboard.press('Delete');
  await expect(page.locator('#plan [data-room]')).toHaveCount(1); await piece(page, 'Séjour').click();
  await expect.poll(surf).toBeCloseTo(18, 1);
  expect(errs).toEqual([]);
});

test('Coin coupé : ses deux mesures, la longueur du biais, et le coin redevient droit', async ({ page }) => {
  const errs = erreurs(page); await depart(page, '500', '400'); await piece(page, 'Séjour').click();
  await page.click('#fmenu .fm-plus > summary'); await page.locator('#fmenu summary', { hasText: 'Couper un coin' }).click();
  await page.click('#fmenu [data-coin=ne]');
  await page.fill('#fmenu [data-coinf="ne:0"]', '120'); await page.keyboard.press('Enter');
  await page.fill('#fmenu [data-coinf="ne:1"]', '90'); await page.keyboard.press('Enter');
  await expect(page.locator('#fmenu [data-coinf="ne:l"]')).toHaveValue('150');
  await page.fill('#fmenu [data-coinf="ne:l"]', '100'); await page.keyboard.press('Enter');
  await expect(page.locator('#fmenu [data-coinf="ne:0"]')).toHaveValue('80'); await expect(page.locator('#fmenu [data-coinf="ne:1"]')).toHaveValue('60');
  await expect(page.locator('[data-rf=w]')).toHaveValue('500');
  await page.fill('[data-rf=w]', '520'); await page.keyboard.press('Enter');
  await expect(page.locator('[data-rf=w]')).toHaveValue('520'); await expect(page.locator('#fmenu [data-coinf="ne:0"]')).toHaveValue('80');
  await page.click('#fmenu [data-coin=ne]'); await expect(page.locator('#fmenu [data-coinf]')).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('T10 : au milieu d\'une pièce, la porte se montre sur le mur le plus proche avec ses distances, et se pose là', async ({ page }) => {
  await depart(page, '500', '400');
  const b = (await piece(page, 'Séjour').boundingBox())!;
  await page.click('#tools [data-tool=door]');
  await page.mouse.move(b.x + b.width / 2, b.y + b.height * .4);
  await expect(page.locator('[data-ghost=open] text')).toHaveCount(2);
  await page.mouse.click(b.x + b.width / 2, b.y + b.height * .4);
  const o = (await page.locator('#plan [data-open]').boundingBox())!;
  expect(Math.abs(o.y + o.height / 2 - b.y)).toBeLessThan(b.height * .3);
});
