import { devices, type Browser, type Page } from '@playwright/test';
import { test, expect, MAISON, type Compte } from './base-simulee';
import { contraste, erreurs, vers, versSansViser, allume, piece } from './outils';

// Audit de la navigation (passe 5), étape 3 sur ordinateur, NO8 : l'onglet « Chantier ».

const onglet = vers;
const adresse = (page: Page) => expect.poll(() => decodeURIComponent(new URL(page.url()).hash));
const page1 = (page: Page) => page.locator('#sc .t4');

async function maison(page: Page, hash = '#chantier') {
  await page.goto('/?m=local&debug'); await page.locator('.how').waitFor();
  await page.evaluate(() => (window as any).__app.nav.loadSample());
  await page.waitForTimeout(1500);
  await expect(page.locator('#svst')).toHaveAttribute('data-st', 'ok', { timeout: 20_000 });
  await page.waitForTimeout(800);
  await page.goto('/?m=local' + hash); await page.locator('#sc :is(h2, .tt):visible, .app.colonne [data-lvlmenu]:visible, .app.large [data-walk]:visible').first().waitFor();
}
async function enLigne(base: any, browser: Browser, compte: Compte, hash = '') {
  const page: Page = await (await base.contexte(browser, compte, { viewport: { width: 1440, height: 900 } })).newPage(), errs = erreurs(page);
  await page.goto(base.url + hash); return { page, errs };
}

test('NO8 : « Travaux » s\'ouvre sur les tâches, même vide, et revient à la vue quittée', async ({ page }) => {
  await page.goto('/?m=local'); await page.locator('.how').waitFor(); await expect(page.locator('header nav [aria-current=true]')).toHaveText('Maison');
  await page.click('header nav [data-onglet=travaux]'); await expect(allume(page)).toHaveText('Tâches');
  await onglet(page, 'planning'); await page.click('#sc .t4b [data-new]'); await expect(page.locator('#t4-t')).toBeFocused();
  await page.keyboard.type('Peindre'); await page.keyboard.press('Enter'); await expect(page.locator('.gtr')).toHaveCount(1);
  await onglet(page, 'plan'); await page.click('header nav [data-onglet=travaux]'); await expect(allume(page)).toHaveText('Calendrier');
  await onglet(page, 'chantier'); await expect(page1(page)).toContainText('Peindre'); await adresse(page).toBe('#chantier');
});

test('NO8 : tâches rangées par urgence ; chaque ligne mène à son objet, et le retour garde la place', async ({ page }) => {
  const errs = erreurs(page); await maison(page);
  await expect(allume(page)).toHaveText('Tâches'); await expect(page).toHaveTitle(/^Tâches · /);
  await expect(page1(page).locator('.t4s')).toContainText(/^4 terminées sur 16\. Fin prévue le /);
  await expect(page1(page).locator('.t4g h3').first()).toHaveText('En retard');
  await page.locator('#sheet').evaluate((e) => { e.scrollTop = 90; });
  await page1(page).locator('[data-task=t-ex7]').click();
  await expect(page.locator('#e-t')).toHaveValue('Pompe à chaleur et radiateurs'); await expect(allume(page)).toHaveText('Tâches');
  await expect(page1(page)).toBeVisible(); // la liste reste à côté de la fiche
  await page.click('[data-t4x]'); await expect(page.locator('.t4f')).toHaveCount(0); expect(await page.locator('#sheet').evaluate((e) => e.scrollTop)).toBe(90);
  await page.keyboard.press('Escape'); await expect(page1(page)).toBeVisible(); // onglet : Échap n'en sort pas
  // les paiements sont dans Budget, chacun mène à sa tâche
  await onglet(page, 'budget'); await page1(page).locator('.t4y .t4o').first().click(); await expect(page.locator('#e-t')).toHaveValue('Électricité RDC (mise aux normes)');
  await page.waitForTimeout(300); await page.goBack(); await expect(page.locator('.t4f')).toHaveCount(0); await expect(allume(page)).toHaveText('Budget');
  await page.waitForTimeout(300); await page.reload(); await expect(page1(page).locator('.t4y').first()).toBeVisible(); await page.goBack(); await expect(allume(page)).toHaveText('Tâches');
  expect(errs).toEqual([]);
});

