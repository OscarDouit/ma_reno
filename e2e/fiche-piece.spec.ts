import { test, expect, type Page } from '@playwright/test';
import { contraste, erreurs, exempleSansTravaux, partie, piece, vers } from './outils';

// Fiche d'une pièce allégée (30 décembre) : le nom dans le titre, le type en première ligne, trois cotes visibles, une ligne par section, un filet qui relie les lignes à leur section.

const fm = (p: Page, q = '') => p.locator(`#fmenu ${q}`);
async function sejour(page: Page) { await exempleSansTravaux(page); await vers(page, 'plan'); await page.waitForTimeout(400); await piece(page, 'r-sejour'); await expect(fm(page, '[data-rf=w]')).toBeVisible(); }

test('le type se choisit en première ligne de « Dessin », le nom et les trois cotes se tapent sans rien ouvrir', async ({ page }) => {
  const errs = erreurs(page); await sejour(page);
  for (const k of ['n', 'w', 'd', 'hsp']) await expect(fm(page, `[data-rf=${k}]`)).toBeVisible();
  const type = fm(page, '#r-type-sx'), liste = page.locator('.pmenu.pm-types');
  await type.click(); await expect(liste.locator('.pmo .fm-tu')).toHaveCount(14);
  await liste.getByRole('option', { name: 'Bureau' }).click();
  await expect(liste).toHaveCount(0); await expect(type).toHaveAccessibleName('Type de pièce, Bureau'); await expect(type).toBeFocused();
  await expect(fm(page, '.fm-h .fm-lo .fm-tu')).toHaveAttribute('style', await type.locator('.fm-tu').getAttribute('style') as string);
  await fm(page, '[data-rf=hsp]').fill('240'); await page.keyboard.press('Enter'); await expect(fm(page, '[data-rf=hsp]')).toHaveValue('240');
  await fm(page, '#r-n').fill('Salon'); await page.keyboard.press('Enter'); await expect(fm(page, 'h2')).toHaveText('Salon');
  expect(errs).toEqual([]);
});

test('la forme du plafond se choisit en deux clics, et la hauteur devient celle du faîtage', async ({ page }) => {
  await sejour(page); await fm(page, '[data-fmd=plafond] summary').click(); await fm(page, '[data-fset="rf:plaf:2y"]').click();
  await expect(fm(page, '[data-fmd=plafond] summary small')).toHaveText('Rampants'); await expect(fm(page, '.fm-cq')).toContainText('Au faîtage'); await expect(fm(page, '[data-rf=lo]')).toBeVisible();
});

test('les lignes d\'une section sont décalées sous son logo, à chaque niveau', async ({ page }) => {
  await sejour(page); await fm(page, '.fm-plus > summary').click(); await fm(page, '[data-fmd=accoler] > summary').click();
  const x = async (q: string) => (await fm(page, q).first().boundingBox())!.x;
  const [a, b, c] = [await x('.fm-plus > summary .fm-lo'), await x('[data-fmd=accoler] > summary .fm-lo'), await x('[data-adj=w] .fm-lo')];
  expect(b - a).toBeGreaterThan(20); expect(c - b).toBeGreaterThan(20);
  expect(await page.evaluate(contraste)).toEqual([]);
  await partie(page, 'travaux'); await expect(page.locator('.fpd[open]')).toHaveCount(0); await page.click('[data-fpd=ouv] > summary'); await page.locator('.rmore > summary').click(); await page.waitForTimeout(200); await expect(page.locator('.fpd[open]')).toHaveCount(1); expect(await page.evaluate(contraste)).toEqual([]);
});

test('« Prévu ici » se choisit dans une liste, et choisir la valeur supposée la confirme', async ({ page }) => {
  const errs = erreurs(page); await sejour(page);
  await page.evaluate(() => { const a = (window as any).__app; a.state.C.rooms['r-sejour'].sup = 1; a.state.C.rooms['r-sejour'].cond = 'renover'; a.state.C.rooms['r-sejour'].ph = 'garde'; });
  await vers(page, 'plan'); await piece(page, 'r-sejour'); await partie(page, 'travaux');
  const liste = page.locator('#r-prevu-sx');
  await expect(liste).toHaveText('Rénover (supposé)'); await expect(liste).toHaveAccessibleName('Prévu ici, Rénover (supposé)');
  await liste.click(); await page.getByRole('option', { name: 'Rénover', exact: true }).click();
  await expect(liste).toHaveText('Rénover'); await expect(page.locator('#r-prevu option')).toHaveCount(5);
  await liste.click(); await page.getByRole('option', { name: 'Rafraîchir' }).click();
  await expect(page.locator('#r-prevu')).toHaveValue('rafraichir');
  expect(await page.evaluate(contraste)).toEqual([]); expect(errs).toEqual([]);
});
