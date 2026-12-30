import { test, expect, type Page } from '@playwright/test';
import { erreurs, exempleSansTravaux, vers, piece as choisir } from './outils';

// Demandes d'Oscar du 24 décembre : choisir plusieurs murs, voir toutes les rubriques du menu, régler d'un coup l'épaisseur des murs d'une pièce.

const fm = (p: Page, q: string) => p.locator(`#fmenu ${q}`);
const piece = async (p: Page, id: string) => (await p.locator(`#plan g[data-room="${id}"]`).first().boundingBox())!;
async function plan(page: Page) { await exempleSansTravaux(page); await vers(page, 'plan'); await expect(page.locator('#plan [data-room]').first()).toBeAttached(); await page.waitForTimeout(400); }
/** Bouton « Annuler » de l'en-tête (celui du message sert aussi à rétablir). */
const annuler = (p: Page) => p.locator('header [aria-label^="Annuler"]').first().click();
const replis = (p: Page) => fm(p, 'details[open]');

test('à chaque sélection, toutes les rubriques sont visibles et repliées', async ({ page }) => {
  await plan(page);
  await choisir(page, 'r-sejour');
  await fm(page, '.fm-plus > summary').click(); await fm(page, '[data-fmd=position] summary').click(); await expect(replis(page)).toHaveCount(2);
  // un réglage changé sur la même pièce ne referme rien
  await fm(page, '[data-rf=x]').press('ArrowUp'); await page.keyboard.press('Tab'); await expect(replis(page)).toHaveCount(2);
  for (const id of ['r-cuisine', 'r-sejour']) {
    await page.click('#fmenu [data-fmferme]');
    await choisir(page, id); await expect(replis(page)).toHaveCount(0);
    // toutes les rubriques tiennent sans défiler
    expect(await fm(page, '.fm-c').evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1);
  }
});

test('plusieurs murs de pièces : Maj + clic les choisit, leur épaisseur change ensemble, une annulation les remet', async ({ page }) => {
  const errs = erreurs(page); await plan(page);
  const s = await piece(page, 'r-sejour'), b = await piece(page, 'r-bureau');
  // mur entre le séjour et le bureau, puis façade gauche du bureau
  await page.mouse.click(s.x + s.width * 0.3, s.y + s.height);
  await expect(fm(page, 'h2')).toHaveText('Mur intérieur'); await expect(fm(page, '[data-mpick]')).toBeVisible();
  await page.keyboard.down('Shift'); await page.mouse.click(b.x - 6, b.y + b.height * 0.2); await page.keyboard.up('Shift');
  await expect(page.locator('#fmenu h2')).toHaveText('2 éléments'); await expect(page.locator('#plan [data-mside]')).toHaveCount(2);
  await expect(fm(page, '[data-ms="walls.t"]')).toHaveValue('');
  await fm(page, '[data-ms="walls.t"]').fill('20'); await fm(page, '[data-ms="walls.t"]').press('Enter'); await fm(page, '[data-echoix="0"]').click();
  await expect(page.locator('#plan [data-wall]')).toHaveCount(2);
  await expect(fm(page, '[data-ms="walls.t"]')).toHaveValue('20'); await expect(page.locator('#fmenu h2')).toHaveText('2 éléments');
  // le type aussi, sur les mêmes murs
  await fm(page, '[data-fset="ms:walls.k:porteur"]').click(); await expect(page.locator('#plan [data-wall]')).toHaveCount(2);
  await expect(fm(page, '[data-fset="ms:walls.k:porteur"]')).toHaveAttribute('aria-pressed', 'true');
  await annuler(page); await expect(fm(page, '[data-fset="ms:walls.k:porteur"]')).toHaveAttribute('aria-pressed', 'false');
  await annuler(page);
  await expect(page.locator('#plan [data-wall]')).toHaveCount(0); await expect(page.locator('#fmenu h2')).toHaveText('2 éléments');
  // Maj + clic sur un mur déjà pris le retire
  await page.keyboard.down('Shift'); await page.mouse.click(s.x + s.width * 0.3, s.y + s.height); await page.keyboard.up('Shift');
  await expect(page.locator('#fmenu h2')).toHaveText('1 élément');
  expect(errs).toEqual([]);
});

test('sans clavier : « Choisir d\'autres murs » ajoute les murs touchés ; un cadre prend les murs sans leur pièce', async ({ page }) => {
  await plan(page);
  const s = await piece(page, 'r-sejour'), b = await piece(page, 'r-bureau');
  await page.mouse.click(s.x + s.width * 0.3, s.y + s.height); await fm(page, '[data-mpick]').click();
  await page.mouse.click(b.x - 6, b.y + b.height * 0.2);
  await expect(page.locator('#fmenu h2')).toHaveText('2 éléments');
  await fm(page, '[data-mpickoff]').click(); await page.keyboard.press('Escape'); await expect(page.locator('#fmenu')).toBeHidden();
  await page.mouse.move(s.x - 34, b.y - 14); await page.mouse.down(); await page.mouse.move(s.x + s.width + 14, b.y + 14, { steps: 5 }); await page.mouse.up();
  await expect(page.locator('#plan [data-mside]')).toHaveCount(1); await expect(fm(page, '[data-ms="walls.t"]')).toHaveValue('10');
});

test('une pièce : tous ses murs à la même épaisseur d\'un coup, le voisin concerné est nommé', async ({ page }) => {
  const errs = erreurs(page); await plan(page);
  await choisir(page, 'r-cuisine'); await fm(page, '[data-fmd=murs] summary').click();
  await expect(fm(page, '[data-fmd=murs]')).toContainText('Séjour');
  await expect(fm(page, '[data-rmur=ext]')).toHaveValue('30'); await expect(fm(page, '[data-rmur=int]')).toHaveValue('10');
  await expect(fm(page, '[data-rmur=tous]')).toHaveValue('');
  await fm(page, '[data-rmur=tous]').fill('20'); await page.keyboard.press('Tab');
  await expect(page.locator('#toast')).toContainText(/murs à 20/);
  for (const k of ['tous', 'ext', 'int']) await expect(fm(page, `[data-rmur=${k}]`)).toHaveValue('20');
  await expect(replis(page)).toHaveCount(1);
  const n = await page.locator('#plan [data-wall]').count(); expect(n).toBeGreaterThanOrEqual(4);
  // une seconde valeur règle les mêmes murs, sans en ajouter
  await fm(page, '[data-rmur=int]').fill('15'); await page.keyboard.press('Tab');
  await expect(fm(page, '[data-rmur=int]')).toHaveValue('15'); await expect(fm(page, '[data-rmur=ext]')).toHaveValue('20'); await expect(page.locator('#plan [data-wall]')).toHaveCount(n);
  await annuler(page); await expect(fm(page, '[data-rmur=int]')).toHaveValue('20'); await annuler(page); await expect(page.locator('#plan [data-wall]')).toHaveCount(0);
  await expect(fm(page, '[data-rmur=ext]')).toHaveValue('30');
  await fm(page, '[data-rmurs]').click(); await expect(page.locator('#fmenu h2')).toContainText('éléments'); await expect(fm(page, '[data-ms="walls.t"]')).toBeVisible();
  expect(errs).toEqual([]);
});
