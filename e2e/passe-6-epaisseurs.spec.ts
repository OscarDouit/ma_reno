import { test, expect, type Page } from '@playwright/test';
import { erreurs } from './outils';

/* Passe 6 : murs d'épaisseurs différentes. Les mesures tapées font foi, l'écart se place dans le mur choisi. */
const piece = async (page: Page, w: string, d: string, type: string, cote?: string, voisine?: string, mur?: string) => {
  await page.locator('#plan').focus(); if (cote) await page.keyboard.press('a');
  await page.fill('#dimpop [name=w]', w); await page.fill('#dimpop [name=d]', d);
  if (voisine) await page.locator('#dimpop [name=n]').selectOption({ label: voisine }, { force: true });
  if (cote) await page.locator('#dimpop [name=s]').selectOption(cote, { force: true });
  if (mur) await page.fill('#dimpop [name=t]', mur);
  await page.click('#dimpop [type=submit]');
  await expect(page.locator('#rqpop [data-rqd=w]')).toHaveValue(w); await expect(page.locator('#rqpop [data-rqd=d]')).toHaveValue(d);
  await page.click(`#rqpop [data-rq=${type}]`);
};
const ouvre = async (page: Page, t: string) => { await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.locator('#plan [data-room]', { hasText: t }).click(); };
const mesure = async (page: Page, t: string, w: string, d: string) => { await ouvre(page, t); await expect(page.locator('[data-rf=w]')).toHaveValue(w); await expect(page.locator('[data-rf=d]')).toHaveValue(d); };
const maison = async (page: Page) => {
  await page.goto('/'); await page.click('[data-begin]'); await page.click('[data-dimafter]');
  await page.fill('#dimpop [name=w]', '500'); await page.fill('#dimpop [name=d]', '700'); await page.click('#dimpop [type=submit]'); await page.click('#rqpop [data-rq=sejour]');
  await piece(page, '300', '300', 'chambre', 'droite', 'Séjour'); await piece(page, '300', '361', 'cuisine', 'dessous', 'Chambre');
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
};

test('un écart se place dans le mur choisi, avec aperçu, sans changer une mesure', async ({ page }) => {
  const errs = erreurs(page); await maison(page);
  await expect(page.locator('[data-epais=ecart] text')).toHaveText('59 ?');
  await expect(page.locator('[data-epais=auto]').first()).toBeAttached();
  await expect(page.locator('#ecp')).toHaveText('1 écart à placer'); await page.click('#ecp');
  const L = page.locator('#fmenu [data-ecr]'); await expect(L).toHaveCount(4);
  await expect(L.nth(0)).toContainText('Cette façade'); await expect(L.nth(1)).toContainText('Le mur avec Chambre'); await expect(L.nth(1)).toContainText('39');
  if (process.env.VUES) await page.screenshot({ path: `${process.env.VUES}/1-menu.png` });
  await L.nth(1).hover(); await expect(page.locator('#plan')).toHaveAttribute('data-apercu', '1'); await expect(page.locator('[data-epais=sur] text')).toHaveText('39');
  if (process.env.VUES) await page.screenshot({ path: `${process.env.VUES}/2-apercu.png` });
  await page.mouse.move(700, 450); await expect(page.locator('[data-epais=ecart]')).toHaveCount(1);
  await L.nth(1).click(); await expect(page.locator('#ecp')).toHaveCount(0); await expect(page.locator('[data-epais=ecart]')).toHaveCount(0);
  await expect(page.locator('[data-wf=t]')).toHaveValue('39');
  if (process.env.VUES) await page.screenshot({ path: `${process.env.VUES}/3-place.png` });
  await mesure(page, 'Cuisine', '300', '361'); await mesure(page, 'Chambre', '300', '300'); await mesure(page, 'Séjour', '500', '700');
  await page.locator('#plan').focus(); await page.keyboard.press('Control+z'); await expect(page.locator('#ecp')).toHaveText('1 écart à placer');
  // un vrai décroché : plus rien à placer
  await page.click('#ecp'); await page.click('#fmenu [data-ecr=non]'); await expect(page.locator('#ecp')).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('le mur se tape avec la largeur et la profondeur, et son épaisseur ne change aucune mesure', async ({ page }) => {
  const errs = erreurs(page);
  await page.goto('/'); await page.click('[data-begin]'); await page.click('[data-dimafter]');
  await page.fill('#dimpop [name=w]', '400'); await page.fill('#dimpop [name=d]', '300'); await page.click('#dimpop [type=submit]');
  await expect(page.locator('#rqpop [data-rqmur]')).toHaveCount(0); await page.click('#rqpop [data-rq=sejour]');
  await piece(page, '300', '300', 'cuisine', 'droite', 'Séjour', '20');
  await expect(page.locator('[data-epais=sur] text')).toHaveText('20');
  await page.locator('#plan').focus(); await page.keyboard.press('a');
  await page.fill('#dimpop [name=w]', '250'); await page.fill('#dimpop [name=d]', '300'); await page.locator('#dimpop [name=n]').selectOption({ label: 'Cuisine' }, { force: true }); await page.click('#dimpop [type=submit]');
  await expect(page.locator('.rqmur')).toContainText('Mur avec Cuisine'); await page.locator('#rqpop [data-rqd=d]').focus(); await page.keyboard.press('Enter');
  await expect(page.locator('#rqpop [data-rqmur]')).toBeFocused();
  if (process.env.VUES) await page.screenshot({ path: `${process.env.VUES}/4-mur.png` });
  await page.keyboard.type('45'); await page.keyboard.press('Enter');
  await expect(page.locator('[data-epais=sur] text').last()).toHaveText('45'); await page.click('#rqpop [data-rq=chambre]');
  await mesure(page, 'Chambre', '250', '300'); await mesure(page, 'Cuisine', '300', '300'); await mesure(page, 'Séjour', '400', '300');
  // plus tard, depuis le mur lui-même
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  expect(errs).toEqual([]);
});

test('les épaisseurs se masquent dans Affichage', async ({ page }) => {
  await maison(page); await page.click('[data-disp]'); await page.click('[data-show=epais]');
  await expect(page.locator('[data-epais]')).toHaveCount(0); await expect(page.locator('#ecp')).toBeVisible();
});
