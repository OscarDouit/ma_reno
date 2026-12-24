import type { Page } from '@playwright/test';
import { test, expect } from './base-simulee';
import { erreurs, exemple } from './outils';

// Lot 4B (audit passe 4, Q47) : déplacer la vue ou survoler avec un outil ne redessine pas tout le plan.

async function plan(page: Page) {
  await exemple(page);
  await page.click('nav [data-go=plan]');
  await expect(page.locator('#plan [data-room]').first()).toBeVisible();
}
const centre = async (page: Page) => { const b = (await page.locator('#plan').boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as const; };
const cadre = (page: Page) => page.locator('#plan').evaluate((p) => p.getAttribute('viewBox')!.split(' ').map(Number));
/** Compte les dessins complets du plan : chacun remplace le quadrillage, enfant direct du dessin. */
const compter = (page: Page) => page.evaluate(() => {
  const w = window as any; w.__dessins = 0; w.__obs?.disconnect();
  w.__obs = new MutationObserver((l) => { w.__dessins += l.filter((m) => [...m.addedNodes].some((n) => (n as Element).matches?.('[data-bg]'))).length; });
  w.__obs.observe(document.querySelector('#plan')!, { childList: true });
});
const dessins = (page: Page) => page.evaluate(() => (window as any).__dessins as number);
/** Le quadrillage couvre tout le cadre. */
const couvert = (page: Page) => page.locator('#plan').evaluate((p) => {
  const v = p.getAttribute('viewBox')!.split(' ').map(Number), g = p.querySelector('[data-bg]')!, n = (k: string) => +g.getAttribute(k)!, e = 1e-6;
  return n('x') <= v[0] + e && n('y') <= v[1] + e && n('x') + n('width') >= v[0] + v[2] - e && n('y') + n('height') >= v[1] + v[3] - e;
});
/** Au repos, le dessin est exactement celui qu'un dessin complet donnerait. */
const aJour = (page: Page) => page.evaluate(async () => {
  const p = document.querySelector('#plan')!, a = p.innerHTML;
  document.querySelector('#stage')!.setAttribute('style', 'width:calc(100% - 1px)');
  await new Promise((r) => setTimeout(r, 300));
  document.querySelector('#stage')!.removeAttribute('style');
  await new Promise((r) => setTimeout(r, 300));
  return p.innerHTML === a;
});

test('glisser la vue ne change que le cadre, puis le plan est redessiné une fois', async ({ page }) => {
  const errs = erreurs(page);
  await plan(page);
  const [x, y] = await centre(page), v0 = await cadre(page);
  await page.mouse.move(x, y);
  await compter(page);
  await page.mouse.down({ button: 'middle' });
  await page.mouse.move(x + 160, y + 90, { steps: 12 });
  expect(await dessins(page)).toBe(0);
  const v1 = await cadre(page);
  expect(v1[0]).toBeLessThan(v0[0] - .5); expect(v1[1]).toBeLessThan(v0[1] - .3);
  expect(v1[2]).toBeCloseTo(v0[2], 6);
  expect(await couvert(page)).toBe(true);
  await page.mouse.up({ button: 'middle' });
  expect(await dessins(page)).toBe(1);
  expect(await cadre(page)).toEqual(v1);
  expect(await aJour(page)).toBe(true);
  expect(errs).toEqual([]);
});

test('Échap pendant le geste rend la vue de départ', async ({ page }) => {
  await plan(page);
  const [x, y] = await centre(page), v0 = await cadre(page);
  await page.mouse.move(x, y);
  await page.mouse.down({ button: 'middle' });
  await page.mouse.move(x + 160, y + 90, { steps: 6 });
  await page.keyboard.press('Escape');
  (await cadre(page)).forEach((n, i) => expect(n).toBeCloseTo(v0[i], 6));
  await page.mouse.up({ button: 'middle' });
});

test('défiler puis zoomer à la molette : le dessin est à jour après une pause', async ({ page }) => {
  await plan(page);
  const [x, y] = await centre(page), v0 = await cadre(page);
  await page.mouse.move(x, y);
  await compter(page);
  for (let i = 0; i < 8; i++) await page.mouse.wheel(15, 5);
  await expect.poll(async () => (await cadre(page))[0]).toBeGreaterThan(v0[0] + .5);
  await expect.poll(() => dessins(page)).toBeGreaterThan(0);
  const larg = (await cadre(page))[2];
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -60);
  await expect.poll(async () => (await cadre(page))[2]).toBeLessThan(larg * .6);
  expect(await couvert(page)).toBe(true);
  await page.waitForTimeout(600);
  // les traits gardent leur épaisseur à l'écran : le quadrillage a la même, un pixel
  const px = await page.locator('#plan').evaluate((p) => +p.querySelector('#g1 path')!.getAttribute('stroke-width')! / (p.getAttribute('viewBox')!.split(' ').map(Number)[2] / document.querySelector('#stage')!.clientWidth));
  expect(px).toBeCloseTo(1, 4);
  await expect(page.locator('#tools .zfit')).toHaveText(/^\d+%$/);
  expect(await aJour(page)).toBe(true);
});

