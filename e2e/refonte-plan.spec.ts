import { test, expect, type Page } from '@playwright/test';
import { erreurs, exemple, menu, partie, piece, vers } from './outils';

// Refonte, étape 2 : un plan simple. Les niveaux, les calques et les outils moins courants sont dans des menus ; tout se règle dans une seule fiche, à droite.

async function plan(page: Page) { await exemple(page); await vers(page, 'plan'); await expect(page.locator('#plan [data-room]').first()).toBeAttached(); await page.waitForTimeout(400); }
const visibles = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('button, input, select, a[href], summary')].filter((e) => { const r = e.getBoundingClientRect(); return e.checkVisibility({ visibilityProperty: true }) && r.width > 1 && r.height > 1 && r.right > 0 && r.bottom > 0 && r.top < innerHeight; }).length);

test('au repos, une trentaine de commandes au plus, et la colonne est vide', async ({ page }) => {
  const errs = erreurs(page); await plan(page);
  expect(await visibles(page)).toBeLessThanOrEqual(30); // 60 avant la refonte
  await expect(page.locator('#fmenu')).toBeHidden();
  for (const q of ['.etr', '#sc .rooms', '#sc .acts']) await expect(page.locator(q).first()).toBeHidden();
  expect(errs).toEqual([]);
});

test('ce que montrait la colonne se retrouve : fiche de la maison, murs et hauteurs, plan à décalquer, PDF', async ({ page }) => {
  await plan(page);
  await page.click('#brand');
  await expect(page.locator('#sc summary').filter({ hasText: 'Façades' }).first()).toBeVisible();
  for (const t of ['Surfaces', 'Vérification', 'Niveaux']) await expect(page.locator('#sc').getByRole('heading', { name: t, exact: true })).toBeVisible();
  await expect(page.locator('#sc [data-addup]')).toBeVisible();
  await vers(page, 'plan'); await page.keyboard.press('Escape');
  await menu(page, '#tools [data-nivset]'); await expect(page.locator('#fmenu [data-lf=ext]')).toBeVisible(); await expect(page.locator('#fmenu [data-unit=cm]')).toBeVisible();
  await page.click('[data-fmferme]'); await expect(page.locator('#fmenu')).toBeHidden();
  await menu(page, '#tools [data-calque]'); await expect(page.locator('#sc h2')).toHaveText('Partir d\'un plan existant');
  await page.click('#hmenu'); await page.click('[data-hm=pdf]'); await expect(page.locator('#sc [data-pdf]')).toBeVisible();
});

test('Échap ferme les menus du plan sans lâcher la pièce choisie ; un clic passe d\'un menu à l\'autre', async ({ page }) => {
  await plan(page); await piece(page, 'r-sejour'); await expect(page.locator('#fmenu h2')).toHaveText('Séjour');
  const M = [['[data-lvlmenu]', '.tz-lvl'], ['[data-disp]', '.dispm'], ['[data-tmenu=plus]', '.tmw-plus .tmenu']];
  for (const [b, l] of M) {
    await page.click(`#tools ${b}`); await expect(page.locator(`#tools ${l}`)).toBeVisible();
    await page.keyboard.press('Escape'); await expect(page.locator(`#tools ${l}`)).toBeHidden();
    await expect(page.locator('#fmenu h2')).toHaveText('Séjour');
  }
  // l'appui qui ferme un menu ne perd pas le clic
  await page.click('#tools [data-tmenu=plus]'); await page.click('#tools [data-lvlmenu]'); await expect(page.locator('#tools .tz-lvl')).toBeVisible();
  await page.click('#tools [data-disp]'); await expect(page.locator('#tools .dispm')).toBeVisible(); await expect(page.locator('#tools .tz-lvl')).toBeHidden();
  await page.click('#tools [data-tool=wall]'); await expect(page.locator('#tools [data-tool=wall]')).toHaveAttribute('aria-pressed', 'true');
});

test('l\'outil se pose quand on change d\'écran', async ({ page }) => {
  await plan(page); await page.click('#tools [data-tool=door]'); await expect(page.locator('#fmenu h2')).toHaveText('Porte');
  await vers(page, 'budget'); await vers(page, 'plan');
  await expect(page.locator('#tools [data-tool=select]')).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('#fmenu')).toBeHidden();
});

test('une porte entre deux pièces : la fiche s\'ouvre aussitôt, sur « Dessin »', async ({ page }) => {
  const errs = erreurs(page); await plan(page);
  const D = page.locator('#plan [data-open]'), n = await D.count(), b = (await page.locator('#plan g[data-room="r-sejour"]').boundingBox())!;
  await page.click('#tools [data-tool=door]'); await page.mouse.click(b.x + b.width, b.y + b.height * .3);
  await expect(D).toHaveCount(n + 1);
  await expect(page.locator('#fmenu [data-of=dl]')).toBeVisible(); await expect(page.locator('#fmenu [data-partie=dessin]')).toHaveAttribute('aria-pressed', 'true');
  await partie(page, 'travaux'); await expect(page.locator('#fmenu [data-of=dl]')).toBeHidden();
  expect(errs).toEqual([]);
});

