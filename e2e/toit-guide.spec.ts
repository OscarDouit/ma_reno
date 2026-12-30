import { test, expect, type Page } from '@playwright/test';
import { erreurs, menu } from './outils';

/* Toiture guidée (demande d'Oscar, 2026-12-28) : une liste qui s'ouvre sur place, un numéro et une couleur par toit, la maison en 3D dans une vignette. */
async function maison(page: Page) {
  await page.goto('/?m=local'); await expect(page.locator('#plan')).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok, ko) => { const r = indexedDB.open('ma-reno'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
    const tx = db.transaction('docs', 'readwrite'), s = tx.objectStore('docs'), put = (c: string, d: any) => s.put(d, `house/local/${c}/${d.id}`);
    put('levels', { id: 'l1', n: 'Rez-de-chaussée', h: 2.5, o: 0, ground: true }); put('levels', { id: 'l2', n: 'Étage', h: 2.5, o: 1, ground: false });
    const R = (id: string, lvl: string, n: string, type: string, x: number, y: number, w: number, d: number) => put('rooms', { id, lvl, n, type, x, y, w, d });
    R('r1', 'l1', 'Séjour', 'sejour', 0, 0, 7, 6); R('r2', 'l1', 'Cuisine', 'cuisine', 7, 0, 5, 8); R('r3', 'l1', 'Garage', 'garage', 12, 1, 4, 5);
    R('e1', 'l2', 'Chambre', 'chambre', 0, 0, 7, 6); R('e2', 'l2', 'Bureau', 'bureau', 7, 0, 5, 8);
    await new Promise((ok) => (tx.oncomplete = ok));
  });
  await page.goto('/?m=local'); await expect(page.locator('#plan [data-room]').first()).toBeVisible();
}
const entrer = async (page: Page) => { await menu(page, '#tools [data-roofed]'); await expect(page.locator('#sc [data-tl]').first()).toBeVisible(); await expect(page.locator('#toit3 canvas')).toBeVisible({ timeout: 40_000 }); };

test('chaque partie de la maison choisit son toit, les numéros suivent dans la liste et sur le plan', async ({ page }) => {
  const errs = erreurs(page); await maison(page); await entrer(page);
  const T = page.locator('#sc [data-rsel]'), N = page.locator('#plan [data-numtoit]');
  await expect(T).toHaveCount(2); await expect(N).toHaveCount(2);
  for (const e of [T.nth(0).locator('.tn'), T.nth(1).locator('.tn')]) expect(await e.evaluate((x) => { const c = getComputedStyle(x), r = x.getBoundingClientRect(); return [c.backgroundColor, r.width === r.height, c.borderRadius] })).toEqual(['rgb(255, 91, 31)', true, '50%']);
  await page.click('#sc [data-tr="p-r3"]'); await page.click('#sc [data-tp="r3|main"]');
  await expect(T).toHaveCount(1); await expect(N).toHaveCount(1); await expect(page.locator('#sc')).toContainText('Les murs de « Garage » montent jusqu\'au toit 1');
  await page.click('#hundo'); await expect(T).toHaveCount(2);
  await page.click('#sc [data-tr="p-av1"]'); await page.click('#sc [data-tp="av1|own"]'); await expect(T).toHaveCount(3); await expect(N).toHaveCount(3);
  // à la main, sans doublon ni toit oublié : 1, 2, 3
  expect(await T.locator('.tn').allTextContents()).toEqual(['1', '2', '3']);
  expect(errs).toEqual([]);
});

test('la liste s\'ouvre sur place, bien alignée, avec le type exact de couverture', async ({ page }) => {
  const errs = erreurs(page); await maison(page); await entrer(page);
  await page.locator('#sc [data-rsel]').first().click();
  for (const k of ['forme', 'mes', 'mat', 'ph']) { const e = page.locator(`#sc [data-tr="${k}"]`); if (await e.getAttribute('aria-expanded') !== 'true') await e.click(); await expect(page.locator(`#sc [data-tr="${k}"]`)).toHaveAttribute('aria-expanded', 'true'); }
  await expect(page.locator('#sc select')).toHaveCount(0); // sept couvertures courantes, le reste sous « Toutes les couvertures »
  const M = page.locator('#sc [data-rsf^="mat:"]'); await expect(M.filter({ visible: true })).toHaveCount(7);
  await page.click('#sc .tplus summary'); await expect(M.filter({ visible: true })).toHaveCount(28);
  const bords = await page.locator('#sc .ts :is(.tsh,.tl)>span').evaluateAll((L) => [...new Set(L.map((e) => Math.round(e.getBoundingClientRect().left)))]); expect(bords.length, bords.join()).toBe(1);
  await page.click('#sc [data-rsf="mat:tcanp"]'); await expect(page.locator('#sc [data-tr="mat"]')).toContainText('Tuile canal'); await expect(page.locator('#sc [data-rsf="mat:tcanal"]')).toHaveCount(0);
  // pente et haut du toit se suivent ; une valeur impossible est refusée avec la raison
  const pente = page.locator('#sc [data-rsv="pente"]'), haut = page.locator('#sc [data-rsv="haut"]'), avant = await haut.inputValue();
  await pente.fill('30'); await pente.press('Enter'); await expect(haut).not.toHaveValue(avant); await haut.fill(avant); await haut.press('Enter'); await expect(pente).toHaveValue(/^(40|39,9|40,0)/);
  await pente.fill('95'); await pente.press('Enter'); await expect(page.locator('#sc .ferr')).toBeVisible();
  expect(errs).toEqual([]);
});

test('le bouton de la vignette reste à la même place et échange le plan et la 3D', async ({ page }) => {
  const errs = erreurs(page); await maison(page); await entrer(page);
  const b = page.locator('#toit3b'), ou = () => b.boundingBox(), a = await ou(), l = async (s: string) => (await page.locator(s).boundingBox())!.width;
  expect(await l('#toit3')).toBeLessThan(400); await b.click(); await expect.poll(() => l('#toit3')).toBeGreaterThan(800); expect(await l('#plan')).toBeLessThan(400); expect(await ou()).toEqual(a);
  // la vignette est en bas à droite du plan, à côté de la fiche ; la scène agrandie continue derrière la fiche
  const bord = async (s: string) => { const r = (await page.locator(s).boundingBox())!; return [r.x + r.width, r.y + r.height]; }, f = (await page.locator('#sheet').boundingBox())!, v = page.viewportSize()!;
  const [d, bas] = await bord('#plan'); expect(d).toBeLessThanOrEqual(f.x); expect(f.x - d).toBeLessThan(20); expect(v.height - bas).toBeLessThan(20); expect((await bord('#toit3'))[0]).toBe(v.width);
  await b.click(); await expect.poll(() => l('#toit3')).toBeLessThan(400); expect(await l('#plan')).toBeGreaterThan(800); expect(await ou()).toEqual(a);
  await menu(page, '#tools [data-lvl=l1]'); await expect(b).toBeHidden(); await expect(page.locator('#toit3')).toBeHidden(); await expect(page.locator('#plan')).toBeVisible();
  expect(errs).toEqual([]);
});
