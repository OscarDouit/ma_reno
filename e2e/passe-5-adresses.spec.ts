import { devices, type Browser, type Page } from '@playwright/test';
import { test, expect, COMPTES, type Compte } from './base-simulee';
import { erreurs, exemple, vers, allume, tel as telephone, menu, piece, planSeul, toutDeplier } from './outils';

// Audit de la navigation (passe 5), étape 2, lot 2A : une adresse par écran (NO4, NT7), les onglets du téléphone (NT11),
// la hauteur de lecture (NO10) et la vue d'ensemble (NO14).

const { defaultBrowserType: _, ...TEL } = devices['iPhone 13'];
const onglet = vers;
const adresse = (page: Page) => expect.poll(() => decodeURIComponent(new URL(page.url()).hash));
const haut = (page: Page) => page.locator('#sheet').evaluate((e) => Math.round(e.scrollTop));
const h2 = (page: Page, t: string | RegExp) => page.locator('#sc h2', { hasText: t }).first();
const ptab = telephone.onglet;
/** Téléphone : titre de la fiche ouverte, sinon de la page. */
const titre = (page: Page) => page.locator('#sheet :is(.pfeu, .pcard) h2, #sheet:not(:has(.pfeu, .pcard)) h2').first();

/** Maison de l'appareil, remplie avec l'exemple, rouverte sur le Plan. */
async function maison(page: Page) {
  await page.goto('/?m=local&debug'); await page.locator('.how').waitFor();
  await page.evaluate(() => (window as any).__app.nav.loadSample());
  await page.waitForTimeout(1500);
  await expect(page.locator('#svst')).toHaveAttribute('data-st', 'ok', { timeout: 20_000 });
  await page.waitForTimeout(800);
  await page.goto('/?m=local#plan'); await planSeul(page).waitFor();
}
async function enLigne(base: any, browser: Browser, compte: Compte, hash = '', tel = false) {
  const ctx = await base.contexte(browser, compte, tel ? TEL : { viewport: { width: 1440, height: 900 } });
  const page: Page = await ctx.newPage(), errs = erreurs(page);
  await page.goto(base.url + hash);
  return { page, errs, ctx };
}

// [écran, onglet d'où il s'ouvre, comment on l'ouvre, à quoi on le reconnaît, son adresse]
type Vue = [string, string, (p: Page) => Promise<unknown>, (p: Page) => Promise<unknown>, string];
const VUES: Vue[] = [
  ['une tâche', 'planning', (p) => p.locator('.gtr[data-task=t-ex13]').click(), (p) => expect(p.locator('#e-t')).toHaveValue('Parquet chêne'), '#planning/tache/t-ex13'],
  ['une pièce du plan', 'plan', (p) => piece(p, 'r-cuisine'), (p) => expect(p.locator('#r-n')).toHaveValue('Cuisine'), '#plan/l1/r-cuisine'],
  ['une porte', 'plan', (p) => p.locator('#plan [data-open=o-ex0]').click({ force: true }), (p) => expect(p.locator('#fmenu [data-odel]')).toBeVisible(), '#plan/l1/o-ex0'],
  ['une pièce de la 3D', 'maison', (p) => p.locator('#sc [data-room=r-cuisine]').dispatchEvent('click'), (p) => expect(h2(p, 'Cuisine')).toBeVisible(), '#maison/r-cuisine'],
  ['les quantités', 'budget', async (p) => { await p.click('[data-t4menu]'); await p.locator('#sc [data-goqty]').click(); }, (p) => expect(p.locator('#sc .crumb')).toContainText('Quantités et estimation'), '#budget/quantites'],
  ['le suivi des poses', 'planning', (p) => p.locator('#sc [data-goboard]').click(), (p) => expect(p.locator('#sc .crumb')).toContainText('Suivi des poses'), '#planning/poses'],
  ['les plans en PDF', 'plan', async (p) => { await p.click('#hmenu'); await p.click('[data-hm=pdf]'); }, (p) => expect(p.locator('#sc [data-pdf]')).toBeVisible(), '#plan/pdf'],
  ['la toiture', 'plan', (p) => menu(p, '#tools [data-roofed]'), (p) => expect(h2(p, /^Toiture$/)).toBeVisible(), '#plan/toiture'],
  ['le plan de fond', 'plan', (p) => menu(p, '#tools [data-calque]'), (p) => expect(h2(p, 'Partir d\'un plan existant')).toBeVisible(), '#plan/l1/fond'],
  ['le lexique', 'budget', async (p) => { await p.click('#haide'); await p.click('[data-bv=mots]'); }, (p) => expect(h2(p, 'Les mots du bâtiment')).toBeVisible(), '#lexique'],
];
for (const [nom, o, ouvrir, vu, hash] of VUES) test(`NO4 : ${nom} : adresse, rechargement et « Précédent »`, async ({ page, context }) => {
  const errs = erreurs(page); await maison(page);
  await onglet(page, o === 'planning' ? 'budget' : 'planning'); await onglet(page, o);
  if (o === 'maison') await expect(page.locator('#busy')).toBeHidden({ timeout: 30_000 });
  await adresse(page).toBe('#' + o);
  await ouvrir(page); await vu(page); await adresse(page).toBe(hash);
  await page.waitForTimeout(300);
  await page.reload(); await vu(page); await adresse(page).toBe(hash);
  await page.goBack(); await adresse(page).toBe('#' + o); await expect(allume(page)).toHaveAttribute('data-go', o);
  await page.goForward(); await vu(page); await adresse(page).toBe(hash);
  // la même adresse, ouverte directement : « Précédent » mène à l'onglet, pas hors de la maison
  const autre = await context.newPage(), errs2 = erreurs(autre);
  await autre.goto('/?m=local' + hash); await vu(autre); await adresse(autre).toBe(hash);
  await autre.goBack(); await expect(allume(autre)).toHaveAttribute('data-go', nom === 'le lexique' ? 'plan' : o); expect(new URL(autre.url()).search).toBe('?m=local');
  expect([...errs, ...errs2]).toEqual([]);
});

