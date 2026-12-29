import { test, expect, type Page } from '@playwright/test';
import { contraste, erreurs, exemple, vers, piece, partie } from './outils';

// Refonte, étape 2 : les réglages du dessin sont dans une seule fiche, à droite du plan, avec deux parties : « Dessin » et « Travaux ».

const fiche = (p: Page) => p.locator('#fmenu');
const titre = (p: Page) => p.locator('#fmenu h2');
async function plan(page: Page) { await exemple(page); await vers(page, 'plan'); await expect(page.locator('#plan [data-room]').first()).toBeAttached(); }
/** Choisit une porte ou une fenêtre du plan. */
const ouvrir = (page: Page, id: string) => page.locator(`#plan [data-open=${id}]`).click({ force: true });
const boite = async (page: Page) => (await fiche(page).boundingBox())!;

test('la fiche suit l\'outil et l\'élément choisi ; « Travaux » n\'a aucun réglage de dessin', async ({ page }) => {
  const errs = erreurs(page); await plan(page);
  await expect(fiche(page)).toBeHidden();
  for (const [k, t] of [['wall', 'Tracer'], ['draw', 'Pièce'], ['door', 'Porte'], ['win', 'Fenêtre']]) { await page.click(`#tools [data-tool=${k}]`); await expect(titre(page)).toHaveText(t); }
  // le passage est un choix de l'outil Porte
  await page.click('#tools [data-tool=door]'); await page.click('#fmenu [data-okpick=passage]');
  await expect(page.locator('#fmenu [data-okpick=passage]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#tools [data-tool=select]'); await expect(fiche(page)).toBeHidden();
  // restent dans le volet : le sol actuel et les notes, qui ne se dessinent pas
  const reglages = '#sc [data-rf]:not([data-rf=floor], [data-rf=notes], [data-rf=surfR]), #sc [data-of]:not([data-of=notes]), #sc [data-wf], #sc [data-sf]:not([data-sf=notes]), #sc [data-if], #sc [data-okind], #sc [data-wk], #sc [data-sk], #sc [data-sprof], #sc [data-lf]';
  await piece(page, 'r-sejour'); await expect(titre(page)).toHaveText('Séjour');
  await partie(page, 'travaux'); await expect(page.locator('#fmenu [data-rf=w]')).toBeHidden(); await expect(page.locator('#sc [data-rf=notes]')).toBeVisible();
  await expect(page.locator(reglages)).toHaveCount(0);
  await page.keyboard.press('Escape'); // les poignées de la pièce passent devant ses fenêtres
  await ouvrir(page, 'o-ex0'); await expect(page.locator('#fmenu [data-of=w]')).toBeVisible();
  await partie(page, 'travaux'); await expect(page.locator('#fmenu [data-of=w]')).toBeHidden();
  await expect(page.locator(reglages)).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('porte ou fenêtre : « À gauche » et « À droite » restent réglables', async ({ page }) => {
  await plan(page); await ouvrir(page, 'o-ex0');
  const g = page.locator('#fmenu [data-of=dl]'), d = page.locator('#fmenu [data-of=dr]');
  const [a, b] = [+(await g.inputValue()), +(await d.inputValue())];
  await g.fill(String(a + 10)); await g.press('Tab');
  // le clavier suit le croquis : à gauche, largeur, à droite
  await expect(page.locator('#fmenu [data-of=w]')).toBeFocused(); await page.keyboard.press('Tab'); await expect(d).toBeFocused();
  await expect(g).toHaveValue(String(a + 10)); await expect(d).toHaveValue(String(b - 10));
  await page.locator('#undo').click(); await expect(g).toHaveValue(String(a));
});

test('les listes sont alignées : un choix par ligne, un logo devant chaque nom', async ({ page }) => {
  await plan(page);
  const lignes = () => page.locator('#fmenu .fm-li:visible').evaluateAll((L) => L.map((e) => { const r = e.getBoundingClientRect(), n = e.querySelector('span')!.getBoundingClientRect(); return { x: Math.round(n.x), y: Math.round(r.y), logo: !!e.querySelector('.fm-lo svg') }; }));
  for (const k of ['wall', 'door', 'win']) {
    await page.click(`#tools [data-tool=${k}]`);
    const L = await lignes(); expect(L.length).toBeGreaterThan(2);
    expect(new Set(L.map((l) => l.x)).size, `noms alignés, ${k}`).toBe(1);
    expect(new Set(L.map((l) => l.y)).size, `une ligne chacun, ${k}`).toBe(L.length);
    expect(L.every((l) => l.logo), `logos, ${k}`).toBe(true);
  }
});

test('la fiche reste à droite et le plan ne bouge pas, quoi qu\'on choisisse', async ({ page }) => {
  await plan(page);
  const cadre = () => page.locator('#plan').evaluate((e) => e.getAttribute('viewBox')), depart = await cadre();
  await page.click('#tools [data-tool=door]'); const a = await boite(page); expect(a.x).toBeGreaterThan(1440 / 2);
  for (const id of await page.locator('#plan g[data-room]').evaluateAll((L) => L.map((e) => (e as SVGElement).dataset.room!))) {
    await page.keyboard.press('Escape'); await piece(page, id); await expect(page.locator('#fmenu [data-rf=n]')).toBeVisible();
    const m = await boite(page), r = (await page.locator(`#plan g[data-room="${id}"]`).first().boundingBox())!;
    expect(Math.abs(m.x - a.x), id).toBeLessThan(1); expect(r.x + r.width, `${id} recouverte`).toBeLessThanOrEqual(m.x); expect(await cadre(), id).toBe(depart);
  }
  await page.click('[data-fmferme]'); await expect(fiche(page)).toBeHidden(); expect(await cadre()).toBe(depart);
});

test('barre d\'outils : l\'essentiel visible, le reste dans « Autres », les murs et les hauteurs avec les niveaux', async ({ page }) => {
  await plan(page);
  for (const q of ['[data-tool=draw]', '[data-tool=wall]', '[data-tool=door]', '[data-tool=win]']) await expect(page.locator(`#tools ${q}`)).toBeVisible();
  await expect(page.locator('#tools [data-tool=struct]')).toBeHidden();
  await page.click('[data-tmenu=plus]'); await expect(page.locator('#tools [data-tool=struct]')).toBeVisible();
  await menu(page, '#tools [data-nivset]');
  await expect(titre(page)).toHaveText('Murs et niveaux'); await expect(page.locator('#fmenu [data-lf=ext]')).toBeFocused();
  await page.locator('#fmenu [data-lf=ext]').fill('45'); await page.keyboard.press('Tab');
  await expect(page.locator('#fmenu [data-lf=int]')).toBeFocused(); await expect(page.locator('#fmenu [data-lf=ext]')).toHaveValue('45');
  await page.click('[data-fmferme]'); await expect(fiche(page)).toBeHidden();
});

for (const [nom, width, height] of [['tablette étroite', 800, 900], ['zoom 200 %', 720, 450], ['zoom 400 %', 360, 225]] as const) {
  test(`${nom} : la fiche est sous le plan, rien ne dépasse`, async ({ page }) => {
    const errs = erreurs(page); await plan(page);
    await piece(page, 'r-sejour');
    await page.setViewportSize({ width, height });
    await expect(page.locator('#sheet > #fmenu')).toBeVisible();
    await page.locator('#fmenu [data-rf=w]').scrollIntoViewIfNeeded(); await expect(page.locator('#fmenu [data-rf=w]')).toBeInViewport();
    expect(await fiche(page).evaluate((e) => [...e.querySelectorAll('button,input')].filter((b) => b.getBoundingClientRect().right > innerWidth + 1).length)).toBe(0);
    await page.setViewportSize({ width: 1440, height: 900 }); await expect(page.locator('#fmenu [data-rf=w]')).toBeInViewport();
    expect(errs).toEqual([]);
  });
}

test('mode sombre : textes et bords du menu lisibles', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' }); await plan(page);
  for (const f of [() => page.click('#tools [data-tool=wall]'), () => page.click('#tools [data-tool=win]'), async () => { await page.click('#tools [data-tool=select]'); await ouvrir(page, 'o-ex0'); await page.click('#fmenu [data-fmd=modele] summary'); }]) {
    await f(); await page.waitForTimeout(200);
    expect(await page.evaluate(contraste)).toEqual([]);
  }
});
