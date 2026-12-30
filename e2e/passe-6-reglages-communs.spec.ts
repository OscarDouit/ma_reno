import { test, expect, type Page } from '@playwright/test';
import { erreurs, exempleSansTravaux, vers } from './outils';

// Demande d'Oscar du 25 décembre : avec deux fenêtres choisies, changer un réglage commun ne prenait pas. Tous les réglages doivent s'appliquer à tous les éléments choisis.

const fm = (p: Page, q: string) => p.locator(`#fmenu ${q}`);
const annuler = (p: Page) => p.locator('header [aria-label^="Annuler"]').first().click();
const ligne = (p: Page, nom: string) => fm(p, '.pl').filter({ has: p.getByText(nom, { exact: true }) }).first();
const valeur = (p: Page, nom: string) => ligne(p, nom).locator('.pill');
async function plan(page: Page) { await exempleSansTravaux(page); await vers(page, 'plan'); await expect(page.locator('#plan [data-room]').first()).toBeAttached(); await page.waitForTimeout(400); }
/** Choisit des portes ou des fenêtres : un clic, puis Maj + clic. */
async function ouvertures(page: Page, ...ids: string[]) {
  for (const [i, id] of ids.entries()) {
    const b = (await page.locator(`#plan [data-open="${id}"] rect`).first().boundingBox())!;
    if (i) await page.keyboard.down('Shift');
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    if (i) await page.keyboard.up('Shift');
  }
  await expect(page.locator('#sc h2')).toHaveText(`${ids.length} éléments`);
}
async function choisir(page: Page, nom: string, option: string) { await valeur(page, nom).click(); await ligne(page, nom).locator('.pmo').filter({ hasText: option }).first().click(); }
async function taper(page: Page, cle: string, v: string) { const c = fm(page, `[data-ms="${cle}"]`); await c.fill(v); await c.press('Enter'); }

test('deux fenêtres : chaque réglage commun s\'applique aux deux, et une seule annulation le retire', async ({ page }) => {
  const errs = erreurs(page); await plan(page); await ouvertures(page, 'o-ex0', 'o-ex2');
  // la valeur affichée est lue sur les deux : elle dirait « Différents » si une seule avait changé
  for (const [nom, option] of [['Teinte', 'Gris anthracite'], ['Menuiserie', 'Aluminium'], ['Vitrage', 'Double vitrage'], ['Volets', 'Volets battants'], ['Teinte des volets', 'Vert mousse'], ['Petits bois', '2 traverses'], ['État', 'À reprendre']]) {
    const avant = await valeur(page, nom).textContent();
    await choisir(page, nom, option); await expect(valeur(page, nom)).toContainText(option);
    await annuler(page); await expect(valeur(page, nom)).toHaveText(avant!);
    await choisir(page, nom, option); await expect(valeur(page, nom)).toContainText(option);
  }
  for (const [cle, v] of [['openings.w', '90'], ['openings.h', '125'], ['openings.sill', '85']]) {
    await taper(page, cle, v); await expect(fm(page, `[data-ms="${cle}"]`)).toHaveValue(v);
  }
  // l'une après l'autre, dans leur fiche
  for (const id of ['o-ex0', 'o-ex2']) {
    await page.locator(`#sc [data-mopen="openings:${id}"]`).click();
    await expect(fm(page, '[data-of=w]')).toHaveValue('90'); await expect(fm(page, '[data-of=h]')).toHaveValue('125'); await expect(fm(page, '[data-of=sill]')).toHaveValue('85');
    await fm(page, '[data-fmd=fini] summary').click(); await expect(valeur(page, 'Teinte')).toContainText('Gris anthracite');
    await page.locator('[data-mback]').click(); await expect(page.locator('#sc h2')).toHaveText('2 éléments');
  }
  // retirer une fenêtre de la sélection
  await page.locator('#sc [data-mrem="openings:o-ex2"]').click(); await expect(page.locator('#sc h2')).toHaveText('1 élément');
  expect(errs).toEqual([]);
});

test('deux fenêtres : une mesure impossible est refusée, et celle qui n\'a pas la place garde la sienne', async ({ page }) => {
  await plan(page); await ouvertures(page, 'o-ex0', 'o-ex2');
  await taper(page, 'openings.h', '900'); await expect(fm(page, '.ferr')).toContainText('Hauteur : entre 30 cm et 600 cm'); await expect(fm(page, '[data-ms="openings.h"]')).toHaveValue('115');
  await taper(page, 'openings.w', '1900'); await expect(fm(page, '.ferr')).toContainText('Pas assez de place sur leurs murs');
  // 4,80 m : le mur du haut du séjour les a, pas celui de gauche
  await taper(page, 'openings.w', '480'); await expect(page.locator('#toast')).toContainText('1 porte ou fenêtre modifiée · 1 inchangée');
  await annuler(page); await page.locator('#sc [data-mopen="openings:o-ex0"]').click(); await expect(fm(page, '[data-of=w]')).toHaveValue('120');
});

