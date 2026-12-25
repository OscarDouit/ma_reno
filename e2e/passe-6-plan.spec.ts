import { expect, test, type Page } from '@playwright/test';
import { cloisonPx, erreurs } from './outils';

// Audit passe 6, étape 1 : ne plus casser le plan (T1, T3, T4, T8). Noms et mesures inventés.
const depart = async (page: Page) => {
  await page.goto('/');
  await page.click('[data-begin]');
  await page.click('.how [data-start].p');
  await page.locator('#tools [data-tool=draw][aria-pressed=true]').waitFor();
};
const glisser = async (page: Page, x0: number, y0: number, x1: number, y1: number) => { await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move(x1, y1, { steps: 8 }); await page.mouse.up(); };
/** Trace une pièce de (x0, y0) à (x1, y1), en pixels, et lui donne son type. */
const piece = async (page: Page, x0: number, y0: number, x1: number, y1: number, q: string) => { await page.click('#tools [data-tool=draw]'); await glisser(page, x0, y0, x1, y1); await page.click(`[data-rq=${q}]`); };
const boite = async (page: Page, i: number) => (await page.locator('#plan [data-room]').nth(i).boundingBox())!;
const choisir = async (page: Page, i: number) => { await page.click('#tools [data-tool=select]'); await page.keyboard.press('Escape'); const b = await boite(page, i); await page.mouse.click(b.x + b.width / 2, b.y + b.height * .75); await expect(page.locator('[data-rf=w]')).toBeVisible(); };
const val = async (page: Page, k: string) => Number(await page.locator(`[data-rf=${k}]`).inputValue());
// collées : une cloison, et rien d'autre, entre leurs sols
const collees = async (page: Page, a: any, b: any) => expect(Math.abs(b.x - a.x - a.width - await cloisonPx(page))).toBeLessThan(2);

test('T1 : une largeur tapée pousse les voisines, sans changer leurs mesures ; une seule annulation', async ({ page }) => {
  const errs = erreurs(page);
  await depart(page);
  await piece(page, 300, 250, 500, 450, 'sejour');
  await piece(page, 500, 250, 650, 450, 'cuisine');
  await piece(page, 650, 250, 780, 450, 'chambre');
  await choisir(page, 1); const w1 = await val(page, 'w');
  await choisir(page, 0); const w0 = await val(page, 'w'), v = Math.round(w0 * 1.25);
  await page.fill('[data-rf=w]', String(v)); await page.keyboard.press('Enter');
  await expect(page.locator('#toast')).toContainText('2 pièces se décalent, leurs mesures ne changent pas');
  await expect(page.locator('#ovpop')).toHaveCount(0);
  expect(await val(page, 'w')).toBe(v);
  const [a, b, c] = [await boite(page, 0), await boite(page, 1), await boite(page, 2)];
  await collees(page, a, b); await collees(page, b, c);
  await choisir(page, 1); expect(await val(page, 'w')).toBe(w1);
  await page.keyboard.press('Escape'); await page.locator('#plan').focus(); await page.keyboard.press('Control+z');
  await choisir(page, 0); expect(await val(page, 'w')).toBe(w0);
  await choisir(page, 1); expect(await val(page, 'w')).toBe(w1);
  expect(errs).toEqual([]);
});

test('T3 : une cloison tirée d\'un mur à l\'autre se termine, le clic suivant n\'en trace pas une autre', async ({ page }) => {
  const errs = erreurs(page);
  await depart(page);
  await piece(page, 300, 250, 700, 500, 'sejour');
  await page.click('#tools [data-tool=wall]');
  const b = await boite(page, 0), x = b.x + b.width * .4;
  await page.mouse.move(x, b.y + 2); await page.mouse.click(x, b.y + 2);
  await page.mouse.move(x, b.y + b.height - 2, { steps: 6 }); await page.mouse.click(x, b.y + b.height - 2);
  await expect(page.locator('#plan [data-wall]')).toHaveCount(1);
  // un nouveau clic plus loin commence une autre cloison : rien n'est tracé en travers
  await page.mouse.move(x + 90, b.y + 120, { steps: 4 }); await page.mouse.click(x + 90, b.y + 120);
  await expect(page.locator('#plan [data-wall]')).toHaveCount(1);
  expect(errs).toEqual([]);
});

