import { devices, type Browser, type Page } from '@playwright/test';
import { test, expect, type Compte } from './base-simulee';
import { contraste, erreurs, exemple, tel as telephone, vers } from './outils';

// Audit de la navigation (passe 5), étape 4, lot 4A : chercher dans la maison, sur ordinateur (NO15) et au téléphone (NT19).

const { defaultBrowserType: _, ...TEL } = devices['iPhone 13'];
const fenetre = (page: Page) => page.locator('dialog.rech');
const champ = (page: Page) => fenetre(page).locator('input');
const options = (page: Page) => fenetre(page).locator('[role=option]');
const choisi = (page: Page) => fenetre(page).locator('[role=option][aria-selected=true]');
const adresse = (page: Page) => expect.poll(() => decodeURIComponent(new URL(page.url()).hash));
async function ouvrir(page: Page) { await page.keyboard.press('Control+k'); await expect(champ(page)).toBeFocused(); }

async function enLigne(base: any, browser: Browser, compte: Compte, hash: string, tel = false) {
  const page: Page = await (await base.contexte(browser, compte, tel ? TEL : { viewport: { width: 1440, height: 900 } })).newPage(), errs = erreurs(page);
  await page.goto(base.url + hash); await expect(page.locator('#sc h2, #sc .tt').first()).toBeVisible(); return { page, errs };
}

test('NO15 : Ctrl+K, trois lettres, Entrée ; « Précédent » ramène d\'où l\'on vient', async ({ page }) => {
  const errs = erreurs(page); await exemple(page); await vers(page, 'budget'); await adresse(page).toBe('#budget');
  await ouvrir(page); await page.keyboard.type('pei');
  await expect(choisi(page)).toContainText('Peinture de toute la maison'); await expect(champ(page)).toHaveAttribute('aria-activedescendant', (await choisi(page).getAttribute('id'))!);
  await page.keyboard.press('Enter'); await expect(fenetre(page)).toHaveCount(0);
  await expect(page.locator('#e-t')).toHaveValue('Peinture de toute la maison'); await adresse(page).toBe('#planning/tache/t-ex15'); await expect(page.locator('#sheet')).toBeFocused();
  await page.waitForTimeout(300); await page.goBack(); await adresse(page).toBe('#budget');
  // une pièce d'un autre niveau, avec une faute de frappe
  await ouvrir(page); await page.keyboard.type('chaufferei'); await expect(choisi(page)).toContainText('Chaufferie'); await page.keyboard.press('Enter');
  await expect(page.locator('#r-n')).toHaveValue('Chaufferie'); await adresse(page).toBe('#plan/l0/r-chauff');
  await expect(page.locator('#plan [data-r="r-chauff"], #plan [data-room="r-chauff"]').first()).toBeVisible();
  expect(errs).toEqual([]);
});

test('NO15 : les derniers ouverts en premier ; Ctrl+K puis Entrée ramène au précédent', async ({ page }) => {
  await page.goto('/?m=local&debug'); await page.locator('.how').waitFor(); await page.evaluate(() => (window as any).__app.nav.loadSample());
  await page.waitForTimeout(2500); await expect(page.locator('#svst')).toHaveAttribute('data-st', 'ok', { timeout: 30_000 }); // maison enregistrée en entier
  // chaque écran est noté avant de passer au suivant : la recherche se charge un peu après l'ouverture
  for (const [h, c] of [['#planning/tache/t-ex9', 'tache:t-ex9'], ['#plan/l1/r-cuisine', 'piece:r-cuisine'], ['#budget', 'ecran:#budget']]) {
    await page.goto('/?m=local' + h); await adresse(page).toBe(h);
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('mareno.recents.local') || '[]')[0]), { timeout: 20_000 }).toBe(c);
  }
  await ouvrir(page);
  await expect(options(page).nth(0)).toContainText('Cuisine'); await expect(options(page).nth(1)).toContainText('Salle de bain complète');
  await page.reload(); await expect(page.locator('#hist')).toBeVisible({ timeout: 20_000 }); await page.waitForTimeout(2500); await ouvrir(page); await expect(options(page).nth(0)).toContainText('Cuisine'); // gardés sur l'appareil
  await page.keyboard.press('Enter'); await adresse(page).toBe('#plan/l1/r-cuisine');
  expect(await page.evaluate(() => localStorage.getItem('mareno.recents.local'))).not.toContain('Cuisine');
});

