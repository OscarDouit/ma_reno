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
    await page.locator('header nav [data-onglet=maison]').tap(); if (!(await page.locator('.sous [data-go=plan][aria-pressed=true]').count())) await page.locator('.sous [data-go=plan]:visible').tap();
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

test('Q17 : le geste retour ferme la fiche, puis revient à l\'onglet précédent', async ({ browser }) => {
  const { page, errs } = await ouvrir(browser);
  await exemple(page);
  await onglet(page, 'taches');
  await expect(titre(page)).toHaveText('Tâches');
  await page.locator('#sheet').evaluate((e) => { e.scrollTop = 420; });
  await page.waitForTimeout(150);
  await page.locator('.ptr .ptb').nth(6).tap();
  await expect(page.locator('.pseg')).toBeVisible();
  await page.goBack();
  await expect(titre(page)).toHaveText('Tâches');
  await expect.poll(() => page.locator('#sheet').evaluate((e) => Math.round(e.scrollTop))).toBe(420);
  await page.goForward();
  await expect(page.locator('.pseg')).toBeVisible();
  await page.goBack(); await page.goBack();
  await expect(titre(page)).toHaveText("Sur le chantier aujourd'hui");
  await allume(page, 'chantier');
  expect(page.url()).toContain('m=exemple');
  expect(errs).toEqual([]);
});

test('Q17 : une fiche refermée à l\'écran ne revient pas au geste retour', async ({ browser }) => {
  const { page } = await ouvrir(browser);
  await exemple(page);
  await onglet(page, 'taches');
  for (const i of [0, 1, 2]) {
    await page.locator('.ptr .ptb').nth(i).tap();
    await expect(page.locator('.pseg')).toBeVisible();
    await page.locator('.crumb [data-pgo=ptasks]').tap();
    await expect(titre(page)).toHaveText('Tâches');
  }
  await page.waitForTimeout(200);
  await page.goBack();
  await expect(titre(page)).toHaveText("Sur le chantier aujourd'hui");
});