test('NO4 : le niveau et le calque se rechargent, sans allonger « Précédent »', async ({ page }) => {
  await maison(page); await onglet(page, 'budget'); await onglet(page, 'plan');
  await menu(page, '#tools [data-lvl=l2]'); await adresse(page).toBe('#plan/l2');
  await menu(page, '#tools [data-layer=elec]'); await adresse(page).toBe('#plan/l2/electricite');
  await page.reload(); await expect(page.locator('#tools [data-disp]')).toContainText('Électricité');
  await expect(page.locator('#plan')).toHaveAttribute('aria-label', /Étage/);
  await page.goBack(); await expect(allume(page)).toHaveText('Budget');
});

test('NO4 : d\'une pièce à l\'autre, « Précédent » ferme la fiche ; fermée à l\'écran, elle ne revient pas', async ({ page }) => {
  await maison(page); await onglet(page, 'budget'); await onglet(page, 'plan');
  for (const r of ['r-cuisine', 'r-sejour', 'r-bureau']) { await piece(page, r); await page.waitForTimeout(80); }
  await page.keyboard.press('Escape'); await expect(planSeul(page)).toBeVisible();
  await piece(page, 'r-cuisine'); await adresse(page).toBe('#plan/l1/r-cuisine');
  await page.click('#fmenu [data-fmferme]'); await adresse(page).toBe('#plan');
  await page.goBack(); await expect(allume(page)).toHaveText('Budget');
});

test('NO4 : une tâche ouverte depuis une pièce, deux « Précédent »', async ({ page }) => {
  await maison(page); await onglet(page, 'maison'); await expect(page.locator('#busy')).toBeHidden({ timeout: 30_000 });
  await page.locator('#sc [data-room=r-cuisine]').dispatchEvent('click'); await page.locator('#sc [data-task]').first().click();
  await expect(page.locator('.t4f [data-back]')).toHaveText('Revenir à : Cuisine');
  await page.reload(); await expect(page.locator('.t4f [data-back]')).toHaveText('Revenir à : Cuisine');
  await page.goBack(); await adresse(page).toBe('#maison/r-cuisine'); await expect(h2(page, 'Cuisine')).toBeVisible();
  await page.goBack(); await adresse(page).toBe('#maison'); await expect(page.locator('#sc [data-room=r-cuisine]')).toBeAttached();
});