/* La fiche se pose sur le plan : rien de réservé à droite, ni pendant le chargement, ni quand rien n'est choisi. */
const milieu = (page: Page, q: string) => page.locator(q).first().evaluate((e) => { const r = e.getBoundingClientRect(); return (r.left + r.right) / 2; });
test('au chargement, aucun volet d\'attente à droite et rien ne se décale', async ({ page }) => {
  await page.addInitScript(() => {
    const J = ((window as any).__vus = new Set<string>());
    const f = () => {
      const s = document.querySelector('#stage'), d = document.querySelector('#tools .tz-dock .grp'), k = document.querySelector('#sc .skel');
      if (s && document.querySelector('#app')) J.add('scène ' + Math.round(s.getBoundingClientRect().width));
      if (k && k.getBoundingClientRect().width) J.add('volet d\'attente');
      if (d && d.getBoundingClientRect().width) { const r = d.getBoundingClientRect(); J.add('barre ' + Math.round((r.left + r.right) / 2)); }
      requestAnimationFrame(f);
    }; requestAnimationFrame(f);
  });
  await page.setViewportSize({ width: 1858, height: 941 });
  await page.goto('/?m=exemple#plan'); await expect(page.locator('#plan [data-room]').first()).toBeAttached(); await expect(page.locator('#deux')).toBeVisible(); await page.waitForTimeout(500);
  expect(await page.evaluate(() => [...(window as any).__vus])).toEqual(['scène 1858', 'barre 929']);
});
for (const [w, h] of [[1858, 941], [1440, 900]]) test(`rien de choisi : la barre et le plan sont au milieu de l'écran, à ${w} px ; la fiche ne cache pas la maison`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); await plan(page);
  const maison = () => page.evaluate(() => { const R = [...document.querySelectorAll('#plan g[data-room]')].map((e) => e.getBoundingClientRect()); return [Math.min(...R.map((r) => r.left)), Math.max(...R.map((r) => r.right))]; });
  expect(Math.abs(await milieu(page, '#tools .tz-dock .grp') - w / 2)).toBeLessThan(2);
  const [a, b] = await maison(); expect(Math.abs((a + b) / 2 - w / 2)).toBeLessThan(12);
  await piece(page, 'r-cuisine'); await expect(page.locator('#fmenu h2')).toHaveText('Cuisine');
  await expect.poll(async () => (await maison())[1]).toBeLessThan((await page.locator('#sheet').boundingBox())!.x);
});
test('vue zoomée : la pièce choisie sous la fiche se dégage', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await plan(page);
  await page.click('#tools [data-zoom="1"]'); await page.click('#tools [data-zoom="1"]'); await page.waitForTimeout(400);
  const g = page.locator('#plan g[data-room="r-cuisine"]').first(), avant = (await g.boundingBox())!;
  const x = (await page.locator('#sheet').isVisible()) ? (await page.locator('#sheet').boundingBox())!.x : 1088;
  expect(avant.x + avant.width).toBeGreaterThan(x);
  await piece(page, 'r-cuisine');
  await expect.poll(async () => { const r = (await g.boundingBox())!; return r.x + r.width; }).toBeLessThanOrEqual(x);
});
test('prendre un outil ne déplace jamais le plan', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 800 }); await plan(page);
  const v = () => page.locator('#plan').getAttribute('viewBox'), a = await v();
  await page.locator('#plan').focus(); await page.keyboard.press('k'); await expect(page.locator('#fmenu')).toBeVisible(); await page.waitForTimeout(700); expect(await v()).toBe(a);
});
/* Un élément tout à droite : la fiche s'ouvre sous le doigt ou la souris. Le même appui ne doit rien actionner dedans. */
for (const [comment, tactile] of [['au doigt', true], ['en double clic', false]] as const) test(`la fiche qui s'ouvre sous le pointeur ne reçoit pas l'appui, ${comment}`, async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1194, height: 834 }, hasTouch: tactile, isMobile: tactile }), page = await ctx.newPage(); await plan(page);
  const n = await page.locator('#plan [data-room], #plan [data-open], #plan [data-item]').count(), g = page.locator('#plan g[data-room="r-cuisine"]').first();
  // la cuisine est glissée sous la place de la fiche, à hauteur de chacun de ses boutons
  for (const y of [300, 420, 500, 560, 600, 640, 680]) {
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.locator('#plan').focus(); await page.waitForTimeout(350);
    const b = (await g.boundingBox())!;
    const c = [b.x + b.width / 2, b.y + b.height / 2]; await page.mouse.move(c[0], c[1]); await page.mouse.down({ button: 'middle' }); await page.mouse.move(980, y, { steps: 4 }); await page.mouse.up({ button: 'middle' }); await page.waitForTimeout(250);
    if (tactile) await page.touchscreen.tap(985, y + 12); else await page.mouse.dblclick(985, y + 12);
    await page.waitForTimeout(250); await expect(page.locator('#hundo')).toBeDisabled(); expect(await page.locator('#plan [data-room], #plan [data-open], #plan [data-item]').count()).toBe(n);
  }
  await ctx.close();
});