test('une porte et une fenêtre : le vitrage et l\'allège ne vont qu\'à la fenêtre', async ({ page }) => {
  await plan(page); await ouvertures(page, 'o-ex0', 'o-ex7');
  await choisir(page, 'Vitrage', 'Triple vitrage'); await expect(valeur(page, 'Vitrage')).toContainText('Triple vitrage');
  await taper(page, 'openings.sill', '80'); await expect(fm(page, '[data-ms="openings.sill"]')).toHaveValue('80');
  await choisir(page, 'Teinte', 'Ivoire clair'); await expect(valeur(page, 'Teinte')).toContainText('Ivoire clair');
  await page.locator('#sc [data-mopen="openings:o-ex7"]').click(); await expect(fm(page, '[data-of=w]')).toBeVisible(); await expect(fm(page, '[data-of=sill]')).toHaveCount(0);
});

test('deux pièces, puis deux murs : type, état et sens s\'appliquent à tous', async ({ page }) => {
  const errs = erreurs(page); await plan(page);
  const boite = async (id: string) => (await page.locator(`#plan g[data-room="${id}"]`).first().boundingBox())!, s = await boite('r-sejour'), b = await boite('r-bureau');
  await page.mouse.click(s.x + 40, s.y + s.height - 40); await page.keyboard.down('Shift'); await page.mouse.click(b.x + 40, b.y + b.height - 40); await page.keyboard.up('Shift');
  await expect(page.locator('#sc h2')).toHaveText('2 éléments');
  await fm(page, '[data-fmd=usage] summary').click(); await fm(page, '[data-fset="ms:rooms.type:chambre"]').click(); await expect(fm(page, '[data-fset="ms:rooms.type:chambre"]')).toHaveAttribute('aria-pressed', 'true');
  await fm(page, '[data-fmd=usage] summary').click();
  await choisir(page, 'État', 'À démolir'); await expect(valeur(page, 'État')).toContainText('À démolir'); await annuler(page); await expect(valeur(page, 'État')).toContainText('Conservée');
  await page.keyboard.press('Escape');
  await page.mouse.click(s.x + s.width * 0.3, s.y + s.height); await page.keyboard.down('Shift'); await page.mouse.click(b.x - 6, b.y + b.height * 0.2); await page.keyboard.up('Shift');
  await expect(page.locator('#plan [data-mside]')).toHaveCount(2);
  await choisir(page, 'État', 'À démolir'); await expect(valeur(page, 'État')).toContainText('À démolir'); await expect(page.locator('#sc h2')).toHaveText('2 éléments');
  await annuler(page); await expect(page.locator('#plan [data-mside]')).toHaveCount(2);
  expect(errs).toEqual([]);
});

test('largeur d\'une porte : « À gauche » et « À droite » suivent dès la frappe, et reviennent si la valeur est refusée', async ({ page }) => {
  const errs = erreurs(page); await plan(page);
  const b = (await page.locator('#plan [data-open="o-ex7"] rect').first().boundingBox())!; await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  const w = fm(page, '[data-of=w]'), g = fm(page, '[data-of=dl]'), d = fm(page, '[data-of=dr]');
  await expect(w).toHaveValue('83'); await expect(g).toHaveValue('43.5'); await expect(d).toHaveValue('268.5');
  await w.fill('91'); await expect(g).toHaveValue('39.5'); await expect(d).toHaveValue('264.5');
  await w.fill('9'); await expect(g).toHaveValue('43.5'); // en cours de frappe
  await w.fill('87'); await expect(g).toHaveValue('41.5'); await w.press('Enter');
  await expect(w).toHaveValue('87'); await expect(g).toHaveValue('41.5'); await expect(d).toHaveValue('266.5');
  // une distance change l'autre, pas la largeur
  await g.fill('50'); await expect(d).toHaveValue('258'); await expect(w).toHaveValue('87'); await g.press('Enter'); await expect(d).toHaveValue('258'); await page.waitForTimeout(300);
  await w.fill('2000'); await w.press('Enter'); await expect(fm(page, '.ferr')).toBeVisible(); await expect(w).toHaveValue('87'); await expect(g).toHaveValue('50'); await expect(d).toHaveValue('258');
  expect(errs).toEqual([]);
});

test('deux poteaux : leur état change ensemble', async ({ page }) => {
  const errs = erreurs(page); await plan(page); await page.click('[data-tmenu=plus]'); await page.click('#tools [data-tool=struct]'); await fm(page, '[data-skind=poteau]').click();
  const s = (await page.locator('#plan g[data-room="r-sejour"]').first().boundingBox())!, P = [[80, 170], [170, 200]].map(([x, y]) => [s.x + x, s.y + y]);
  for (const [x, y] of P) { await page.mouse.move(x, y); await page.mouse.click(x, y); await page.waitForTimeout(300); }
  await page.click('#tools [data-tool=select]'); await page.mouse.click(P[0][0], P[0][1]);
  await page.keyboard.down('Shift'); await page.mouse.click(P[1][0], P[1][1]); await page.keyboard.up('Shift');
  await expect(fm(page, '')).toContainText('2 escaliers ou structures');
  await choisir(page, 'État', 'À poser'); await expect(valeur(page, 'État')).toContainText('À poser'); await annuler(page); await expect(valeur(page, 'État')).not.toContainText('À poser');
  expect(errs).toEqual([]);
});
