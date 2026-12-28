import { test, expect, type Page } from '@playwright/test';
import { erreurs } from './outils';

/* Toit qui suit la forme de la maison, et valeur exacte à taper à côté de chaque curseur (demandes d'Oscar, 2026-12-25). */
/** Une maison de 12 m dont la partie droite avance de 2 m vers le bas du plan ; combles éventuels dans le toit. */
async function maison(page: Page, secs: any[] | null = null) {
  await page.goto('/?m=local'); await expect(page.locator('#plan')).toBeVisible();
  await page.evaluate(async (secs) => {
    const db = await new Promise<IDBDatabase>((ok, ko) => { const r = indexedDB.open('ma-reno'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
    const tx = db.transaction('docs', 'readwrite'), s = tx.objectStore('docs'), put = (c: string, d: any) => s.put(d, `house/local/${c}/${d.id}`);
    put('levels', { id: 'l1', n: 'Rez-de-chaussée', h: 2.5, o: 0, ground: true });
    const R = (id: string, n: string, type: string, x: number, y: number, w: number, d: number) => put('rooms', { id, lvl: 'l1', n, type, x, y, w, d });
    R('r1', 'Séjour', 'sejour', 0, 0, 7, 6); R('r2', 'Cuisine', 'cuisine', 7, 0, 5, 4); R('r3', 'Chambre', 'chambre', 7, 4, 5, 4);
    if (secs) put('meta', { id: 'house', roof: { secs } });
    await new Promise((ok) => (tx.oncomplete = ok));
  }, secs);
  await page.goto('/?m=local'); await expect(page.locator('#plan [data-room]').first()).toBeVisible();
  await page.click('#tools [data-roofed]'); await expect(page.locator('#sc h2')).toHaveText('Toiture');
}
/** Le toit enregistré. */
const toit = (page: Page) => page.evaluate(async () => {
  const db = await new Promise<IDBDatabase>((ok) => { const r = indexedDB.open('ma-reno'); r.onsuccess = () => ok(r.result); });
  return new Promise<any>((ok) => { const g = db.transaction('docs').objectStore('docs').get('house/local/meta/house'); g.onsuccess = () => ok(g.result?.roof?.secs?.[0] || null); });
});
const vue = async (page: Page, n: string) => { if (process.env.VUES) { await page.waitForTimeout(700); await page.screenshot({ path: `${process.env.VUES}/${n}.png` }); } };
const champ = (page: Page, k: string) => page.locator(`#sc [data-rsv="${k}"]`);
const hauteurs = (page: Page) => page.locator('#plan [data-hauteurs] text').allTextContents();

test('le toit rectangulaire est signalé, puis suit la maison dans toutes les vues', async ({ page }) => {
  const errs = erreurs(page); await maison(page);
  await expect(page.locator('#sc [data-trop]')).toContainText('14 m² où il n\'y a pas de maison');
  expect(await toit(page)).toBeNull(); // rien ne change sans qu'on le demande
  await vue(page, '1-avant');
  await page.click('#sc [data-rsuit]');
  await expect(page.locator('#sc [data-trop]')).toHaveCount(0);
  await expect.poll(async () => (await toit(page))?.suit).toBe('1');
  expect((await hauteurs(page)).filter((t) => t.startsWith('bas du toit')).length).toBe(3);
  await page.locator('#sc [data-rsel]').first().click(); await expect(champ(page, 'pente')).toBeVisible();
  await expect(page.locator('#sc .rfb')).toHaveCount(3);
  await vue(page, '2-suit');
  await page.click('nav [data-go=maison]'); await expect(page.locator('#three canvas')).toBeVisible({ timeout: 30_000 });
  await vue(page, '3-3d');
  expect(errs).toEqual([]);
});

test('chaque curseur a sa valeur exacte, les deux se suivent, une valeur impossible est refusée', async ({ page }) => {
  const errs = erreurs(page); await maison(page);
  await page.click('#sc [data-rsuit]'); await page.locator('#sc [data-rsel]').first().click();
  for (const k of ['rid', 'pente', 'deb', 'zb']) { await expect(page.locator(`#sc [data-rss="${k}"]`)).toHaveCount(1); await expect(champ(page, k)).toHaveCount(1); }
  // le champ entraîne le curseur et le plan avant même d'être validé
  const avant = await hauteurs(page);
  await champ(page, 'pente').fill('35,5'); await expect(page.locator('#sc [data-rss="pente"]')).toHaveJSProperty('valueAsNumber', 36);
  expect(await hauteurs(page)).not.toEqual(avant); expect((await toit(page)).pente).toBe(40);
  await page.keyboard.press('Enter'); await expect.poll(async () => (await toit(page)).pente).toBe(35.5);
  await expect(page.locator('#plan')).toContainText('35,5°');
  // le curseur entraîne le champ
  await page.locator('#sc [data-rss="deb"]').fill('0.6'); await expect(champ(page, 'deb')).toHaveValue('60');
  await expect.poll(async () => (await toit(page)).deb).toBe(0.6);
  // valeurs impossibles : l'ancienne revient, avec la raison
  await champ(page, 'pente').fill('85'); await page.keyboard.press('Enter');
  await expect(page.locator('#sc .ferr')).toContainText('Pente : entre 3° et 75°. L\'ancienne valeur est gardée.');
  await expect(champ(page, 'pente')).toHaveValue('35,5'); expect((await toit(page)).pente).toBe(35.5);
  await vue(page, '4-refus');
  await champ(page, 'deb').fill('300'); await page.keyboard.press('Enter'); await expect(page.locator('#sc .ferr')).toContainText('Débord : entre 0 cm et 200 cm.'); expect((await toit(page)).deb).toBe(0.6);
  // la hauteur mesurée du bas de toit le plus bas : tout le toit descend, la pente ne bouge pas
  await champ(page, 'bas2').fill('200'); await page.keyboard.press('Enter');
  await expect.poll(async () => (await hauteurs(page)).join()).toContain('bas du toit 2,00 m'); expect((await toit(page)).pente).toBe(35.5);
  await expect(champ(page, 'bas2')).toHaveValue('200');
  // place exacte du faîtage : 3,305 m depuis le haut du plan
  await champ(page, 'rid').fill('330,5'); await page.keyboard.press('Enter'); await expect(champ(page, 'rid')).toHaveValue('330,5');
  const s = await toit(page); expect(s.rid * (s.y1 - s.y0)).toBeCloseTo(3.305, 3);
  // « Rectangle » rend l'ancienne forme
  await page.click('#sc [data-tr="contour"]'); await page.click('#sc [data-rsf="suit:"]');
  await expect.poll(async () => (await toit(page)).suit).toBe(''); expect(await hauteurs(page)).toEqual([]);
  await expect(page.locator('#sc [data-trop]')).toHaveCount(0); // le choix est respecté, on ne le repropose pas
  expect(errs).toEqual([]);
});

test('un toit déjà réglé ne change pas, et ses fenêtres gardent leur place quand il suit la maison', async ({ page }) => {
  const errs = erreurs(page), s = { id: 'main', n: 'Maison', x0: -0.3, y0: -0.3, x1: 12.3, y1: 8.3, type: '2p', dir: 'x', flip: false, pente: 38, deb: 0.4, mat: 'ardoise', matP: '', ph: 'garde', rid: 0.4 };
  await maison(page, [s]);
  expect(await toit(page)).toEqual(s); await expect(page.locator('#plan [data-rsec]')).toHaveCount(1); expect(await page.locator('#plan [data-rsec]').evaluate((e) => e.tagName)).toBe('rect');
  await page.click('#tools [data-radd=win]'); const c = await page.evaluate(() => { const g = document.querySelector('#plan') as any, p = g.createSVGPoint(); p.x = 3; p.y = 5; const q = p.matrixTransform(g.getScreenCTM()); return [q.x, q.y]; });
  await page.mouse.click(c[0], c[1]); await expect(page.locator('#plan [data-rwin]')).toHaveCount(1);
  const centre = () => page.locator('#plan [data-rwin]').evaluate((e: any) => { const b = e.getBBox(); return [b.x + b.width / 2, b.y + b.height / 2]; });
  const a = await centre();
  await expect(page.locator('#sc [data-rfws]')).toHaveCount(4); // chaque distance a son curseur et sa valeur exacte
  await page.locator('#sc [data-rfwp="eave"]').fill('900'); await page.keyboard.press('Enter'); await expect(page.locator('#sc .ferr')).toContainText('Distance à l\'égout');
  await page.locator('#sc [data-rwsel]').click(); await page.locator('#sc [data-rsuit]').click();
  await expect.poll(async () => (await toit(page)).suit).toBe('1');
  const b = await centre(); expect(b[0]).toBeCloseTo(a[0], 1); expect(Math.abs(b[1] - a[1])).toBeLessThan(0.1);
  expect(errs).toEqual([]);
});