test('NO8 : la dernière pièce ouverte se reprend en un clic', async ({ page }) => {
  await maison(page, '#plan'); await piece(page, 'r-cuisine'); await expect(page.locator('#r-n')).toHaveValue('Cuisine');
  await onglet(page, 'chantier'); const r = page1(page).locator('[data-reprendre]'); await expect(r).toContainText('Reprendre : Cuisine');
  await page.waitForTimeout(300); await page.reload(); await expect(r).toContainText('Reprendre : Cuisine');
  await r.click(); await expect(page.locator('#r-n')).toHaveValue('Cuisine'); await adresse(page).toBe('#plan/l1/r-cuisine');
});

test('NO8 : la maison d\'un chantier lancé s\'ouvre sur « Chantier », sauf si l\'adresse demande autre chose', async ({ page }) => {
  await maison(page, '#plan'); await expect(allume(page)).toHaveText('Plan');
  await page.goto('/icon.svg'); await page.goto('/?m=local'); await expect(page1(page)).toBeVisible(); await adresse(page).toBe('#chantier');
});

test('NO8 : un onglet touché pendant le chargement n\'est pas remplacé par « Chantier »', async ({ base, browser }) => {
  const { page } = await enLigne(base, browser, 'proprietaire'); await versSansViser(page, 'planning');
  await expect(page.locator('.gtr[data-task]').first()).toBeVisible(); await expect(allume(page)).toHaveText('Calendrier');
});

test('NO8 : « Continuer » reprend l\'écran quitté, puis « Chantier » après quelques jours', async ({ page }) => {
  await maison(page, '#dossier'); await page.locator('.sous [data-go=dossier][aria-pressed=true]').waitFor(); await page.waitForTimeout(500);
  await page.goto('/icon.svg');
  const lire = () => page.evaluate(() => JSON.parse(localStorage.getItem('mareno.place.local')!));
  expect(await lire()).toMatchObject({ o: 'dossier', c: 1 });
  await page.goto('/'); await expect(page.locator('.hgo [data-open]').first()).toHaveText('Continuer · Autorisations');
  await page.locator('.hgo [data-open]').first().click(); await expect(allume(page)).toHaveText('Autorisations'); await page.waitForTimeout(500);
  await page.goto('/icon.svg');
  await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('mareno.place.local')!); p.q -= 5 * 864e5; localStorage.setItem('mareno.place.local', JSON.stringify(p)); });
  await page.goto('/'); await expect(page.locator('.hgo [data-open]').first()).toHaveText('Continuer · Tâches');
  await page.locator('.hgo [data-open]').first().click(); await expect(page1(page)).toBeVisible();
  await expect(page1(page).locator('[data-reprendre]')).toContainText('Reprendre : Autorisations');
  await page1(page).locator('[data-reprendre]').click(); await expect(allume(page)).toHaveText('Autorisations');
});

test('NO8 : la 3D garde ses pièces et mène au chantier', async ({ page }) => {
  await maison(page, '#maison'); const s = page.locator('#sc');
  await expect(s.locator('h2')).toBeHidden(); await page.setViewportSize({ width: 860, height: 900 }); // grand écran : la 3D seule
  await expect(s.locator('.rooms [data-room]').first()).toBeVisible(); await expect(s.locator('.tk')).toHaveCount(0); await expect(s).not.toContainText('Payé à ce jour');
  await s.locator('[data-go=chantier]').click(); await expect(page1(page)).toBeVisible();
});