for (const [outil, couche] of [['door', 'open'], ['win', 'open'], ['wall', 'wall'], ['stair', 'stair'], ['struct', 'struct'], ['metre', 'metre'], ['cote', 'cote']]) {
  test(`survoler avec l'outil ${outil} ne redessine que son aperçu`, async ({ page }) => {
    const errs = erreurs(page);
    await plan(page);
    // certains outils sont repliés dans « Plus » : la touche ou le bouton, même résultat
    await page.evaluate((t) => (document.querySelector(`#tools [data-tool=${t}]`) as HTMLElement).click(), outil);
    const b = (await page.locator('#plan [data-room]').first().locator('rect').first().boundingBox())!, g = page.locator(`#plan [data-ghost=${couche}]`);
    await page.mouse.move(b.x + b.width / 2, b.y + 40);
    await compter(page);
    await page.mouse.move(b.x + b.width / 2, b.y + 4, { steps: 4 });
    const a0 = await g.innerHTML();
    expect(a0).toMatch(/<(path|circle|rect|line|polygon)/);
    await page.mouse.move(b.x + b.width / 2 + 60, b.y + 4, { steps: 6 });
    expect(await g.innerHTML()).not.toBe(a0);
    expect(await dessins(page)).toBe(0);
    expect(await aJour(page)).toBe(true);
    // la souris sort du plan : l'aperçu de pose disparaît
    if (['door', 'win', 'wall', 'stair'].includes(outil)) { await page.locator('#sheet').hover(); await expect(g).toBeEmpty(); }
    expect(errs).toEqual([]);
  });
}

test("après un survol, le clic pose la fenêtre là où l'aperçu la montrait", async ({ page }) => {
  await plan(page);
  const noms = () => page.locator('#plan [data-open]').evaluateAll((l) => l.map((e) => e.getAttribute('data-open')!));
  const avant = await noms();
  await page.evaluate(() => (document.querySelector('#tools [data-tool=win]') as HTMLElement).click());
  const b = (await page.locator('#plan [data-room]').first().locator('rect').first().boundingBox())!, milieu = (r: { x: number; y: number; width: number; height: number }) => [r.x + r.width / 2, r.y + r.height / 2];
  // le long du mur du haut, jusqu'au premier endroit libre
  let a: number[] | null = null;
  for (let k = .1; k < 1 && !a; k += .05) {
    await page.mouse.move(b.x + b.width * k, b.y + 3);
    if (!(await page.locator('#plan [data-ghost=open]').innerHTML()).includes('acc')) continue;
    a = milieu((await page.locator('#plan [data-ghost=open] > g').boundingBox())!); // la fenêtre, sans ses distances aux coins
    await page.mouse.click(b.x + b.width * k, b.y + 3);
    await page.waitForTimeout(300);
    if ((await noms()).length === avant.length) a = null;
  }
  expect(a).not.toBeNull();
  const neuve = (await noms()).filter((n) => !avant.includes(n));
  expect(neuve).toHaveLength(1);
  const p = milieu((await page.locator(`#plan [data-open="${neuve[0]}"]`).boundingBox())!);
  expect(Math.hypot(p[0] - a![0], p[1] - a![1])).toBeLessThan(12);
});

test.describe('au doigt', () => {
  test.use({ viewport: { width: 1194, height: 834 }, hasTouch: true });
  test('pincer zoome sans redessiner à chaque pas, et le plan est à jour à la fin', async ({ page }) => {
    await plan(page);
    const [x, y] = await centre(page), v0 = await cadre(page), cdp = await page.context().newCDPSession(page);
    const doigts = (type: string, d: number) => cdp.send('Input.dispatchTouchEvent', { type: type as any, touchPoints: type === 'touchEnd' ? [] : [{ x: x - d, y, id: 1 }, { x: x + d, y, id: 2 }] });
    await doigts('touchStart', 60);
    for (let d = 65; d <= 130; d += 5) await doigts('touchMove', d);
    await expect.poll(async () => (await cadre(page))[2]).toBeLessThan(v0[2] * .6);
    expect(await couvert(page)).toBe(true);
    await doigts('touchEnd', 0);
    await page.waitForTimeout(400);
    expect(await aJour(page)).toBe(true);
  });
  test('faire défiler au doigt ne redessine pas le plan pendant le geste', async ({ page }) => {
    await plan(page);
    const [x, y] = await centre(page), v0 = await cadre(page), cdp = await page.context().newCDPSession(page);
    const doigt = (type: string, dx: number) => cdp.send('Input.dispatchTouchEvent', { type: type as any, touchPoints: type === 'touchEnd' ? [] : [{ x: x + dx, y, id: 1 }] });
    await doigt('touchStart', 0);
    await compter(page);
    for (let d = 12; d <= 120; d += 12) await doigt('touchMove', d);
    await expect.poll(async () => (await cadre(page))[0]).toBeLessThan(v0[0] - .5);
    expect(await dessins(page)).toBe(0);
    await doigt('touchEnd', 0);
    await expect.poll(() => dessins(page)).toBeGreaterThan(0);
    expect(await aJour(page)).toBe(true);
  });
});
