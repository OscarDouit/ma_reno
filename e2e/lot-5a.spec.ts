import type { Page } from '@playwright/test';
import { test, expect } from './base-simulee';
import { erreurs, exemple, versSansViser, piece } from './outils';

// Lot 5A de la passe 4 : page zoomée à 200 et 400 % (Q25), titres de page et lien d'évitement (Q67).
// Un écran de 1440 × 900 zoomé à 200 % donne une fenêtre de 720 × 450, et à 400 % de 360 × 225.
const ZOOMS = [['200 %', 720, 450], ['400 %', 360, 225], ['200 % sur grand écran', 960, 430]] as const;
const ONGLETS = ['chantier', 'plan', 'maison', 'planning', 'budget', 'dossier'] as const;

/** Maison d'exemple dans une fenêtre très étroite : seul l'onglet courant s'y voit, l'attente de exemple() ne convient pas. */
async function etroite(page: Page) {
  await page.goto('/?m=exemple');
  await page.locator('header nav [aria-current=true]').waitFor();
  await page.waitForTimeout(2500);
}
/** Va à un onglet, en dépliant la liste si elle est repliée. */
async function onglet(page: Page, k: string) {
  const o = ({ plan: 'maison', maison: 'maison', budget: 'budget' } as Record<string, string>)[k] || 'travaux', b = page.locator(`header nav [data-onglet=${o}]`);
  if ((await b.getAttribute('aria-current')) !== 'true') { if (!(await b.isVisible())) await page.click('header nav [aria-current=true]'); await b.click(); }
  const c = page.locator(`.sous [data-go=${k}]:visible`); if (k !== 'budget') { await c.waitFor(); if ((await c.getAttribute('aria-pressed')) !== 'true') await c.click(); }
  await page.waitForTimeout(k === 'maison' ? 2000 : 500);
}

/** Boutons et champs visibles à l'écran mais recouverts en leur centre, dans l'en-tête, le plan et la poignée. */
const couverts = (deplies: boolean) => {
  // outils dépliés : ils prennent toute la page, exprès ; seuls comptent l'en-tête et les outils
  const quoi = 'header button, header a, #tools button, #tools input' + (deplies ? '' : ', #scrub button, #scrub input, #grip');
  const out: string[] = [], m = document.querySelector('main')!.getBoundingClientRect();
  for (const b of document.querySelectorAll<HTMLElement>(quoi)) {
    const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (!r.width || !r.height || getComputedStyle(b).visibility === 'hidden' || y >= innerHeight || (!b.closest('header') && y < m.top)) continue;
    // défilé sous le bouton « Fermer les outils », qui reste en haut
    if (deplies && b.closest('#tools') && !b.closest('.tz-bas') && y < document.querySelector('.tz-bas')!.getBoundingClientRect().bottom) continue;
    // une barre qui défile sur le côté peut laisser un choix hors de la vue
    const s = b.closest<HTMLElement>('.okp')?.getBoundingClientRect(); if (s && x > s.right) continue;
    const t = document.elementFromPoint(x, y);
    if (!t || !(b === t || b.contains(t))) out.push(`${(b.innerText || b.getAttribute('aria-label') || b.id).trim()} : sous ${t ? t.tagName + '.' + (t.getAttribute('class') || t.id) : 'rien'}`);
  }
  return out;
};
/** Éléments du panneau qui dépassent de l'écran en largeur (sauf dans une zone prévue pour défiler). */
const depassent = () => {
  const out: string[] = [];
  for (const e of document.querySelectorAll<HTMLElement>('#sc *')) {
    const r = e.getBoundingClientRect(); if (!r.width || !r.height || r.right <= innerWidth + 1 || getComputedStyle(e).clipPath !== 'none') continue;
    let p = e.parentElement, libre = false;
    for (; p && p.id !== 'sheet'; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') { libre = true; break; }
    if (!libre) out.push(`${e.tagName}.${e.className} ${Math.round(r.right)}`);
  }
  return [...out.slice(0, 5), ...(document.documentElement.scrollWidth > innerWidth ? ['la page défile sur le côté'] : [])];
};

for (const [nom, width, height] of ZOOMS) {
  test(`Q25 : rien ne se superpose à ${nom}, sur les cinq écrans`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width, height } }), errs = erreurs(page);
    await (width < 620 ? etroite : exemple)(page);
    for (const k of ONGLETS) {
      await onglet(page, k);
      expect(await page.evaluate(couverts, false), k).toEqual([]);
      expect(await page.evaluate(depassent), k).toEqual([]);
      const plein = !['plan', 'maison'].includes(k), h = (await page.locator('#sheet').boundingBox())!;
      if (plein) {
        await expect(page.locator('#stage'), k).toBeHidden();
        expect(h.height, `${k} : toute la page sous l'en-tête`).toBeGreaterThanOrEqual(height - 46);
      } else {
        await page.click('#tools [data-outils]');
        await expect(page.locator('#tools [data-outils]')).toHaveAttribute('aria-expanded', 'true');
        expect(await page.evaluate(couverts, true), `${k}, outils dépliés`).toEqual([]);
        // la suite de la liste, une fois défilée
        await page.locator('#tools').evaluate((t) => { t.scrollTop = t.scrollHeight; });
        expect(await page.evaluate(couverts, true), `${k}, outils dépliés, en bas`).toEqual([]);
        expect(await page.evaluate(() => { const t = document.querySelector('#tools')!; return t.scrollWidth - t.clientWidth; }), k).toBeLessThanOrEqual(0);
        await page.keyboard.press('Escape');
        await expect(page.locator('#tools [data-outils]')).toHaveAttribute('aria-expanded', 'false');
        await expect(page.locator('#tools [data-outils]')).toBeFocused();
      }
    }
    expect(errs).toEqual([]);
    await page.close();
  });
}