test('T3 : une cloison coudée continue tant qu\'elle n\'a pas rejoint un mur', async ({ page }) => {
  await depart(page);
  await piece(page, 300, 250, 700, 500, 'sejour');
  await page.click('#tools [data-tool=wall]');
  const b = await boite(page, 0), x = b.x + b.width * .4, y = b.y + b.height * .5;
  for (const [i, j] of [[x, b.y + 2], [x, y], [b.x + 2, y]]) { await page.mouse.move(i, j, { steps: 5 }); await page.mouse.click(i, j); }
  await expect(page.locator('#plan [data-wall]')).toHaveCount(2);
  await page.mouse.move(x + 90, y + 40); await page.mouse.click(x + 90, y + 40);
  await expect(page.locator('#plan [data-wall]')).toHaveCount(2);
});

test('T4 : la poignée du mur commun déplace les deux pièces, sans trou ni chevauchement', async ({ page }) => {
  const errs = erreurs(page);
  await depart(page);
  await piece(page, 300, 250, 500, 450, 'sejour');
  await piece(page, 500, 250, 700, 450, 'cuisine');
  for (const dx of [-60, 90]) {
    await choisir(page, 0);
    const h = (await page.locator('[data-h=e]').boundingBox())!, x = h.x + h.width / 2, y = h.y + h.height / 2;
    const droite = (await boite(page, 1)); const fin = droite.x + droite.width;
    await glisser(page, x, y, x + dx, y);
    await expect(page.locator('#toast')).toContainText('Cuisine suit');
    await expect(page.locator('#ovpop')).toHaveCount(0);
    const [a, b] = [await boite(page, 0), await boite(page, 1)];
    await collees(page, a, b); expect(Math.abs(b.x + b.width - fin)).toBeLessThan(2); expect(Math.abs(b.x - x - dx - await cloisonPx(page))).toBeLessThan(6);
  }
  expect(errs).toEqual([]);
});

test('T4 : un angle déplace ses deux côtés ; la pièce s\'arrête contre une voisine éloignée', async ({ page }) => {
  await depart(page);
  await piece(page, 300, 250, 460, 400, 'sejour');
  await piece(page, 620, 250, 760, 500, 'cuisine');
  await choisir(page, 0);
  const h = (await page.locator('[data-h=se]').boundingBox())!, x = h.x + h.width / 2, y = h.y + h.height / 2, b0 = await boite(page, 1);
  await glisser(page, x, y, x + 230, y + 60);
  await expect(page.locator('#toast')).toContainText('Pièce redimensionnée, collée à « Cuisine »');
  const [a, b] = [await boite(page, 0), await boite(page, 1)];
  await collees(page, a, b); expect(Math.abs(b.x - b0.x - await cloisonPx(page))).toBeLessThan(2); // Cuisine ne bouge pas : la cloison commune se prend de son côté
  expect(Math.abs(a.y + a.height - y - 60)).toBeLessThan(6);
});

test('T8 : la pièce suivante part du mur, même en visant son milieu ou son bord extérieur', async ({ page }) => {
  await depart(page);
  await piece(page, 300, 250, 500, 450, 'sejour');
  const m = await page.evaluate(() => (document.querySelector('#plan') as any).viewBox.baseVal.width / document.querySelector('#stage')!.clientWidth);
  const b = await boite(page, 0), e = .3 / m;
  // départ sur le bord extérieur du mur de droite, à la hauteur du bord extérieur du mur du haut
  await piece(page, b.x + b.width + e, b.y - e / 2, b.x + b.width + 160, b.y + 120, 'cuisine');
  const [a, c] = [await boite(page, 0), await boite(page, 1)];
  await collees(page, a, c); expect(Math.abs(a.y - c.y)).toBeLessThan(2);
  // arrivée dans l'épaisseur du mur du bas
  await piece(page, b.x + 20, b.y + b.height + 130, b.x + 150, b.y + b.height + e * .8, 'chambre');
  const d = await boite(page, 2); expect(Math.abs(d.y - a.y - a.height - await cloisonPx(page))).toBeLessThan(2);
  await expect(page.locator('#ovpop')).toHaveCount(0);
});