test('Q17 : plan, mesure, 3D, visite et compte se ferment au geste retour', async ({ browser, base }) => {
  const page = await (await base.contexte(browser, 'proprietaire', TEL)).newPage(), errs = erreurs(page);
  await page.goto(base.url);
  await onglet(page, 'plan');
  await page.locator('#plan [data-room=r-sejour]').first().tap();
  await expect(titre(page)).toHaveText('Séjour');
  await page.locator('[data-pmeas=w]').tap();
  await expect(titre(page)).toHaveText('Noter la mesure réelle');
  await page.locator('[data-pmform] [name=v]').fill('510');
  await page.goBack();
  await expect(titre(page)).toHaveText('Séjour');
  await page.goBack();
  await expect(page.locator('.pro')).toBeVisible();
  // mesure enregistrée : le retour ne rouvre pas le formulaire
  await page.locator('#plan [data-room=r-sejour]').first().tap();
  await page.locator('[data-pmeas=w]').tap();
  await page.locator('[data-pmform] [name=v]').fill('510');
  await page.locator('[data-pmform] [type=submit]').tap();
  await expect(page.locator('.pcard')).toContainText('à revoir sur grand écran');
  await page.waitForTimeout(200);
  await page.goBack();
  await expect(page.locator('.pro')).toBeVisible();
  // page rechargée sur le plan : on y reste, et le retour marche toujours
  await page.reload();
  await expect(page.locator('.pro')).toBeVisible();
  await expect(page.locator('#plan [data-room=r-sejour]').first()).toBeVisible();

  await onglet(page, 'plus');
  await page.locator('.pli[data-pacc]').tap();
  await expect(page.locator('.gate')).toBeVisible();
  await page.goBack();
  await expect(page.locator('.gate')).toHaveCount(0);
  await expect(titre(page)).toHaveText('Plus');

  await page.locator('.pli[data-go=maison]').tap();
  await expect(page.locator('#three canvas')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#busy')).toBeHidden({ timeout: 30_000 });
  await page.locator('#tools [data-walk]').first().tap();
  await expect(page.locator('.walkb')).toBeVisible({ timeout: 30_000 });
  await page.goBack();
  await expect(page.locator('.walkb')).toHaveCount(0);
  await expect(page.locator('#three')).toBeVisible();
  await page.waitForTimeout(300);
  await page.goBack();
  await expect(titre(page)).toHaveText('Plus');
  expect(errs).toEqual([]);
});

test('Q17 : le brouillon de dépense survit au changement d\'onglet et au rechargement', async ({ browser }) => {
  const { page, errs } = await ouvrir(browser);
  await exemple(page);
  const m = page.locator('[data-pexpform] [name=m]'), n = page.locator('[data-pexpform] [name=n]');
  await page.locator('.pgest [data-pgo=pexp]').tap();
  await expect(page.locator('.pdraft')).toHaveCount(0);
  await m.fill('48,90'); await n.fill('Raccords "PER"');
  const choix = page.locator('[data-pexpt]').nth(1), id = await choix.getAttribute('data-pexpt');
  await choix.tap();
  await page.locator('[data-pexpform] [type=file]').setInputFiles({ name: 'ticket.png', mimeType: 'image/png', buffer: Buffer.from('fictif') });
  await onglet(page, 'taches');
  await expect(titre(page)).toHaveText('Tâches');
  await page.goBack();
  const repris = async () => {
    await expect(m).toHaveValue('48,90'); await expect(n).toHaveValue('Raccords "PER"');
    await expect(page.locator(`[data-pexpt="${id}"]`)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.pdraft')).toBeVisible();
  };
  await repris();
  await expect(page.locator('[data-pexpform] .pfile small')).toHaveText('✓ ticket.png');
  await page.reload();
  await page.locator('.pgest [data-pgo=pexp]').tap();
  await repris();
  // enregistrée : plus de brouillon, et le retour ne rouvre pas le formulaire
  await page.locator('[data-pexpform] [type=submit]').tap();
  await expect(titre(page)).toHaveText('Dépenses');
  await page.goBack();
  await expect(titre(page)).toHaveText("Sur le chantier aujourd'hui");
  await page.locator('.pgest [data-pgo=pexp]').tap();
  await expect(m).toHaveValue(''); await expect(page.locator('.pdraft')).toHaveCount(0);
  // « Effacer » vide le brouillon
  await m.fill('12'); await onglet(page, 'depenses'); await expect(titre(page)).toHaveText('Dépenses'); await page.goBack();
  await page.locator('[data-pdraft]').tap();
  await expect(m).toHaveValue('');
  expect(errs).toEqual([]);
});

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

test('Q65 : au téléphone, chaque cible fait au moins 48 px', async ({ browser }) => {
  const { page } = await ouvrir(browser);
  await exemple(page);
  const petites = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('header button, header a, #sheet button, #sheet a, #tools button, #ptabs button')].filter((b) => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden').map((b) => {
    const r = b.getBoundingClientRect(), a = getComputedStyle(b, '::after');
    const plus = a.content !== 'none' && a.position === 'absolute' ? { h: parseFloat(a.height), w: parseFloat(a.width) } : { h: 0, w: 0 };
    return { nom: (b.textContent!.trim() || b.getAttribute('aria-label') || b.className).slice(0, 40), h: Math.round(Math.max(r.height, plus.h)), w: Math.round(Math.max(r.width, plus.w)) };
  }).filter((x) => x.h < 48 || x.w < 48));
  expect(await petites(), 'chantier').toEqual([]);
  for (const t of ['taches', 'depenses', 'plus', 'plan']) { await onglet(page, t); await page.waitForTimeout(250); expect(await petites(), t).toEqual([]); }
  await onglet(page, 'chantier'); await page.locator('.pgest [data-pgo=pexp]').tap();
  await expect(page.locator('[data-pexpform]')).toBeVisible();
  expect(await petites(), 'dépense').toEqual([]);
  // un montant en retard ne touche plus son bouton
  await onglet(page, 'depenses');
  const l = page.locator('.pdeps.late > div').first(), b = (await l.locator('b').boundingBox())!, p = (await l.locator('.ppaid').boundingBox())!;
  expect(p.y >= b.y + b.height + 3 || p.x >= b.x + b.width + 12).toBe(true);
});