test('NO15 : la loupe ouvre, Échap ferme et rend le focus, Ctrl+K ferme aussi ; rien n\'atteint le plan', async ({ page }) => {
  await exemple(page); await vers(page, 'plan'); await page.click('#hcher'); await expect(champ(page)).toBeFocused();
  await page.keyboard.type('ro'); await page.keyboard.press('Delete'); await page.keyboard.press('Escape'); await expect(fenetre(page)).toHaveCount(0); await expect(page.locator('#hcher')).toBeFocused(); await adresse(page).toBe('#plan');
  await ouvrir(page); await page.keyboard.press('Control+k'); await expect(fenetre(page)).toHaveCount(0);
  await ouvrir(page); await page.mouse.click(20, 500); await expect(fenetre(page)).toHaveCount(0);
  await ouvrir(page); await page.keyboard.type('zzzz'); await expect(fenetre(page).locator('.rnul')).toHaveText('Rien à ce nom. Essayez un mot plus court.'); await expect(fenetre(page).locator('[role=status]')).toHaveText('Aucun résultat');
  await page.keyboard.press('Enter'); await expect(fenetre(page)).toBeVisible();
});

test('NO15 : un champ en cours de saisie est enregistré avant de chercher', async ({ page }) => {
  await exemple(page); await page.goto('/?m=exemple#planning/tache/t-ex15'); await page.locator('#e-t').waitFor(); await page.waitForTimeout(2000);
  await page.locator('#e-t').fill('Peinture blanche'); await ouvrir(page); await page.keyboard.type('blanche'); await expect(choisi(page)).toContainText('Peinture blanche');
});

