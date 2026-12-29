import { test, expect, type Page } from '@playwright/test';
import { erreurs } from './outils';

/* Tuiles en volume (demande d'Oscar, 2026-12-28) : motif à plat de loin, chaque tuile de près, choisi quand la vue s'arrête. */
const etat = (page: Page) => page.evaluate(() => { const T = (window as any).__app.scene3d.G3.toit; return T ? [T.plein, T.pans.length] : null; });
async function ouvrir(page: Page, roof: object) {
  await page.goto('/?m=exemple&debug'); await page.waitForFunction(() => (window as any).__app?.state.S.ready);
  await page.click('nav [data-go=maison]'); await page.waitForFunction(() => (window as any).__app.scene3d.G3.fitted && document.getElementById('busy')?.hidden);
  await page.evaluate((roof) => { const a = (window as any).__app; a.state.C.meta = { ...a.state.meta(), roof }; Object.assign(a.state.S, { roof: true, view3: 'all' }); a.scene3d.build3(true); }, roof);
}
/** Place l'œil à d mètres du milieu du toit. */
const oeil = (page: Page, d: number) => page.evaluate((d) => { const { G3 } = (window as any).__app.scene3d, c = G3.toit.box.getCenter(G3.ctl.target.clone()); G3.ctl.minDistance = 1; G3.ctl.maxDistance = 500; G3.ctl.target.copy(c); G3.cam.position.set(c.x + d * .6, c.y + d * .5, c.z + d * .62); G3.ctl.update(); }, d);

test('les tuiles prennent du volume de près, sur les quatre pans, et la vue de loin reste légère', async ({ page }) => {
  const errs = erreurs(page); await ouvrir(page, { type: '4p', mat: 'tmec', tei: '', pente: 32 });
  await oeil(page, 60); await page.waitForTimeout(600); expect(await etat(page)).toEqual([false, 4]);
  await oeil(page, 14); await expect.poll(() => etat(page)).toEqual([true, 4]);
  // une modification de près garde les tuiles, sans les refaire
  await page.evaluate(() => (window as any).__app.scene3d.build3()); expect(await etat(page)).toEqual([true, 4]);
  await oeil(page, 60); await expect.poll(() => etat(page)).toEqual([false, 4]);
  expect(errs).toEqual([]);
});

test('une maison enregistrée avec l\'ancienne tuile canal garde son nom dans la liste', async ({ page }) => {
  const errs = erreurs(page); await page.goto('/?m=local'); await expect(page.locator('#plan')).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok, ko) => { const r = indexedDB.open('ma-reno'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
    const tx = db.transaction('docs', 'readwrite'), s = tx.objectStore('docs'), put = (c: string, d: any) => s.put(d, `house/local/${c}/${d.id}`);
    put('levels', { id: 'l1', n: 'Rez-de-chaussée', h: 2.5, o: 0, ground: true }); put('rooms', { id: 'r1', lvl: 'l1', n: 'Séjour', type: 'sejour', x: 0, y: 0, w: 5, d: 7 }); put('rooms', { id: 'r2', lvl: 'l1', n: 'Cuisine', type: 'cuisine', x: 5, y: 0, w: 4, d: 4 }); put('rooms', { id: 'r3', lvl: 'l1', n: 'Bureau', type: 'bureau', x: 5, y: 4, w: 4, d: 3 });
    put('meta', { id: 'house', roof: { secs: [{ id: 'main', n: 'Maison', x0: -.3, y0: -.3, x1: 9.3, y1: 7.3, type: '2p', dir: 'x', flip: false, pente: 30, deb: .4, mat: 'tcanal', matP: '', ph: 'garde', rid: .5 }] } });
    await new Promise((ok) => (tx.oncomplete = ok));
  });
  await page.goto('/?m=local'); await expect(page.locator('#plan [data-room]').first()).toBeVisible(); await page.click('#tools [data-roofed]'); await expect(page.locator('#sc h2')).toHaveText('Toiture'); await page.locator('#sc [data-rsel]').first().click();
  const e = page.locator('#sc [data-tr="mat"]'); if (await e.getAttribute('aria-expanded') !== 'true') await e.click();
  await expect(e).toContainText('tige de botte'); await expect(page.locator('#sc [data-rsf="mat:tcanal"]')).toHaveAttribute('aria-pressed', 'true');
  expect(errs).toEqual([]);
});