test('NO8 : chaque rôle voit ce à quoi il a droit', async ({ base, browser }) => {
  for (const compte of ['proprietaire', 'artisan', 'lecteur', 'maitre_oeuvre'] as Compte[]) {
    const { page, errs } = await enLigne(base, browser, compte); await expect(page1(page)).toBeVisible();
    await expect(page1(page).locator('[data-new]')).toHaveCount(['proprietaire', 'maitre_oeuvre'].includes(compte) ? 1 : 0);
    await onglet(page, 'budget'); await expect(page.locator('#sc')).toContainText(compte === 'artisan' ? 'Vos montants' : 'Mon budget');
    if (compte === 'artisan') { await expect(page.locator('.kpis')).toContainText(/5\s000/); await expect(page.locator('#sc')).not.toContainText('Mon budget'); }
    expect(errs).toEqual([]); await page.context().close();
  }
});
test('NO8 : l\'artisan sans tâche confiée ne voit aucun montant', async ({ base, browser }) => {
  const t = (await base.doc('tasks', 't-elec'))!; await base.ecrire('proprietaire', 'tasks', 't-elec', { ...t, mb: undefined });
  const { page } = await enLigne(base, browser, 'artisan'); await expect(page1(page)).toContainText('Aucune tâche ne vous est confiée');
  await expect(page1(page)).not.toContainText('€');
});

for (const scheme of ['light', 'dark'] as const) test(`NO8 : contraste et débordement à 100, 200 et 400 % (${scheme})`, async ({ page }) => {
  await page.emulateMedia({ colorScheme: scheme }); await maison(page);
  for (const [w, h] of [[1440, 900], [1000, 700], [861, 700], [720, 450], [600, 900], [360, 225]]) {
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(400);
    expect(await page.evaluate(contraste), `${w}`).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('#sheet')!.scrollWidth <= document.querySelector('#sheet')!.clientWidth), `${w}`).toBe(true);
    for (const b of await page.locator('header nav button:visible').all()) { const r = (await b.boundingBox())!; expect(r.x, `${w}`).toBeGreaterThanOrEqual(0); expect(r.x + r.width, `${w}`).toBeLessThanOrEqual(w + 1); }
  }
});

test('NO8 : une tâche qui devait commencer le dit, comme au téléphone (NT13)', async ({ base, browser }) => {
  const jour = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  await base.sql("update public.docs set data = data || $1::jsonb where house_id = $2 and coll = 'tasks' and id = 't-elec'", [JSON.stringify({ st: 'todo', d: jour(-10), w: 4 }), MAISON.id]);
  const { page, errs } = await enLigne(base, browser, 'proprietaire', '#chantier');
  const L = page1(page).locator('.t4t', { has: page.locator('[data-task=t-elec]') });
  await expect(L).toContainText('Devait commencer');
  expect(errs).toEqual([]);
});

test('NO8 : version complète sur un téléphone : l\'onglet et la vue allumés restent visibles en entier', async ({ browser }) => {
  const { defaultBrowserType: _, ...tel } = devices['iPhone 13'], page = await (await browser.newContext({ ...tel, locale: 'fr-FR' })).newPage();
  await page.goto('/?m=exemple&appareil=complet'); await expect(page.locator('header nav [data-onglet=travaux]')).toBeVisible();
  await page.locator('.sous [data-go]').first().waitFor({ state: 'attached' }); // avant, l'application n'écoute pas encore les onglets
  // clic envoyé à l'onglet lui-même : seule sa place ensuite compte, pas un défilement fait par le test
  for (const k of ['dossier', 'planning', 'chantier', 'budget', 'plan']) {
    await versSansViser(page, k);
    await expect(allume(page)).toHaveAttribute('data-go', k);
    await expect.poll(() => allume(page).evaluate((b) => { const B = b.getBoundingClientRect(), N = b.parentElement!.getBoundingClientRect(); return B.left >= N.left - 1 && B.right <= N.right + 1; }), { message: k }).toBe(true);
  }
});
