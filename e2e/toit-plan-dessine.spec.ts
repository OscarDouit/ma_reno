import { test, expect, type Page } from '@playwright/test';
import { erreurs, menu } from './outils';

/* Plan de toiture : on y cale les pans sur le plan dessiné, avec ses vrais murs, jamais sur le plan importé (demande d'Oscar, 2026-12-25). */
const IMAGE = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="red"/></svg>');

/** Rez-de-chaussée avec une extension sans étage, un mur seul dehors et un plan importé très large ; un étage ; un sous-sol. */
async function maison(page: Page) {
  await page.goto('/?m=local'); await expect(page.locator('#plan')).toBeVisible();
  await page.evaluate(async (url) => {
    const db = await new Promise<IDBDatabase>((ok, ko) => { const r = indexedDB.open('ma-reno'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
    const tx = db.transaction('docs', 'readwrite'), s = tx.objectStore('docs'), put = (c: string, d: any) => s.put(d, `house/local/${c}/${d.id}`);
    const bg = { url, iw: 400, ih: 300, x: -20, y: -15, w: 60, op: 0.6, cal: true };
    put('levels', { id: 'l0', n: 'Sous-sol', h: 2.2, o: -1, ground: false });
    put('levels', { id: 'l1', n: 'Rez-de-chaussée', h: 2.5, o: 0, ground: true, bg });
    put('levels', { id: 'l2', n: 'Étage', h: 2.5, o: 1, ground: false, bg });
    const R = (id: string, lvl: string, n: string, type: string, x: number, y: number, w: number, d: number) => put('rooms', { id, lvl, n, type, x, y, w, d });
    R('r0', 'l0', 'Cave', 'cave', 0, 0, 3, 3);
    R('r1', 'l1', 'Séjour', 'sejour', 0, 0, 5, 4); R('r2', 'l1', 'Cuisine', 'cuisine', 0, 4, 5, 3); R('r3', 'l1', 'Garage', 'garage', 5, 0, 4, 4);
    R('r4', 'l2', 'Chambre', 'chambre', 0, 0, 5, 4); R('r5', 'l2', 'Bain', 'sdb', 0, 4, 5, 3);
    put('walls', { id: 'w1', lvl: 'l1', k: 'cloison', a: [7, 5.5], b: [9, 5.5], t: 0.2 });
    await new Promise((ok) => (tx.oncomplete = ok));
  }, IMAGE);
  await page.goto('/?m=local'); await expect(page.locator('#plan [data-room]').first()).toBeVisible();
}
const cadre = (page: Page) => page.evaluate(() => (document.querySelector('#plan') as any).viewBox.baseVal.width);

test('la toiture montre les murs dessinés, sans le plan importé', async ({ page }) => {
  const errs = erreurs(page); await maison(page);
  await expect(page.locator('#plan image')).toHaveCount(1); const large = await cadre(page);
  if (process.env.VUES) await page.waitForTimeout(600);
  if (process.env.VUES) await page.screenshot({ path: `${process.env.VUES}/plan.png` });
  await menu(page, '#tools [data-roofed]');
  await expect(page.locator('#plan [data-soustoit]')).toHaveCount(1);
  await expect(page.locator('#plan image')).toHaveCount(0);
  await expect.poll(() => cadre(page), 'le cadrage ne compte plus l\'image').toBeLessThan(large / 1.5);
  // façades hachurées, et le mur seul
  expect(await page.locator('#plan [data-soustoit] [fill="url(#hpw)"]').count()).toBeGreaterThan(6);
  await expect(page.locator('#plan [data-soustoit] line[y1="5.5"][y2="5.5"]')).not.toHaveCount(0);
  // noms : l'étage, et l'extension qui n'a rien au-dessus ; ni le rez-de-chaussée couvert, ni le sous-sol
  expect((await page.locator('#plan [data-nomstoit] text').allTextContents()).sort()).toEqual(['Bain', 'Chambre', 'Garage']);
  if (process.env.VUES) await page.waitForTimeout(600);
  if (process.env.VUES) await page.screenshot({ path: `${process.env.VUES}/toit.png` });
  await menu(page, '#tools [data-roofed]'); await expect(page.locator('#plan image')).toHaveCount(1);
  expect(errs).toEqual([]);
});

test('un toit tracé se cale sur la face extérieure des murs dessinés', async ({ page }) => {
  const errs = erreurs(page); await maison(page);
  await menu(page, '#tools [data-roofed]'); await page.click('#tools [data-radd=sec]');
  const px = (x: number, y: number) => page.evaluate(([x, y]) => { const s = document.querySelector('#plan') as any, p = s.createSVGPoint(); p.x = x; p.y = y; const q = p.matrixTransform(s.getScreenCTM()); return [q.x, q.y]; }, [x, y]);
  // à 8 cm des angles du garage : façades de 30 cm, donc de -0,30 à 9,30 et de -0,30 à 4,30
  const a = await px(9.36, -0.36), b = await px(5.05, 4.36);
  await page.mouse.move(a[0], a[1]); await page.mouse.down(); await page.mouse.move(b[0] - 20, b[1] - 20, { steps: 4 }); await page.mouse.move(b[0], b[1], { steps: 3 }); await page.mouse.up();
  await expect(page.locator('#plan [data-rsec]')).not.toHaveCount(1);
  const lu = await page.locator('#plan [data-rsec]').evaluateAll((L) => L.map((e) => ['x', 'y', 'width', 'height'].map((k) => +e.getAttribute(k)!)));
  const pan = lu.find(([x, y, w]) => Math.abs(x + w - 9.3) < 0.011 && Math.abs(y + 0.3) < 0.011 && x > 4);
  expect(pan, JSON.stringify(lu)).toBeTruthy(); expect(pan![1] + pan![3]).toBeCloseTo(4.3, 2);
  if (process.env.VUES) await page.waitForTimeout(600);
  if (process.env.VUES) await page.screenshot({ path: `${process.env.VUES}/toit-cale.png` });
  expect(errs).toEqual([]);
});
