import { devices, type Browser, type Page } from '@playwright/test';
import { test, expect, MAISON, type Compte } from './base-simulee';
import { erreurs, exemple, tel } from './outils';

// Audit passe 5, étape 1 : les pièges de navigation au téléphone (NT1, NT2, NT3, NT5, NT12, NT15).

const { defaultBrowserType: _, ...TEL } = devices['iPhone 13'];
const { onglet } = tel, titre = tel.page, fiche = tel.fiche;
const { fermer } = tel;
const maisons = (page: Page) => page.locator('#homeb');
const PHOTO = { name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') };

async function maison(base: any, browser: Browser, compte: Compte) {
  const page: Page = await (await base.contexte(browser, compte, TEL)).newPage(), errs = erreurs(page);
  await page.goto(base.url);
  await expect(titre(page)).toHaveText('Aucune tâche en cours');
  return { page, errs };
}

test('NT1 : la version complète propose de revenir au mode téléphone, dans la même maison', async ({ base, browser }) => {
  const { page, errs } = await maison(base, browser, 'proprietaire');
  await page.locator('#haide').tap();
  await page.getByRole('button', { name: 'Version complète' }).tap();
  await expect(page.locator('body')).not.toHaveClass(/phone/);
  // en haut du panneau, jusqu'à ce qu'on le ferme
  await expect(page.locator('.vcomp')).toBeVisible();
  await page.locator('.vcomp [data-pvu]').tap();
  await expect(page.locator('.vcomp')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#hmenu')).toBeVisible();
  // toujours dans le menu, en premier
  await page.locator('#hmenu').tap();
  await expect(page.locator('#hmpop button').first()).toHaveText(/Revenir au mode téléphone/);
  await page.locator('#hmpop [data-ptel]').tap();
  await expect(page.locator('body')).toHaveClass(/phone/);
  await expect(titre(page)).toHaveText('Aucune tâche en cours');
  await expect(page.locator('#bname')).toHaveText('Maison des Lilas');
  // le choix tient
  await page.reload();
  await expect(page.locator('#ptabs')).toBeVisible();
  expect(errs).toEqual([]);
});

test('NT1 : sur ordinateur, le menu ne parle pas du mode téléphone', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mareno.full', '1'));
  await exemple(page);
  await page.locator('#hmenu').click();
  await expect(page.locator('#hmpop')).toBeVisible();
  await expect(page.locator('[data-ptel]')).toHaveCount(0);
});

test('NT2 : une fiche se ferme sur l\'écran d\'où l\'on vient, sans sortir de la maison', async ({ base, browser }) => {
  const { page, errs } = await maison(base, browser, 'proprietaire');
  const adresse = page.url().split('#')[0];
  await expect(maisons(page)).toHaveAccessibleName('Mes maisons');
  await page.locator('[data-pgo=ptask][data-id=t-elec]').tap();
  await expect(fiche(page)).toHaveText('Électricité du séjour');
  // une fiche ouverte depuis une autre le dit, et y ramène ; un double appui ne ferme qu'une fiche
  await page.locator('.pfeu [data-pgo=artisan]').tap();
  await expect(fiche(page)).not.toHaveText('Électricité du séjour');
  await expect(page.locator('[data-pret]')).toHaveText('‹ Électricité du séjour');
  await page.locator('[data-pret]').dblclick();
  await expect(fiche(page)).toHaveText('Électricité du séjour');
  await page.locator('.pfeu [data-pgo=pexp]').tap();
  await expect(fiche(page)).toHaveText('Noter une dépense');
  await page.locator('[data-pret]').tap();
  await expect(fiche(page)).toHaveText('Électricité du séjour');
  // × ferme tout, sur l'écran de départ
  await fermer(page);
  await expect(page.locator('.pfeu')).toHaveCount(0);
  await expect(titre(page)).toHaveText('Aucune tâche en cours');
  expect(page.url().split('#')[0]).toBe(adresse);
  // depuis chaque vue de Travaux et depuis Budget
  for (const [v, nom] of [['artisans', /artisan/], ['planning', /^Calendrier$/]] as const) {
    await tel.travaux(page, v); await expect(titre(page)).toHaveText(nom);
    await page.locator('#sc :is([data-pgo=artisan],[data-pgo=ptask])').first().tap(); await expect(page.locator('.pfeu')).toBeVisible();
    await fermer(page); await expect(titre(page)).toHaveText(nom);
  }
  await onglet(page, 'budget'); const budget = await titre(page).innerText();
  await page.locator('[data-pgo=ppay]').first().tap(); await expect(page.locator('.pfeu .pmont')).toBeVisible();
  await page.locator('.pfond').tap({ position: { x: 20, y: 20 } }); // toucher à côté ferme aussi
  await expect(page.locator('.pfeu')).toHaveCount(0); await expect(titre(page)).toHaveText(budget);
  // l'onglet Travaux rouvre la vue où l'on était
  await onglet(page, 'travaux'); await expect(titre(page)).toHaveText('Calendrier');
  // pièce du plan
  await onglet(page, 'maison');
  await page.locator('#plan [data-room=r-sejour]').first().tap();
  await expect(fiche(page)).toHaveText('Séjour');
  await page.locator('.pcard .pfx').tap();
  await expect(page.locator('.pcard')).toHaveCount(0); await expect(page.locator('#pmais')).toBeVisible();
  // en haut à gauche, « Mes maisons »
  await maisons(page).tap();
  await expect(page.locator('.hcard').first()).toBeVisible();
  expect(errs).toEqual([]);
});

test('NT2 : page ouverte directement sur la 3D, l\'onglet Maison est allumé et le plan est à côté', async ({ base, browser }) => {
  const page: Page = await (await base.contexte(browser, 'proprietaire', TEL)).newPage();
  await page.goto(base.url + '#maison');
  await expect(page.locator('#three canvas')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#busy')).toBeHidden({ timeout: 30_000 });
  await expect(page.locator('#ptabs [data-ptab=maison]')).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('[data-pmvue="3d"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.pmseg [data-pmvue=plan]').tap();
  await expect(page.locator('#plan [data-room=r-sejour]').first()).toBeVisible();
});

for (const compte of ['proprietaire', 'maitre_oeuvre'] as const) {
  test(`NT3 : la 3D du téléphone ne propose pas de créer une tâche (${compte})`, async ({ base, browser }) => {
    const { page, errs } = await maison(base, browser, compte);
    await onglet(page, 'maison');
    await page.locator('[data-pmvue="3d"]').tap();
    await expect(page.locator('#three canvas')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('#busy')).toBeHidden({ timeout: 30_000 });
    await expect(page.locator('#sheet [data-new]')).toHaveCount(0);
    expect(errs).toEqual([]);
  });
}

for (const [compte, noms] of [['proprietaire', ['Une tâche', 'Un devis', 'Une photo', 'Une dépense', 'Une mesure', 'Un point à reprendre']], ['maitre_oeuvre', ['Une tâche', 'Une photo', 'Un point à reprendre']], ['artisan', ['Une dépense']], ['lecteur', []]] as [Compte, string[]][]) {
  test(`NT5 : bouton +, seulement les gestes permis (${compte})`, async ({ base, browser }) => {
    const { page } = await maison(base, browser, compte);
    if (compte === 'maitre_oeuvre') await expect(page.locator('.banner')).toContainText('Les dates se changent sur tablette ou ordinateur.');
    if (!noms.length) { await expect(page.locator('#pajout')).toBeHidden(); return; }
    await page.locator('#pajout').tap();
    await expect(page.locator('.pajouts button b')).toHaveText(noms);
    await expect(page.locator('.pajouts button:disabled')).toHaveCount(0);
  });
}

test('NT5 : le maître d\'œuvre choisit la tâche, puis la photo y est en base', async ({ base, browser }) => {
  const { page, errs } = await maison(base, browser, 'maitre_oeuvre');
  await tel.ajouter(page, 'Une photo');
  await expect(fiche(page)).toHaveText('Photo de quelle tâche ?');
  const choix = page.waitForEvent('filechooser');
  await page.locator('[data-pphoto=t-peint]').tap();
  await (await choix).setFiles(PHOTO);
  await expect(fiche(page)).toHaveText('Peinture');
  await expect(page.locator('.ppics .ppic')).toHaveCount(1);
  await expect.poll(async () => (await base.doc('tasks', 't-peint'))?.pics?.length).toBe(1);
  expect((await base.doc('tasks', 't-peint'))!.b).toBe(1200);
  expect((await base.doc('meta', 'house'))!.ranger).toBeUndefined();
  // le retour ne repasse pas par la question
  await page.waitForTimeout(300);
  await page.goBack();
  await expect(page.locator('.pfeu')).toHaveCount(0);
  await expect(titre(page)).toHaveText('Aucune tâche en cours');
  expect(errs).toEqual([]);
});

for (const [compte, nom] of [['proprietaire', 'Inviter un artisan ou un proche'], ['artisan', 'Compte et partage'], ['lecteur', 'Compte et partage'], ['maitre_oeuvre', 'Compte et partage']] as [Compte, string][]) {
  test(`NT12 : « Partager ou imprimer » mène aux membres, « Mes maisons » déconnecte (${compte})`, async ({ base, browser }) => {
    const { page } = await maison(base, browser, compte);
    await page.locator('#hmenu').tap();
    await page.locator('#hmpop [role=menuitem]', { hasText: nom }).tap();
    await expect(page.locator('.gate')).toContainText(MAISON.nom);
    await page.locator('.gate [data-close]').tap(); await expect(page.locator('.gate')).toHaveCount(0);
    // « Se déconnecter » est sur « Mes maisons »
    await maisons(page).tap();
    await page.locator('[data-out]').tap();
    await expect(page.locator('.gate form, .gate .welgo').first()).toBeVisible();
    await expect(page.locator('.hcard')).toHaveCount(0);
  });
}

test('NT12 : le menu du partage se ferme avec sa croix, à côté, et au geste retour', async ({ base, browser }) => {
  const { page } = await maison(base, browser, 'proprietaire'), menu = page.locator('#hmpop');
  await onglet(page, 'budget'); const t = await titre(page).innerText();
  await page.locator('#hmenu').tap(); await menu.getByRole('menuitem', { name: 'Fermer' }).tap(); await expect(menu).toHaveCount(0);
  await page.locator('#hmenu').tap(); await expect(menu).toBeVisible(); await page.touchscreen.tap(195, 120); await expect(menu).toHaveCount(0);
  await page.locator('#hmenu').tap(); await expect(menu).toBeVisible(); await page.goBack(); await expect(menu).toHaveCount(0);
  await expect(titre(page)).toHaveText(t);
});

test('NT12 : le thème se choisit dans « ? » et reste au rechargement', async ({ base, browser }) => {
  const { page } = await maison(base, browser, 'artisan');
  await page.locator('#haide').tap();
  const T = page.getByRole('button', { name: /^Thème/ }), html = page.locator('html');
  for (let i = 0; i < 3 && (await html.getAttribute('data-theme')) !== 'dark'; i++) await T.tap();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'dark');
});

test('NT15 : sans pièce, ni « Une mesure » ni liste des niveaux', async ({ base, browser }) => {
  for (const id of ['r-sejour', 'r-cuisine', 'r-chambre']) await base.ecrire('proprietaire', 'rooms', id, null);
  const { page } = await maison(base, browser, 'proprietaire');
  await page.locator('#pajout').tap();
  await expect(page.locator('.pajouts button b')).toHaveText(['Une tâche', 'Un devis', 'Une photo', 'Une dépense', 'Un point à reprendre']);
  await onglet(page, 'maison');
  await expect(page.locator('#pmais [data-pmo]')).toHaveCount(0);
});
