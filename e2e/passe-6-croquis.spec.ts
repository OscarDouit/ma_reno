import { test, expect, type Page } from '@playwright/test';
import { erreurs, exempleSansTravaux, vers, piece } from './outils';

// Demandes d'Oscar du 25 décembre : menu flottant avec un croquis coté, des couleurs par famille, et partout le même espacement.

const fm = (p: Page, q = '') => p.locator(`#fmenu ${q}`);
const boite = async (p: Page, q: string) => (await p.locator(q).first().boundingBox())!;
async function plan(page: Page) { await exempleSansTravaux(page); await vers(page, 'plan'); await expect(page.locator('#plan [data-room]').first()).toBeAttached(); await page.waitForTimeout(400); }
async function ouverture(page: Page, id: string) { const b = await boite(page, `#plan [data-open="${id}"]`); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await expect(fm(page, '[data-of=w]')).toBeVisible(); }

/** Écarts en pixels : autour de chaque trait, entre deux lignes d'une liste, sous la dernière ligne ; et ce qui ne tient pas. */
const mesures = () => {
  const c = document.querySelector('#fmenu .fm-c')!, vu = (e: Element) => e.checkVisibility(), r1 = (x: number) => Math.round(x * 10) / 10;
  const traits: number[] = [], lignes: number[] = [];
  for (const s of c.querySelectorAll(':scope > .fm-s, :scope > .fm-d')) {
    const R = s.getBoundingClientRect(), V = [...s.querySelectorAll('.fm-lo, .fm-gt, .fm-f, .fm-ct')].filter(vu).map((e) => e.getBoundingClientRect());
    traits.push(r1(Math.min(...V.map((v) => v.top)) - R.top - 1), r1(R.bottom - Math.max(...V.map((v) => v.bottom))));
    const L = [...s.querySelectorAll('.fm-li .fm-lo, summary .fm-lo')].filter(vu).map((e) => e.getBoundingClientRect());
    for (let i = 1; i < L.length; i++) if (L[i].top !== L[i - 1].top) lignes.push(r1(L[i].top - L[i - 1].bottom));
  }
  const q = c.querySelector('.fm-cq')!.getBoundingClientRect(), s0 = c.querySelector('.fm-s')!.getBoundingClientRect();
  return { traits: [...new Set([...traits, r1(s0.top - q.bottom)])], lignes: [...new Set(lignes)], defile: c.scrollHeight - c.clientHeight, coupes: [...c.querySelectorAll<HTMLInputElement>('.fm-cq input')].filter((e) => e.scrollWidth > e.clientWidth).length };
};
const uniforme = { traits: [14], lignes: [14], defile: 0, coupes: 0 };

test('même espacement partout, sans défiler : porte, fenêtre, mur, pièce, escalier', async ({ page }) => {
  const errs = erreurs(page); await plan(page);
  const ids = await page.locator('#plan [data-open]').evaluateAll((L) => L.map((e) => (e as SVGElement).dataset.open!));
  const vus = new Set<string>();
  for (const id of ids) {
    await page.keyboard.press('Escape'); await page.locator(`#plan [data-open="${id}"]`).first().dispatchEvent('pointerover');
    const b = await boite(page, `#plan [data-open="${id}"]`); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(80);
    if (!await fm(page).isVisible()) continue;
    vus.add((await fm(page, 'h2').textContent())!); expect(await page.evaluate(mesures), id).toEqual(uniforme);
  }
  expect(vus.size).toBeGreaterThan(2);
  const s = await boite(page, '#plan g[data-room="r-sejour"]');
  await page.keyboard.press('Escape'); await page.mouse.click(s.x + s.width * .3, s.y + s.height);
  await expect(fm(page, 'h2')).toHaveText('Mur intérieur'); expect(await page.evaluate(mesures)).toEqual(uniforme);
  await page.keyboard.press('Escape'); await page.mouse.click(s.x + s.width, s.y + s.height * .3);
  await expect(fm(page, 'h2')).toHaveText('Mur intérieur'); expect(await page.evaluate(mesures)).toEqual(uniforme);
  await page.keyboard.press('Escape'); await piece(page, 'r-sejour');
  await expect(fm(page, 'h2')).toHaveText('Séjour'); expect(await page.evaluate(mesures)).toEqual(uniforme);
  await page.keyboard.press('Escape'); const e = await boite(page, '#plan [data-item=i-ex0]'); await page.mouse.click(e.x + e.width / 2, e.y + e.height / 2);
  await expect(fm(page, 'h2')).toHaveText('Escalier'); expect(await page.evaluate(mesures)).toEqual(uniforme);
  expect(errs).toEqual([]);
});

test('croquis d\'une ouverture : chaque mesure à la place qu\'elle a sur le plan', async ({ page }) => {
  await plan(page);
  const ids = await page.locator('#plan [data-open]').evaluateAll((L) => L.map((e) => (e as SVGElement).dataset.open!)); let h = 0, v = 0;
  for (const id of ids) {
    await page.keyboard.press('Escape'); const b = await boite(page, `#plan [data-open="${id}"]`); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(80);
    if (!await fm(page, '[data-of=dl]').isVisible()) continue;
    const [l, w, r] = [await boite(page, '#fmenu [data-of=dl]'), await boite(page, '#fmenu [data-of=w]'), await boite(page, '#fmenu [data-of=dr]')];
    if ((await fm(page).textContent())!.includes('À gauche')) { h++; expect(l.x).toBeLessThan(w.x); expect(w.x).toBeLessThan(r.x); expect(l.y).toBe(r.y); }
    else { v++; expect(l.y).toBeLessThan(w.y); expect(w.y).toBeLessThan(r.y); expect(l.x).toBe(r.x); }
  }
  expect(h).toBeGreaterThan(0); expect(v).toBeGreaterThan(0);
});

test('la rubrique repliée dit sa valeur actuelle, et la suit', async ({ page }) => {
  await plan(page); await ouverture(page, 'o-ex0');
  const modele = fm(page, '[data-fmd=modele] summary small');
  await fm(page, '[data-fmd=modele] summary').click(); const L = fm(page, '[data-okind="baie"]'); await L.click();
  await expect(modele).toHaveText('Baie coulissante');
});

test('au doigt et sur petit écran, les champs du croquis restent grands et entiers', async ({ browser }) => {
  for (const o of [{ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true }, { viewport: { width: 820, height: 1000 } }]) {
    const c = await browser.newContext({ ...o, baseURL: 'http://localhost:4173' }), page = await c.newPage(); await plan(page);
    await piece(page, 'r-sejour'); await expect(fm(page, '[data-rf=w]')).toBeVisible();
    const etat = () => page.evaluate(() => { const q = document.querySelector('#fmenu .fm-cq')!, R = q.getBoundingClientRect(); return [...q.querySelectorAll('input')].map((e) => { const r = e.getBoundingClientRect(); return r.height >= 43.9 && r.left >= R.left && r.right <= R.right && r.bottom <= R.bottom && r.top >= R.top; }); });
    expect(await etat()).toEqual([true, true, true]);
    await c.close();
  }
});
