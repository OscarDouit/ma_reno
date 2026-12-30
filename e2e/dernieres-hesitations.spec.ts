import { devices, expect, test, type Page } from '@playwright/test';
import { contraste, erreurs, exemple, exempleSansTravaux, menu, piece, planSeul, tel, vers } from './outils';

// Dernières hésitations relevées par les testeurs (3e passage après la refonte).

const apres = (page: Page) => page.locator('#deux [data-phase=projet]').click();
/** Étiquettes « À créer » et « À démolir » qui en touchent une autre, un nom de pièce ou le bord du plan. */
const genees = (page: Page) => page.evaluate(() => {
  const B = (e: Element) => e.getBoundingClientRect(), E = [...document.querySelectorAll('#plan [data-etq]')].map(B), N = [...document.querySelectorAll('#plan g[data-room] text')].filter((t) => /m²/.test(t.textContent!)).flatMap((t) => [t, t.previousElementSibling!]).map(B), S = B(document.querySelector('#plan')!);
  const x = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
  return { n: E.length, mal: E.filter((a, i) => E.some((b, j) => j !== i && x(a, b)) || N.some((b) => x(a, b)) || a.left < S.left || a.right > S.right).length };
});

test('après travaux : aucune étiquette n\'en cache une autre, ni un nom de pièce', async ({ page, browser }) => {
  await exemple(page); await vers(page, 'plan'); await apres(page); await expect.poll(() => genees(page)).toEqual({ n: 4, mal: 0 });
  const { defaultBrowserType: _, ...TEL } = devices['iPhone 13'], p = await (await browser.newContext(TEL)).newPage();
  await exemple(p); await tel.onglet(p, 'maison'); await p.locator('#pmbas [data-phase=projet]').tap(); await expect.poll(() => genees(p)).toEqual({ n: 4, mal: 0 }); await p.context().close();
});

test('les petits chiffres des murs se disent en mots, une pastille seulement quand un travail a commencé', async ({ page }) => {
  const errs = erreurs(page); await exemple(page); await vers(page, 'plan');
  const c = page.locator('#plan [data-epais=auto] text', { hasText: '10' }).first(), b = (await c.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await expect(page.locator('#bulle')).toContainText('Épaisseur du mur\u00a0: 10 cm');
  expect(await page.evaluate(contraste)).toEqual([]);
  await page.mouse.move(b.x + 120, b.y + 60); await expect(page.locator('#bulle')).toHaveCount(0);
  await expect(page.locator('#hint')).toContainText('Les petits chiffres sur les murs sont leurs épaisseurs');
  // rien de commencé : pas de rond gris
  await expect(page.locator('#plan circle[fill="#8d8f96"]')).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('démolir une pièce, une porte ou un mur laisse la fiche ouverte sur « Ajouter la tâche »', async ({ page }) => {
  const errs = erreurs(page); await exempleSansTravaux(page);
  // l'exemple sans travaux n'a aucun mur tracé à part : on lui en donne un, dans le séjour
  await page.evaluate(() => { const a = (window as any).__app; a.state.C.walls['w-essai'] = { id: 'w-essai', lvl: 'l1', k: 'cloison', a: [1, 1], b: [3, 1], t: 0.1 }; a.panels.renderAll(); });
  await vers(page, 'plan'); await apres(page);
  const tache = page.locator('#fmenu [data-new]'), titre = page.locator('#fmenu h2');
  await piece(page, 'r-wc'); await page.click('#fmenu [data-rdel]'); await expect(titre).toHaveText('WC à démolir'); await expect(tache).toHaveText('Ajouter la tâche');
  await tache.click(); await expect(page.locator('#t4-t')).toHaveValue('Démolir : WC');
  await vers(page, 'plan'); await page.locator('#plan [data-open]').first().click({ force: true }); await page.click('#fmenu [data-odel]'); await expect(titre).toContainText('à retirer'); await expect(tache).toBeVisible();
  await page.locator('#plan [data-wall=w-essai]').first().click({ force: true }); await page.locator('#fmenu [data-wdel]').click(); await expect(titre).toHaveText('Mur à démolir'); await expect(tache).toBeVisible();
  expect(errs).toEqual([]);
});

test('de Travaux à Maison : les pièces, pas l\'électricité laissée ouverte', async ({ page, browser }) => {
  await exemple(page); await vers(page, 'plan'); await menu(page, '#tools [data-layer=elec]'); await expect(page.locator('#tools [data-layer=archi]').first()).toBeVisible();
  await vers(page, 'chantier'); await page.click('header nav [data-onglet=maison]'); await expect(planSeul(page)).toBeVisible(); await expect(page.locator('#tools [data-tool=draw]')).toBeVisible();
  // « Précédent » rend bien l'électricité
  await page.goBack(); await page.goBack(); await expect(page.locator('#tools [data-tool=draw]')).toHaveCount(0);
  const { defaultBrowserType: _, ...TEL } = devices['iPhone 13'], p = await (await browser.newContext(TEL)).newPage();
  await exemple(p); await tel.onglet(p, 'maison'); const calque = p.locator('#pmais summary, #pmais button', { hasText: /Pièces|Électricité/ }).first();
  await calque.tap(); await p.locator('#pmais button', { hasText: 'Électricité' }).last().tap(); await expect(calque).toContainText('Électricité');
  await tel.onglet(p, 'travaux'); await tel.onglet(p, 'maison'); await expect(calque).toContainText('Pièces'); await p.context().close();
});

test('téléphone, maison vide : le bouton vers l\'exemple a la taille d\'un doigt', async ({ browser }) => {
  const { defaultBrowserType: _, ...TEL } = devices['iPhone 13'], page = await (await browser.newContext(TEL)).newPage();
  await page.goto('/?m=local'); await tel.onglet(page, 'maison');
  expect((await page.locator('#empty a.b').boundingBox())!.height).toBeGreaterThanOrEqual(44); await page.context().close();
});
