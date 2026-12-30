import { devices } from '@playwright/test';
import { test, expect } from './base-simulee';
import { erreurs, exemple, tel } from './outils';

// App posée sur l'écran d'accueil : iOS 26 floute le haut de la page, sauf si une barre fixe ou collée, opaque et large
// se trouve à 4 px du bord, au milieu. Chromium ne dessine pas ce flou : on vérifie la règle, pas l'image.
const { defaultBrowserType: _, ...TEL } = devices['iPhone 13'];

test('app installée : l\'en-tête est la barre opaque qu\'iOS attend, sans rien déplacer', async ({ browser }) => {
  const page = await (await browser.newContext(TEL)).newPage(), errs = erreurs(page);
  const haut = () => page.evaluate(() => {
    let e = document.elementFromPoint(innerWidth / 2, 4), flou = false;
    for (; e && !/fixed|sticky/.test(getComputedStyle(e).position); e = e.parentElement) flou ||= getComputedStyle(e).backdropFilter !== 'none';
    if (!e) return null;
    const c = getComputedStyle(e), r = e.getBoundingClientRect();
    return { barre: e.tagName, fond: c.backgroundColor, flou: flou || c.backdropFilter !== 'none', large: r.width >= innerWidth, y: r.y };
  });
  const places = () => page.evaluate(() => ['.app>header', '#homeb', '#hcher', '#haide', 'main', '#ptabs'].map((s) => { const r = document.querySelector(s)!.getBoundingClientRect(); return [s, r.x, r.y, r.width, r.height]; }));
  await exemple(page);
  expect(await haut()).toBeNull();
  const avant = await places();

  // le navigateur de test ne sait pas se dire « installé » : on allume les règles réservées à ce mode
  const n = await page.evaluate(() => [...document.styleSheets].flatMap((f) => [...f.cssRules]).filter((r): r is CSSMediaRule => r instanceof CSSMediaRule && /display-mode: ?standalone/.test(r.media.mediaText)).map((r) => { r.media.mediaText = 'all'; }).length);
  expect(n).toBeGreaterThan(0);
  const attendu = { barre: 'HEADER', fond: 'rgb(255, 255, 255)', flou: false, large: true, y: 0 };
  expect(await haut()).toEqual(attendu);
  expect(await places()).toEqual(avant);
  for (const o of ['maison', 'budget', 'travaux'] as const) {
    await tel.onglet(page, o);
    expect(await haut(), o).toEqual(attendu);
  }

  // une fiche ouverte passe toujours devant l'en-tête, avec son voile
  await page.locator('#pajout').tap();
  await expect(page.locator('.pfeu')).toBeVisible();
  expect(await page.evaluate(() => !!document.elementFromPoint(innerWidth / 2, 30)?.closest('header'))).toBe(false);
  await tel.fermer(page);
  // le menu « Partager ou imprimer » aussi
  await page.locator('#hmenu').tap();
  await expect(page.locator('#hmpop .hmx')).toBeVisible();
  await page.locator('#hmpop .hmx').tap();
  await expect(page.locator('#hmpop')).toHaveCount(0);
  expect(errs).toEqual([]);
});
