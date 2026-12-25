import { test, expect, type Page } from '@playwright/test';
import { contraste, erreurs, exemple } from './outils';

// Passe 6, étape 3 : les réglages de dessin sont dans un menu flottant, le volet de droite n'en a plus.

const menu = (p: Page) => p.locator('#fmenu');
const titre = (p: Page) => p.locator('#fmenu h2');
async function plan(page: Page) { await exemple(page); await page.click('nav [data-go=plan]'); await expect(page.locator('#plan [data-room]').first()).toBeAttached(); }
/** Choisit une porte ou une fenêtre du plan. */
const ouvrir = (page: Page, id: string) => page.locator(`#plan [data-open=${id}]`).click({ force: true });
const boite = async (page: Page) => (await menu(page).boundingBox())!;

test('le menu suit l\'outil et l\'élément choisi, le volet de droite n\'a aucun réglage de dessin', async ({ page }) => {
  const errs = erreurs(page); await plan(page);
  await expect(menu(page)).toBeHidden();
  for (const [k, t] of [['wall', 'Tracer'], ['draw', 'Pièce'], ['door', 'Porte'], ['win', 'Fenêtre']]) { await page.click(`#tools [data-tool=${k}]`); await expect(titre(page)).toHaveText(t); }
  await page.click('#tools [data-passage]'); await expect(titre(page)).toHaveText('Passage');
  await expect(page.locator('#fmenu [data-okpick=passage]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#tools [data-tool=select]'); await expect(menu(page)).toBeHidden();
  // restent dans le volet : le sol actuel et les notes, qui ne se dessinent pas
  const reglages = '#sc [data-rf]:not([data-rf=floor], [data-rf=notes], [data-rf=surfR]), #sc [data-of]:not([data-of=notes]), #sc [data-wf], #sc [data-sf]:not([data-sf=notes]), #sc [data-if], #sc [data-okind], #sc [data-wk], #sc [data-sk], #sc [data-sprof], #sc [data-lf]';
  await page.locator('#sc [data-room=r-sejour]').click(); await expect(titre(page)).toHaveText('Séjour');
  await expect(page.locator(reglages)).toHaveCount(0);
  await page.keyboard.press('Escape'); // les poignées de la pièce passent devant ses fenêtres
  await ouvrir(page, 'o-ex0'); await expect(page.locator('#fmenu [data-of=w]')).toBeVisible();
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

test('le menu se déplace à la souris et au clavier, garde sa place, puis se replace', async ({ page }) => {
  await plan(page); await page.click('#tools [data-tool=door]');
  const a = await boite(page), auto = page.locator('[data-fmauto]');
  await expect(auto).toHaveCount(0);
  await page.mouse.move(a.x + 120, a.y + 20); await page.mouse.down(); await page.mouse.move(a.x - 60, a.y + 110, { steps: 6 }); await page.mouse.up();
  const b = await boite(page); expect(Math.abs(b.x - a.x + 180) + Math.abs(b.y - a.y - 90)).toBeLessThan(4);
  await page.locator('[data-fmgrip]').focus(); await page.keyboard.press('ArrowLeft');
  await expect(page.locator('[data-fmgrip]')).toBeFocused();
  const c = await boite(page); expect(Math.round(b.x - c.x)).toBe(20);
  await page.reload(); await page.locator('nav [data-go=plan]').click(); await page.click('#tools [data-tool=win]');
  await expect(titre(page)).toHaveText('Fenêtre');
  const d = await boite(page); expect(Math.abs(d.x - c.x) + Math.abs(d.y - c.y)).toBeLessThan(3);
  await auto.click(); await expect(auto).toHaveCount(0);
  await page.click('[data-fmmin]'); await expect(page.locator('#fmenu .fm-c')).toBeHidden();
  await page.click('[data-fmmin]'); await expect(page.locator('#fmenu .fm-c')).toBeVisible();
});

test('le menu ne se pose pas sur l\'élément choisi, et laisse passer la souris pendant un tracé', async ({ page }) => {
  await plan(page);
  for (const id of await page.locator('#sc .rooms [data-room]').evaluateAll((L) => L.map((e) => (e as HTMLElement).dataset.room!))) {
    await page.locator(`#sc .rooms [data-room="${id}"]`).click(); await page.waitForTimeout(150);
    const m = await boite(page), r = (await page.locator(`#plan g[data-room="${id}"]`).first().boundingBox())!;
    const w = Math.min(m.x + m.width, r.x + r.width) - Math.max(m.x, r.x), h = Math.min(m.y + m.height, r.y + r.height) - Math.max(m.y, r.y);
    expect(w > 4 && h > 4, `${id} recouverte`).toBe(false);
    await page.keyboard.press('Escape');
  }
  await page.click('#tools [data-tool=wall]');
  const p = (await page.locator('#plan').boundingBox())!;
  await page.mouse.click(p.x + p.width / 2, p.y + p.height / 2);
  await expect(menu(page)).toHaveClass(/\btrait\b/); await expect(menu(page)).toHaveCSS('pointer-events', 'none');
  await expect(page.locator('#fmenu [data-wlen]')).toBeVisible();
  await page.keyboard.press('Escape'); await expect(menu(page)).not.toHaveClass(/\btrait\b/);
});

test('barre d\'outils : l\'essentiel visible, le reste dans « Plus », dont « Murs et niveaux »', async ({ page }) => {
  await plan(page);
  for (const q of ['[data-tool=draw]', '[data-tool=wall]', '[data-tool=door]', '[data-tool=win]', '[data-passage]']) await expect(page.locator(`#tools ${q}`)).toBeVisible();
  await expect(page.locator('#tools [data-tool=struct]')).toBeHidden();
  await page.click('[data-tmenu=plus]'); await expect(page.locator('#tools [data-tool=struct]')).toBeVisible();
  await page.click('#tools [data-nivset]');
  await expect(titre(page)).toHaveText('Murs et niveaux'); await expect(page.locator('#fmenu [data-lf=ext]')).toBeFocused();
  await page.locator('#fmenu [data-lf=ext]').fill('45'); await page.keyboard.press('Tab');
  await expect(page.locator('#fmenu [data-lf=int]')).toBeFocused(); await expect(page.locator('#fmenu [data-lf=ext]')).toHaveValue('45');
  await page.click('[data-fmferme]'); await expect(menu(page)).toBeHidden();
});

for (const [nom, width, height] of [['tablette étroite', 800, 900], ['zoom 200 %', 720, 450], ['zoom 400 %', 360, 225]] as const) {
  test(`${nom} : le menu se range sous le plan, rien ne dépasse`, async ({ page }) => {
    const errs = erreurs(page); await plan(page);
    await page.locator('#sc [data-room=r-sejour]').click();
    await page.setViewportSize({ width, height });
    await expect(menu(page)).toHaveClass(/\bsous\b/); await expect(page.locator('#sheet > #fmenu')).toHaveCount(1);
    await page.locator('#fmenu [data-rf=w]').scrollIntoViewIfNeeded(); await expect(page.locator('#fmenu [data-rf=w]')).toBeInViewport();
    expect(await menu(page).evaluate((e) => [...e.querySelectorAll('button,input')].filter((b) => b.getBoundingClientRect().right > innerWidth + 1).length)).toBe(0);
    await page.setViewportSize({ width: 1440, height: 900 }); await expect(page.locator('#stage > #fmenu')).toHaveCount(1);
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