test('Q25 : à 200 %, la maison occupe le plan et on y pose une porte', async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 450 });
  await exemple(page);
  await onglet(page, 'plan');
  const piece = (await page.locator('#plan [data-room="r-sejour"]').first().boundingBox())!;
  expect(piece.width, 'le séjour, moins de 50 px pour toute la maison avant').toBeGreaterThan(100);
  const portes = () => page.locator('#plan [data-open]').count(), avant = await portes();
  expect(avant).toBeGreaterThan(0);
  await page.click('#tools [data-outils]');
  await page.click('#tools [data-tool=door]');
  await expect(page.locator('#tools [data-outils]')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.tz-cur')).toHaveText('Porte');
  // cloison entre le séjour et le bureau, à l'écart de la porte existante
  await page.mouse.click(piece.x + piece.width * .3, piece.y + piece.height - 4);
  await expect.poll(portes).toBeGreaterThan(avant);
});

test('Q25 : la poignée mène au panneau et ramène au plan ; une fiche se lit depuis son début', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 225 });
  await etroite(page);
  await onglet(page, 'plan');
  const g = page.locator('#grip'), haut = () => page.evaluate(() => document.querySelector('#sheet')!.getBoundingClientRect().top - document.querySelector('main')!.getBoundingClientRect().top);
  // à la souris : g.click() ferait d'abord défiler la page pour « découvrir » la poignée, collée en haut
  const clic = async () => { const b = (await g.boundingBox())!; await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
  await expect(g).toHaveAccessibleName('Aller au panneau');
  await clic();
  expect(Math.abs(await haut())).toBeLessThan(2);
  await expect(g).toHaveAccessibleName('Revenir au plan');
  const p = page.locator('#sc .rooms [data-room]').first();
  await p.scrollIntoViewIfNeeded(); await p.click();
  await expect.poll(async () => Math.abs(await haut())).toBeLessThan(2);
  await clic();
  await expect(g).toHaveAccessibleName('Aller au panneau');
});