test('NO4 : la visite 3D se quitte avec « Précédent », et se rouvre à son adresse', async ({ page }) => {
  const errs = erreurs(page); await maison(page); await onglet(page, 'maison'); await expect(page.locator('#busy')).toBeHidden({ timeout: 30_000 });
  await page.locator('#tools [data-walk]').first().click(); await expect(page.locator('#wkmap')).toBeVisible({ timeout: 30_000 });
  await adresse(page).toBe('#maison/visite'); await page.waitForTimeout(600);
  await page.goBack(); await expect(page.locator('#wkmap')).toHaveCount(0); await adresse(page).toBe('#maison'); await expect(allume(page)).toHaveText('3D');
  await page.goto('/?m=local#planning'); await expect(page.locator('.gantt')).toBeVisible();
  await page.goto('/?m=local#maison/visite'); await page.reload(); await expect(page.locator('#wkmap')).toBeVisible({ timeout: 40_000 });
  await page.click('[data-walkx]'); await expect(page.locator('#wkmap')).toHaveCount(0); await adresse(page).toMatch(/^#maison(?!\/visite)/);
  expect(errs).toEqual([]);
});

test('NO4 : l\'étape du Dossier est dans l\'adresse', async ({ page }) => {
  await maison(page); await onglet(page, 'dossier'); await page.locator('[data-dpet="5"]').click();
  await adresse(page).toBe('#dossier/5'); await page.waitForTimeout(800);
  // rechargée aussitôt, avant même que le Dossier soit dessiné
  await page.goto('/?m=local#plan'); await expect(allume(page)).toHaveText('Plan'); await page.goto('/?m=local#dossier/5'); await page.reload();
  await expect(page.locator('[data-dpet="5"]')).toHaveAttribute('aria-expanded', 'true', { timeout: 15_000 });
  await page.waitForTimeout(700); await adresse(page).toBe('#dossier/5');
});

test('NO4 : une tâche ou une pièce disparue : un message, puis l\'onglet', async ({ page }) => {
  await maison(page);
  for (const [hash, m, o] of [['#planning/tache/t-parti', 'Cette tâche n\'existe plus.', 'Calendrier'], ['#plan/l1/r-partie', 'Cette pièce n\'existe plus.', 'Plan']]) {
    await page.goto('about:blank'); await page.goto('/?m=local' + hash);
    await expect(page.locator('#tmsg')).toHaveText(m); await expect(page.locator('#toast')).toHaveClass(/on/); await expect(allume(page)).toHaveText(o);
  }
  // adresse changée à la main dans la page ouverte
  await page.evaluate(() => { location.hash = '#planning/tache/t-ex13'; }); await expect(page.locator('#e-t')).toHaveValue('Parquet chêne');
  await page.goBack(); await expect(allume(page)).toHaveText('Plan');
});

test('NO4 : une tâche pas encore dans la copie de l\'appareil s\'ouvre quand la base répond', async ({ base, browser }) => {
  const { page, ctx } = await enLigne(base, browser, 'coproprietaire', '#planning'); await expect(page.locator('.gantt')).toBeVisible(); await page.waitForTimeout(1000); await page.close();
  await base.ecrire('proprietaire', 'tasks', 't-neuve', { id: 't-neuve', t: 'Poser la verrière', lot: 'menu', rooms: [], d: '2027-01-04', w: 1, b: 0, s: 0, st: 'todo', a: '' });
  const p2 = await ctx.newPage(); await p2.goto(base.url + '#planning/tache/t-neuve');
  await expect(p2.locator('#e-t')).toHaveValue('Poser la verrière'); await adresse(p2).toBe('#planning/tache/t-neuve');
});

test('NO4 : « Copier le lien » d\'une tâche, dans une maison en ligne seulement', async ({ base, browser, page }) => {
  const { page: a, ctx, errs } = await enLigne(base, browser, 'proprietaire', '#planning/tache/t-elec');
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  await toutDeplier(a); await a.click('[data-lient]'); await expect(a.locator('#tmsg')).toContainText('Lien copié');
  const url = await a.evaluate(() => navigator.clipboard.readText());
  expect(url).toBe(base.url.startsWith('http') ? base.url + '#planning/tache/t-elec' : new URL(a.url()).origin + base.url + '#planning/tache/t-elec');
  for (const tel of [false, true]) {
    const { page: b } = await enLigne(base, browser, 'artisan', new URL(url).hash, tel);
    if (tel) { await expect(titre(b)).toHaveText('Électricité du séjour'); await expect(b.locator('[data-lient]')).toBeVisible(); } else await expect(b.locator('#e-t')).toHaveValue('Électricité du séjour');
  }
  expect(errs).toEqual([]);
  await maison(page); await onglet(page, 'planning'); await page.locator('.gtr[data-task=t-ex13]').click();
  await toutDeplier(page); await expect(page.locator('[data-rub=ag]')).toBeVisible(); await expect(page.locator('[data-lient]')).toHaveCount(0);
});

for (const [hash, t, attendue] of [['#planning/tache/t-elec', 'Électricité du séjour', ''], ['#planning', 'Calendrier', ''], ['#chantier', 'Aucune tâche en cours', ''], ['#artisans', /artisan/, ''], ['#dossier', 'Autorisations', ''], ['#budget', /encore libres|de trop|prévus/, ''], ['#depenses', /encore libres|de trop|prévus/, '#budget'], ['#plus', 'Aucune tâche en cours', '#chantier'], ['#depenses/nouvelle', 'Noter une dépense', ''], ['#lexique', 'Les mots du bâtiment', ''], ['#chantier/reprise', 'Un point à reprendre', ''], ['#plan/l1/r-cuisine', 'Cuisine', ''], ['#plan/pdf', 'Ceci se prépare sur un grand écran', ''], ['#planning/tache/t-partie', 'Aucune tâche en cours', '#chantier']] as [string, string | RegExp, string][])
  test(`NT7 : au téléphone, ${hash} ouvre « ${t} » et y reste au rechargement`, async ({ base, browser }) => {
    const { page, errs } = await enLigne(base, browser, 'proprietaire', hash, true);
    await expect(titre(page)).toHaveText(t); await adresse(page).toBe(attendue || hash);
    if (hash.endsWith('partie')) await expect(page.locator('#tmsg')).toHaveText('Cette tâche n\'existe plus.');
    if (!attendue) { await page.reload(); await expect(titre(page)).toHaveText(t); await adresse(page).toBe(hash); }
    expect(errs).toEqual([]);
  });

test('NT11 : six changements d\'onglet, deux gestes pour sortir', async ({ base, browser }) => {
  const depart = 'Aucune tâche en cours', { page } = await enLigne(base, browser, 'proprietaire', '', true); await expect(titre(page)).toHaveText(depart);
  const long = await page.evaluate(() => history.length);
  await ptab(page, 'maison'); await page.waitForTimeout(100); await ptab(page, 'budget'); await page.waitForTimeout(100);
  for (const v of ['artisans', 'planning', 'dossier', 'planning']) { if (v === 'artisans') { await ptab(page, 'travaux'); await page.waitForTimeout(100); } await page.locator(`.pvues [data-pgo=${v}]`).tap(); await expect(page.locator(`.pvues [data-pgo=${v}]`)).toHaveAttribute('aria-pressed', 'true'); await page.waitForTimeout(100); }
  expect(await page.evaluate(() => history.length)).toBe(long + 1);
  await page.goBack(); await expect(titre(page)).toHaveText(depart);
  // l'écran de départ, touché : on y est revenu, le geste suivant sort
  await ptab(page, 'budget'); await page.locator('[data-pgo=ppay]').first().tap(); await expect(page.locator('.pmont')).toBeVisible();
  await telephone.travaux(page); await expect(titre(page)).toHaveText(depart); await page.waitForTimeout(300);
  expect(await page.evaluate(() => history.state.tel.n)).toBe(0);
  // une fiche garde son entrée
  await ptab(page, 'budget'); await page.locator('[data-pgo=ppay]').first().tap(); await expect(page.locator('.pmont')).toBeVisible();
  await page.goBack(); await expect(page.locator('.pfeu')).toHaveCount(0); await expect(page.locator('#ptabs [data-ptab=budget]')).toHaveAttribute('aria-current', 'true'); await page.goBack(); await expect(titre(page)).toHaveText(depart);
});

test('NO10 : lexique, quantités et onglets rendent la hauteur ; un second clic remonte en haut', async ({ page }) => {
  await maison(page);
  await page.setViewportSize({ width: 1440, height: 420 });
  for (const o of ['dossier', 'budget', 'planning']) {
    await onglet(page, o); await page.waitForTimeout(1000);
    await page.locator('#sheet').evaluate((e) => { e.scrollTop = 150; }); await page.waitForTimeout(100); const y = await haut(page); expect(y).toBeGreaterThan(100);
    await page.click('#haide'); await page.click('[data-bv=mots]'); await expect(h2(page, 'Les mots du bâtiment')).toBeVisible(); expect(await haut(page)).toBe(0);
    await page.click('#sc .back'); await expect(h2(page, 'Les mots du bâtiment')).toHaveCount(0); await expect.poll(() => haut(page)).toBe(y);
    await onglet(page, 'plan'); await expect(allume(page)).toHaveText('Plan'); await onglet(page, o); await expect.poll(() => haut(page)).toBe(y);
    await onglet(page, o); await expect.poll(() => haut(page)).toBe(0);
  }
  await page.setViewportSize({ width: 1440, height: 520 }); await onglet(page, 'budget'); await page.click('[data-t4menu]'); await page.locator('#sheet').evaluate((e) => { e.scrollTop = 60; }); const y = await haut(page); expect(y).toBeGreaterThan(0);
  await page.locator('#sc [data-goqty]').click(); await expect(page.locator('#sc .crumb')).toContainText('Quantités'); await page.click('#sc .crumb [data-back]'); await expect.poll(() => haut(page)).toBe(y);
});

test('NO14 : recliquer sur « Plan » ramène aux pièces, au niveau en cours', async ({ page }) => {
  await maison(page); await menu(page, '#tools [data-lvl=l2]');
  for (const reste of ['[data-layer=elec]', '[data-layer=plomb]', '[data-roofed]']) {
    const niveau = reste === '[data-roofed]' ? /Combles/ : /Étage/;
    await menu(page, `#tools ${reste}`); await onglet(page, 'plan');
    await expect(planSeul(page)).toBeVisible(); await expect(page.locator('#tools [data-disp]')).toContainText('Pièces');
    await expect(page.locator('#plan')).toHaveAttribute('aria-label', niveau); await expect(page.locator('#tools [data-lvlmenu]')).not.toContainText('Toit');
  }
  await page.locator('#plan [data-room]').first().click(); await onglet(page, 'plan'); await expect(planSeul(page)).toBeVisible();
  // après un détour par un autre onglet, les pièces plutôt que la toiture
  await menu(page, '#tools [data-roofed]'); await onglet(page, 'budget'); await onglet(page, 'plan'); await expect(planSeul(page)).toBeVisible();
});

test('NO14 : dans la 3D, « Voir le chantier avancer » lance les dates', async ({ page }) => {
  const errs = erreurs(page); await maison(page);
  await onglet(page, 'planning'); await expect(page.locator('#sc').getByText('Voir le chantier avancer')).toHaveCount(0); // un seul bouton, dans la 3D
  // la lecture dure quelques secondes : on la guette à chaque image, sans quoi une machine chargée la manque
  const avance = () => page.waitForFunction(() => { const t = document.querySelector('#scrub:not([hidden]) #atl')?.textContent; return !!t && !/Aujourd'hui/.test(t); }, null, { polling: 'raf', timeout: 40_000 });
  await onglet(page, 'maison'); await page.click('.tz-3d [data-film]'); await avance();
  // après un détour, la barre des dates est restée ouverte : la lecture finie, son bouton la relance
  await onglet(page, 'planning'); await onglet(page, 'maison');
  await expect(page.locator('#atl')).toContainText('Aujourd\'hui', { timeout: 40_000 }); await page.click('#play'); await avance();
  expect(errs).toEqual([]);
});

test('NO4 : l\'exemple rechargé garde l\'écran sur ordinateur', async ({ page }) => {
  await exemple(page); await onglet(page, 'planning'); await page.locator('.gtr[data-task=t-ex13]').click(); await expect(page.locator('#e-t')).toBeVisible();
  await page.reload(); await expect(page.locator('#e-t')).toHaveValue('Parquet chêne');
  await page.goBack(); await expect(page.locator('.gantt')).toBeVisible();
});

// ------------------------------------------------------------------ avec le lot 2B : lancement, mot de passe, niveau
test('NO4 et NT9 : au lancement, l\'ordinateur rouvre la tâche quittée', async ({ base, browser }) => {
  const { page, ctx } = await enLigne(base, browser, 'proprietaire', '#planning/tache/t-elec');
  await expect(page.locator('#e-t')).toHaveValue('Électricité du séjour'); await page.goto('about:blank'); await page.close();
  const suite = await ctx.newPage(), errs = erreurs(suite); await suite.goto('/');
  await expect(suite.locator('#e-t')).toHaveValue('Électricité du séjour'); await adresse(suite).toBe('#planning/tache/t-elec');
  expect(errs).toEqual([]);
});
for (const tel of [false, true]) test(`NT7 et NT8 : après le mot de passe oublié, la tâche du lien s'ouvre (${tel ? 'téléphone' : 'ordinateur'})`, async ({ base, browser }) => {
  const ctx = await base.contexte(browser, null, tel ? TEL : { viewport: { width: 1440, height: 900 } }), page: Page = await ctx.newPage();
  await page.goto(base.url + '#planning/tache/t-elec'); await page.fill('[name=email]', COMPTES.artisan.email); await page.click('[data-magic]');
  await expect(page.getByRole('heading', { name: 'Regardez vos e-mails' })).toBeVisible();
  const lien: Page = await ctx.newPage(), errs = erreurs(lien);
  await lien.goto(`/?token_hash=lien-${COMPTES.artisan.email}&type=recovery`); await lien.click('[data-golink]');
  await lien.fill('[name=pw]', 'nouveau-mot-de-passe'); await lien.fill('[name=pw2]', 'nouveau-mot-de-passe'); await lien.keyboard.press('Enter');
  if (tel) await expect(titre(lien)).toHaveText('Électricité du séjour'); else await expect(lien.locator('#e-t')).toHaveValue('Électricité du séjour');
  await adresse(lien).toBe('#planning/tache/t-elec'); expect(errs).toEqual([]);
});
test('NO4 : connexion très lente, les tâches arrivent en dernier : le lien ouvre quand même la tâche', async ({ base, browser }) => {
  const ctx = await base.contexte(browser, 'proprietaire', { viewport: { width: 1440, height: 900 } }), page: Page = await ctx.newPage(), errs = erreurs(page);
  // au bout de 10 s, la maison s'affiche avec ce qu'elle a ; les pièces arrivent ensuite, puis les tâches
  for (const [coll, ms] of [['rooms', 11_000], ['tasks', 14_000]] as const) await page.route(new RegExp(`/rest/v1/docs.*coll=eq\\.${coll}`), async (r) => { await new Promise((ok) => setTimeout(ok, ms)); await r.fallback(); });
  await page.goto(base.url + '#planning/tache/t-elec');
  await expect(page.locator('#e-t')).toHaveValue('Électricité du séjour', { timeout: 30_000 }); await adresse(page).toBe('#planning/tache/t-elec'); expect(errs).toEqual([]);
});
test('NO4 et NO11 : une adresse avec un niveau garde ce niveau, du plan à la 3D et retour', async ({ page }) => {
  await maison(page); await page.goto('/?m=local#plan/l2'); await expect(page.locator('#plan')).toHaveAttribute('aria-label', /Étage/);
  await onglet(page, 'maison'); await expect(page.locator('#busy')).toBeHidden({ timeout: 30_000 });
  await onglet(page, 'plan'); await adresse(page).toBe('#plan/l2');
  await page.goBack(); await expect(allume(page)).toHaveText('3D'); await page.goBack(); await adresse(page).toBe('#plan/l2');
});
