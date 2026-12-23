import { devices, type Browser, type Page } from '@playwright/test';
import { test, expect } from './base-simulee';
import { erreurs, exemple } from './outils';

// Lot 2B des correctifs de la passe 4 : message et outils sur petit écran (Q16), geste retour et brouillon (Q17),
// chargement sans saut (Q23), cibles de 48 px (Q65).

const { defaultBrowserType: _, ...TEL } = devices['iPhone 13'];
const ouvrir = async (browser: Browser) => {
  const page = await (await browser.newContext(TEL)).newPage(), errs = erreurs(page);
  return { page, errs };
};
const onglet = (page: Page, t: string) => page.locator(`#ptabs [data-ptab=${t}]`).tap();
const titre = (page: Page) => page.locator('#sheet h2').first();
const allume = (page: Page, t: string) => expect(page.locator(`#ptabs [data-ptab=${t}]`)).toHaveAttribute('aria-current', 'true');

for (const outil of ['door', 'win', 'draw']) {
  test(`Q16 : version complète sur petit écran, outil ${outil} : ni message ni panneau sur les outils`, async ({ browser }) => {
    const { page, errs } = await ouvrir(browser);
    await page.addInitScript(() => localStorage.setItem('mareno.full', '1'));
    await exemple(page);
    await page.locator('nav [data-go=plan]').tap();
    await page.locator(`#tools [data-tool=${outil}]`).first().tap();
    await page.evaluate(() => { document.getElementById('toast')!.classList.add('on'); document.getElementById('tmsg')!.textContent = 'Porte posée · la suivante au même endroit, ou choisissez un autre outil'; document.getElementById('undo')!.hidden = false; });
    // les réglages d'affichage (barre du haut, légende) peuvent passer un instant sous le message : ce ne sont pas des outils
    const caches = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#tools button, #undo')].filter((b) => !b.closest('.pleg,.tz-top')).filter((b) => {
      const r = b.getBoundingClientRect(), x = r.x + r.width / 2;
      const p = b.closest('.tz-dock,.okp,.tz-top')?.getBoundingClientRect();
      if (!r.width || x < 0 || x > innerWidth || (p && (x < p.left || x > p.right))) return false; // à faire défiler
      return [r.top + 2, r.bottom - 2].some((y) => { const e = document.elementFromPoint(x, y); return !!e?.closest('#toast,#sheet,#hint') && !b.contains(e); });
    }).map((b) => b.textContent!.trim() || b.title));
    expect(caches).toEqual([]);
    const m = (await page.locator('#toast').boundingBox())!, s = (await page.locator('#stage').boundingBox())!;
    expect(m.y).toBeGreaterThan(s.y);
    expect(m.y + m.height).toBeLessThan(s.y + s.height * 0.5);
    expect(errs).toEqual([]);
  });
}

for (const adresse of ['/?m=exemple', '/', '/?m=exemple#plan', 'maison partagée', 'maison partagée#plan']) {
  test(`Q23 : la page ne saute pas pendant le chargement (${adresse})`, async ({ browser, base }) => {
    const partagee = adresse.startsWith('maison'), plan = partagee && adresse.endsWith('#plan');
    const page = partagee ? await (await base.contexte(browser, 'proprietaire', TEL)).newPage() : (await ouvrir(browser)).page;
    await page.addInitScript(() => {
      (window as any).__cls = 0;
      new PerformanceObserver((l) => l.getEntries().forEach((e: any) => { if (!e.hadRecentInput) (window as any).__cls += e.value; })).observe({ type: 'layout-shift', buffered: true });
    });
    // le script principal tarde : la première image est celle de la page seule
    await page.route('**/assets/index-*.js', async (r) => { await new Promise((ok) => setTimeout(ok, 1200)); await r.continue(); });
    await page.goto(partagee ? base.url + (plan ? '#plan' : '') : adresse, { waitUntil: 'commit' });
    await expect(page.locator('body')).toHaveClass(/phone/);
    await expect(page.locator('#ptabs')).toBeVisible();
    await expect(page.locator('header nav')).toBeHidden();
    await page.locator(adresse === '/' ? '.gate button' : plan ? '.pro' : '.pgest').first().waitFor();
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => (window as any).__cls)).toBeLessThan(0.1);
  });
}