test('NO15 : un artisan se trouve par son nom ; « Voir les autres » déplie', async ({ page }) => {
  await exemple(page); await ouvrir(page); await expect(options(page)).toHaveCount(8); await page.keyboard.type('garnier'); await expect(choisi(page)).toHaveText(/Plomberie Garnier\s*Artisan, plomberie/);
  await page.keyboard.press('Enter'); await expect(fenetre(page)).toHaveCount(0); await adresse(page).toMatch(/^#artisans\/./); await expect(page.locator('#sheet')).toContainText('Plomberie Garnier');
  await ouvrir(page); await page.keyboard.type('ajouter un devis'); await page.keyboard.press('Enter'); await adresse(page).toBe('#artisans'); await expect(page.locator('.t4f')).toContainText('devis');
  await page.keyboard.press('Escape'); await ouvrir(page);
  await champ(page).fill('paiement'); const n = await options(page).count(); const plus = fenetre(page).locator('.rplus').first(); await expect(plus).toContainText(/Voir les \d+ autres/); await plus.click();
  expect(await options(page).count()).toBeGreaterThan(n); await expect(champ(page)).toBeFocused();
});

test('étape 5 : « Façades » et « Importer un plan » remplacent la fiche des murs et niveaux', async ({ page }) => {
  await exemple(page);
  for (const [q, vu] of [['façades', '#sc .facb'], ['importer un plan', '#sc input[type=file]']]) {
    await ouvrir(page); await page.keyboard.type('épaisseur des murs'); await page.keyboard.press('Enter'); await expect(page.locator('#fmenu')).toContainText('Murs et niveaux');
    await ouvrir(page); await page.keyboard.type(q); await page.keyboard.press('Enter');
    await expect(page.locator(vu).first()).toBeAttached(); await expect(page.locator('#fmenu')).toBeHidden();
  }
});

test('NO15 : les actions partent de la recherche', async ({ page }) => {
  await exemple(page);
  await ouvrir(page); await page.keyboard.type('ajouter une tache'); await page.keyboard.press('Enter'); await expect(page.locator('#t4-t')).toBeFocused();
  await ouvrir(page); await page.keyboard.type('noter depense'); await page.keyboard.press('Enter'); await expect(page.locator('#dep-m')).toBeVisible(); await adresse(page).toBe('#budget');
  await ouvrir(page); await page.keyboard.type('ajouter une piece'); await page.keyboard.press('Enter'); await expect(page.locator('#dimpop :focus')).toHaveCount(1); await page.keyboard.press('Escape'); await expect(page.locator('#dimpop')).toHaveCount(0);
  await ouvrir(page); await page.keyboard.type('raccourcis'); await page.keyboard.press('Enter'); await expect(page.locator('dialog.raccourcis')).toContainText('Ctrl+K');
  await page.keyboard.press('Control+k'); await expect(fenetre(page)).toHaveCount(0); // une autre fenêtre est ouverte
  await page.keyboard.press('Escape'); await expect(page.locator('dialog.raccourcis')).toHaveCount(0); // Chromium la ferme un instant après la touche
  await ouvrir(page); await page.keyboard.type('theme sombre'); await page.keyboard.press('Enter'); await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('NO15 : chaque écran proposé s\'ouvre à son adresse', async ({ page }) => {
  const errs = erreurs(page); await page.goto('/?m=local&debug'); await page.locator('.how').waitFor(); await page.evaluate(() => (window as any).__app.nav.loadSample()); await page.waitForTimeout(2000);
  for (const [q, h] of [['electricite', '#plan/l1/electricite'], ['toit', '#plan/toiture'], ['suivi des poses', '#planning/poses'], ['quantites', '#budget/quantites'], ['plans en pdf', '#plan/pdf'], ['cadastre', '#plan/situation'], ['mairie', '#dossier'], ['mots du batiment', '#lexique'], ['chantier', '#chantier'], ['etage niveau', '#plan/l2'], ['paiements', '#budget'], ['3d', '#maison'], ['calendrier', '#planning']]) {
    await ouvrir(page); await champ(page).fill(q); await options(page).first().click(); await adresse(page).toBe(h);
  }
  expect(errs).toEqual([]);
});

test('NO15 et NT19 : l\'artisan ne trouve que ses montants, le lecteur aucune action', async ({ base, browser }) => {
  const peint = (await base.doc('tasks', 't-peint'))!;
  await base.ecrire('proprietaire', 'tasks', 't-peint', { ...peint, pay: [{ id: 'p-secret', n: 'Acompte peinture', m: 777, d: '2027-03-01', p: false }], dv: [{ id: 'd1', a: 'Couleurs Fictives', m: 1200 }] });
  for (const tel of [false, true]) {
    const a = await enLigne(base, browser, 'artisan', '#planning', tel), l = await enLigne(base, browser, 'lecteur', '#planning', tel), p = await enLigne(base, browser, 'proprietaire', '#planning', tel);
    for (const { page } of [a, l, p]) { await page.waitForTimeout(1500); await page.click('#hcher'); await expect(champ(page)).toBeFocused(); }
    await expect(fenetre(a.page)).not.toContainText('Quantités'); await expect(fenetre(l.page)).not.toContainText(/Nouvelle|Ajouter|Noter|photo/i);
    for (const q of ['777', 'acompte peinture', 'couleurs fictives']) {
      await champ(a.page).fill(q); await expect(fenetre(a.page).locator('.rnul')).toBeVisible();
      await champ(p.page).fill(q); await expect(options(p.page).first()).toBeVisible(); await champ(l.page).fill(q); await expect(options(l.page).first()).toBeVisible();
    }
    await champ(a.page).fill('peinture'); await expect(options(a.page)).toHaveCount(1); await expect(fenetre(a.page)).not.toContainText('€');
    await champ(a.page).fill('3500'); await expect(choisi(a.page)).toContainText('Solde'); await choisi(a.page).click(); // sa propre tâche
    await adresse(a.page).toBe(tel ? '#depenses/t-elec/p-solde' : '#planning/tache/t-elec');
    for (const { page, errs } of [a, l, p]) { expect(errs).toEqual([]); await page.context().close(); }
  }
});

test('NT19 : au téléphone, la loupe trouve une tâche ; la fiche se ferme sur l\'écran où elle se range', async ({ base, browser }) => {
  const { page, errs } = await enLigne(base, browser, 'proprietaire', '', true); await telephone.onglet(page, 'budget'); await page.waitForTimeout(1500);
  await page.locator('#hcher').tap(); await expect(champ(page)).toBeFocused();
  expect(await fenetre(page).evaluate((e) => { const r = e.getBoundingClientRect(); return [r.x, r.width, Math.round(r.bottom), r.y > 60] })).toEqual([0, 390, page.viewportSize()!.height, true]); await expect(options(page)).toHaveCount(7);
  await page.keyboard.type('demol'); await options(page).first().tap(); await expect(telephone.fiche(page)).toHaveText('Démolition des cloisons'); await adresse(page).toBe('#planning/tache/t-demol');
  await telephone.fermer(page); await expect(page.locator('.pvues [data-pgo=chantier]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#hcher').tap(); await page.keyboard.type('chambre'); await options(page).first().tap(); await expect(page.locator('.pcard h2')).toHaveText('Chambre'); await adresse(page).toBe('#plan/l1/r-chambre');
  await page.locator('#hcher').tap(); await page.keyboard.type('acompte'); await options(page).first().tap(); await expect(page.locator('.pmont')).toContainText('1'); await adresse(page).toBe('#depenses/t-elec/p-acompte'); await telephone.fermer(page); await adresse(page).toBe('#budget');
  // le geste retour ferme la recherche, sans changer d'écran
  await page.waitForTimeout(600); await page.locator('#hcher').tap(); await expect(fenetre(page)).toBeVisible(); await page.goBack(); await expect(fenetre(page)).toHaveCount(0); await adresse(page).toBe('#budget');
  // l'appareil photo s'ouvre pendant l'appui
  await page.locator('#hcher').tap(); await page.keyboard.type('photo'); const [f] = await Promise.all([page.waitForEvent('filechooser'), options(page).first().tap()]); expect(f).toBeTruthy();
  expect(errs).toEqual([]);
});

test('NT19 : téléphone couché, la loupe et les résultats tiennent', async ({ browser }) => {
  const page = await (await browser.newContext({ ...TEL, viewport: { width: 750, height: 342 } })).newPage(); await exemple(page);
  for (const t of ['travaux', 'maison'] as const) {
    await telephone.onglet(page, t); await page.locator('#hcher').tap(); await page.keyboard.type('elec');
    expect(await fenetre(page).evaluate((e) => { const r = e.getBoundingClientRect(), l = e.querySelector('#rech-l')!; return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight + 1 && l.clientHeight > 200 && l.scrollWidth <= l.clientWidth; })).toBe(true);
    await fenetre(page).locator('[data-refin]').tap(); await expect(fenetre(page)).toHaveCount(0);
  }
  await page.context().close();
});

test('étape 5 : les gestes du plan partent de la recherche', async ({ page }) => {
  const errs = erreurs(page); await exemple(page);
  for (const [q, t] of [['poser une porte', 'door'], ['poser une fenetre', 'win'], ['tracer une piece', 'draw']]) { await ouvrir(page); await page.keyboard.type(q); await page.keyboard.press('Enter'); await expect(page.locator(`#tools [data-tool=${t}]`).first()).toHaveAttribute('aria-pressed', 'true'); await page.keyboard.press('Escape'); }
  await ouvrir(page); await page.keyboard.type('facade'); await page.keyboard.press('Enter'); await expect(page.locator('#sc .facb')).toBeInViewport();
  await ouvrir(page); await page.keyboard.type('partager'); await page.keyboard.press('Enter'); await expect(page.locator('#hmpop')).toBeVisible();
  await page.keyboard.press('Escape'); await expect(page.locator('#hmpop')).toHaveCount(0); expect(errs).toEqual([]);
});

test('la recherche se rouvre aussitôt refermée, même si l\'appareil est chargé', async ({ page }) => {
  await exemple(page); await ouvrir(page); await page.keyboard.press('Escape'); await expect(fenetre(page)).toHaveCount(0);
  // refermée puis redemandée avant que le navigateur ait signalé la fermeture
  await page.evaluate(() => { const b = document.querySelector<HTMLElement>('#hcher')!; b.click(); document.querySelector<HTMLDialogElement>('dialog.rech')!.close(); b.click(); });
  await expect(fenetre(page)).toHaveCount(1); await expect(champ(page)).toBeFocused(); await page.waitForTimeout(300); await expect(champ(page)).toBeFocused();
});

test('étape 5 : au téléphone, « toit » montre le toit en 3D, « chantier » mène à Travaux', async ({ browser }) => {
  const page = await (await browser.newContext(TEL)).newPage(), errs = erreurs(page); await exemple(page);
  await page.locator('#hcher').tap(); await page.keyboard.type('toit'); await options(page).first().tap(); await adresse(page).toBe('#maison'); await expect(page.locator('#three canvas')).toBeVisible({ timeout: 30_000 });
  await page.locator('#hcher').tap(); await page.keyboard.type('chantier'); await expect(options(page).first()).toContainText('Travaux'); await options(page).first().tap(); await expect(page.locator('#ptabs [data-ptab=travaux]')).toHaveAttribute('aria-current', 'true');
  await page.locator('#hcher').tap(); await page.keyboard.type('ajouter un devis'); await options(page).first().tap(); await expect(telephone.fiche(page)).toHaveText('Nouveau devis');
  expect(errs).toEqual([]); await page.context().close();
});

test('NO15 : « Ouvrir sur mon téléphone » se trouve aussi par la recherche', async ({ base, browser }) => {
  const { page, errs } = await enLigne(base, browser, 'proprietaire', '#budget'); await ouvrir(page); await page.keyboard.type('telephone'); await page.keyboard.press('Enter'); await expect(page.locator('.vtel')).toBeVisible(); expect(errs).toEqual([]);
});

test('NO15 : sans réseau au premier usage, l\'app le dit', async ({ browser }) => {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1440, height: 900 } }), page = await ctx.newPage(); await page.route('**/assets/recherche-*.js', (r) => r.abort());
  await exemple(page); await page.click('#hcher'); await expect(page.locator('#toast')).toContainText('La recherche ne s\'ouvre pas'); await ctx.close();
});

test('NO15 : sur « Mes maisons », Ctrl+K n\'ouvre rien', async ({ base, browser }) => {
  const page = await (await base.contexte(browser, 'proprietaire', {})).newPage(); await page.goto('/?m='); await page.locator('.gate').first().waitFor(); await page.waitForTimeout(2000);
  await page.keyboard.press('Control+k'); await page.waitForTimeout(300); await expect(fenetre(page)).toHaveCount(0);
});

for (const scheme of ['light', 'dark'] as const) test(`NO15 et NT19 : contraste, zoom et en-tête (${scheme})`, async ({ page, browser }) => {
  await page.emulateMedia({ colorScheme: scheme }); await exemple(page); await vers(page, 'planning');
  for (const [w, h] of [[1440, 900], [1200, 800], [861, 700], [720, 450], [600, 900], [360, 225]]) {
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(300);
    const r = (await page.locator('#hcher').boundingBox())!, m = (await page.locator('#hmenu').boundingBox())!; expect(r.x, `${w}`).toBeGreaterThanOrEqual(0); expect(r.x + r.width, `${w}`).toBeLessThanOrEqual(m.x);
    for (const b of await page.locator('header nav button:visible').all()) { const x = (await b.boundingBox())!; expect(x.x + x.width, `${w}`).toBeLessThanOrEqual(w + 1); }
    await ouvrir(page); await page.keyboard.type('elec');
    expect(await fenetre(page).evaluate((e) => { const b = e.getBoundingClientRect(), l = e.querySelector('#rech-l')!; return b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight && l.scrollWidth <= l.clientWidth && l.clientHeight > 90; }), `${w}`).toBe(true);
    expect((await page.evaluate(contraste)).filter((x) => /rech|ropt|mark|rplus|raide|B\.|SMALL\./i.test(x)), `${w}`).toEqual([]);
    await page.keyboard.press('Escape');
  }
  const t = await (await browser.newContext({ ...TEL, colorScheme: scheme })).newPage(); await exemple(t); await t.locator('#hcher').tap(); await t.keyboard.type('elec');
  expect(await t.evaluate(() => { const l = document.querySelector('#rech-l')!; return l.scrollWidth <= l.clientWidth && [...l.querySelectorAll('[role=option]')].every((o) => o.getBoundingClientRect().height >= 48) && document.querySelector('header')!.scrollWidth <= innerWidth; })).toBe(true);
  await t.context().close();
});

test('le bouton de diagnostic, chargé à part, marche toujours', async ({ page }) => {
  await page.goto('/?m=exemple&diag'); await page.waitForTimeout(3000); await page.getByRole('button', { name: 'Diagnostic' }).click(); await expect(page.locator('textarea[readonly]')).toHaveValue(/niveau l1 « Rez-de-chaussée »/);
});