test('Q25 : à 400 %, les onglets se replient et se manient au clavier', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 225 });
  await etroite(page);
  await onglet(page, 'plan');
  const cur = page.locator('header nav [aria-current=true]');
  await expect(page.locator('header nav button:visible')).toHaveCount(1);
  await cur.focus(); await page.keyboard.press('Enter');
  await expect(cur).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('header nav button:visible')).toHaveCount(3);
  await page.keyboard.press('Escape');
  await expect(page.locator('header nav button:visible')).toHaveCount(1);
  await expect(cur).toBeFocused();
  await page.keyboard.press('Enter');
  await page.locator('header nav [data-go=budget]').focus(); await page.keyboard.press('Enter');
  await expect(page.locator('.wpage')).toBeVisible();
  await expect(page.locator('header nav button:visible')).toHaveText('Budget');
});

test('Q25 : Planning et Budget en pleine page à toute largeur, et la barre des outils revient en agrandissant', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 900 });
  await exemple(page);
  for (const width of [320, 480, 700, 900]) {
    await page.setViewportSize({ width, height: 900 });
    for (const k of ['chantier', 'planning', 'budget']) {
      await versSansViser(page, k);
      await expect(page.locator('.wpage')).toBeVisible();
      await expect(page.locator('#stage')).toBeHidden();
      expect(await page.evaluate(depassent), `${k} à ${width} px`).toEqual([]);
    }
  }
  await page.setViewportSize({ width: 1440, height: 450 });
  await versSansViser(page, 'plan');
  await expect(page.locator('#tools [data-outils]')).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator('#tools [data-outils]')).toHaveCount(0);
  await expect(page.locator('#tools [data-tool=wall]')).toBeVisible();
});

test('Q67 : chaque écran a son titre, avec le nom de la maison', async ({ page }) => {
  await exemple(page);
  const M = 'Maison de 1920 (exemple) · Ma Réno';
  for (const [k, t] of [['chantier', 'Tâches'], ['plan', 'Plan'], ['maison', 'Maison 3D'], ['planning', 'Calendrier'], ['budget', 'Budget'], ['dossier', 'Autorisations']]) {
    await onglet(page, k);
    await expect(page).toHaveTitle(`${t} · ${M}`);
  }
  await expect(page.locator('h1')).toHaveText('Autorisations · Maison de 1920 (exemple)');
  await onglet(page, 'planning');
  await page.locator('.gtr', { hasText: 'Parquet chêne' }).locator('.gtl').click();
  await expect(page).toHaveTitle(`Parquet chêne · ${M}`);
  await page.goBack();
  await expect(page).toHaveTitle(`Calendrier · ${M}`);
});

test('Q67 : les écrans de compte ont aussi leur titre', async ({ base, browser }) => {
  const page = await (await base.contexte(browser, 'proprietaire', { viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Mes maisons' })).toBeVisible();
  await expect(page).toHaveTitle('Mes maisons · Ma Réno');
});

for (const [nom, height] of [['fenêtre normale', 900], ['fenêtre basse', 225]] as const) {
  test(`Q67 : le lien d'évitement mène au panneau, ${nom}`, async ({ page }) => {
    await page.setViewportSize({ width: height === 900 ? 1440 : 360, height });
    await (height < 300 ? etroite : exemple)(page);
    await onglet(page, 'plan');
    await page.evaluate(() => { (document.activeElement as HTMLElement)?.blur(); });
    const lien = page.locator('#evit'), adresse = page.url();
    await lien.focus();
    await expect(lien).toBeInViewport();
    await expect(lien).toHaveText('Aller au panneau');
    await page.keyboard.press('Enter');
    await expect(page.locator('#sheet')).toBeFocused();
    expect(page.url()).toBe(adresse);
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement!.closest('#sheet')), 'premier élément du panneau').toBe(true);
    await expect(page.locator('#sheet')).not.toHaveAttribute('tabindex');
  });
}
