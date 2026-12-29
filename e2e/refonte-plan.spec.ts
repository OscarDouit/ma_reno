import { test, expect, type Page } from '@playwright/test';
import { erreurs, exemple, menu, partie, piece, vers } from './outils';

// Refonte, étape 2 : un plan simple. Les niveaux, les calques et les outils moins courants sont dans des menus ; tout se règle dans une seule fiche, à droite.

async function plan(page: Page) { await exemple(page); await vers(page, 'plan'); await expect(page.locator('#plan [data-room]').first()).toBeAttached(); await page.waitForTimeout(400); }
const visibles = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('button, input, select, a[href], summary')].filter((e) => { const r = e.getBoundingClientRect(); return e.checkVisibility({ visibilityProperty: true }) && r.width > 1 && r.height > 1 && r.right > 0 && r.bottom > 0 && r.top < innerHeight; }).length);

test('au repos, une trentaine de commandes au plus, et la colonne est vide', async ({ page }) => {
  const errs = erreurs(page); await plan(page);
  expect(await visibles(page)).toBeLessThanOrEqual(30); // 60 avant la refonte
  await expect(page.locator('#fmenu')).toBeHidden();
  for (const q of ['.etr', '#sc .rooms', '#sc .acts']) await expect(page.locator(q).first()).toBeHidden();
  expect(errs).toEqual([]);
});

test('ce que montrait la colonne se retrouve : fiche de la maison, murs et hauteurs, plan à décalquer, PDF', async ({ page }) => {
  await plan(page);
  await page.click('#brand');
  await expect(page.locator('#sc summary').filter({ hasText: 'Façades' }).first()).toBeVisible();
  for (const t of ['Surfaces', 'Vérification', 'Niveaux']) await expect(page.locator('#sc').getByRole('heading', { name: t, exact: true })).toBeVisible();
  await expect(page.locator('#sc [data-addup]')).toBeVisible();
  await vers(page, 'plan'); await page.keyboard.press('Escape');
  await menu(page, '#tools [data-nivset]'); await expect(page.locator('#fmenu [data-lf=ext]')).toBeVisible(); await expect(page.locator('#fmenu [data-unit=cm]')).toBeVisible();
  await page.click('[data-fmferme]'); await expect(page.locator('#fmenu')).toBeHidden();
  await menu(page, '#tools [data-calque]'); await expect(page.locator('#sc h2')).toHaveText('Partir d\'un plan existant');
  await page.click('#hmenu'); await page.click('[data-hm=pdf]'); await expect(page.locator('#sc [data-pdf]')).toBeVisible();
});

test('Échap ferme les menus du plan sans lâcher la pièce choisie ; un clic passe d\'un menu à l\'autre', async ({ page }) => {
  await plan(page); await piece(page, 'r-sejour'); await expect(page.locator('#fmenu h2')).toHaveText('Séjour');
  const M = [['[data-lvlmenu]', '.tz-lvl'], ['[data-disp]', '.dispm'], ['[data-tmenu=plus]', '.tmw-plus .tmenu']];
  for (const [b, l] of M) {
    await page.click(`#tools ${b}`); await expect(page.locator(`#tools ${l}`)).toBeVisible();
    await page.keyboard.press('Escape'); await expect(page.locator(`#tools ${l}`)).toBeHidden();
    await expect(page.locator('#fmenu h2')).toHaveText('Séjour');
  }
  // l'appui qui ferme un menu ne perd pas le clic
  await page.click('#tools [data-tmenu=plus]'); await page.click('#tools [data-lvlmenu]'); await expect(page.locator('#tools .tz-lvl')).toBeVisible();
  await page.click('#tools [data-disp]'); await expect(page.locator('#tools .dispm')).toBeVisible(); await expect(page.locator('#tools .tz-lvl')).toBeHidden();
  await page.click('#tools [data-tool=wall]'); await expect(page.locator('#tools [data-tool=wall]')).toHaveAttribute('aria-pressed', 'true');
});

test('l\'outil se pose quand on change d\'écran', async ({ page }) => {
  await plan(page); await page.click('#tools [data-tool=door]'); await expect(page.locator('#fmenu h2')).toHaveText('Porte');
  await vers(page, 'budget'); await vers(page, 'plan');
  await expect(page.locator('#tools [data-tool=select]')).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('#fmenu')).toBeHidden();
});

test('une porte entre deux pièces : la fiche s\'ouvre aussitôt, sur « Dessin »', async ({ page }) => {
  const errs = erreurs(page); await plan(page);
  const D = page.locator('#plan [data-open]'), n = await D.count(), b = (await page.locator('#plan g[data-room="r-sejour"]').boundingBox())!;
  await page.click('#tools [data-tool=door]'); await page.mouse.click(b.x + b.width, b.y + b.height * .3);
  await expect(D).toHaveCount(n + 1);
  await expect(page.locator('#fmenu [data-of=dl]')).toBeVisible(); await expect(page.locator('#fmenu [data-partie=dessin]')).toHaveAttribute('aria-pressed', 'true');
  await partie(page, 'travaux'); await expect(page.locator('#fmenu [data-of=dl]')).toBeHidden();
  expect(errs).toEqual([]);
});
