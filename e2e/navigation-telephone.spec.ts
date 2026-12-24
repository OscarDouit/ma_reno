import { devices, type Browser, type Page } from '@playwright/test';
import { test, expect, type Compte } from './base-simulee';
import { erreurs, exemple } from './outils';

// Audit passe 5, étape 1 : les pièges de navigation au téléphone (NT1, NT2, NT3, NT5, NT12, NT15).

const { defaultBrowserType: _, ...TEL } = devices['iPhone 13'];
const onglet = (page: Page, t: string) => page.locator(`#ptabs [data-ptab=${t}]`).tap();
const titre = (page: Page) => page.locator('#sheet h2').first();
const fleche = (page: Page) => page.locator('#homeb');
const PHOTO = { name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') };

async function maison(base: any, browser: Browser, compte: Compte) {
  const page: Page = await (await base.contexte(browser, compte, TEL)).newPage(), errs = erreurs(page);
  await page.goto(base.url);
  await expect(titre(page)).toHaveText("Sur le chantier aujourd'hui");
  return { page, errs };
}

test('NT1 : la version complète propose de revenir au mode téléphone, dans la même maison', async ({ base, browser }) => {
  const { page, errs } = await maison(base, browser, 'proprietaire');
  await onglet(page, 'plus');
  await page.locator('.pli[data-pfull]').tap();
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
  await expect(titre(page)).toHaveText("Sur le chantier aujourd'hui");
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

test('NT2 : la flèche d\'une fiche revient à l\'écran d\'où l\'on vient, sans sortir de la maison', async ({ base, browser }) => {
  const { page, errs } = await maison(base, browser, 'proprietaire');
  const adresse = page.url().split('#')[0];
  await expect(fleche(page)).toHaveAccessibleName('Mes maisons');
  // depuis le chantier
  await page.locator('[data-pgo=ptask][data-id=t-elec]').tap();
  await expect(titre(page)).toHaveText('Électricité du séjour');
  await expect(fleche(page)).toHaveAccessibleName('Retour');
  await expect(page.locator('.crumb button')).toHaveText('Chantier');
  // un double appui ne sort pas de la maison
  await fleche(page).dblclick();
  await expect(titre(page)).toHaveText("Sur le chantier aujourd'hui");
  await expect(fleche(page)).toHaveAccessibleName('Mes maisons');
  await page.waitForTimeout(700);
  expect(page.url().split('#')[0]).toBe(adresse);
  // depuis les tâches, puis une dépense notée depuis la fiche : un pas à la fois
  await onglet(page, 'taches');
  await page.locator('[data-pgo=ptask][data-id=t-elec]').tap();
  await expect(page.locator('.crumb button')).toHaveText('Tâches');
  await page.locator('#sheet [data-pgo=pexp]').tap();
  await expect(page.locator('.crumb button')).toHaveText('Électricité du séjour');
  await fleche(page).tap();
  await expect(page.locator('.pseg')).toBeVisible();
  await page.locator('.crumb button').tap();
  await expect(titre(page)).toHaveText('Tâches');
  // pièce du plan
  await page.waitForTimeout(600);
  await onglet(page, 'plan');
  await page.locator('#plan [data-room=r-sejour]').first().tap();
  await expect(titre(page)).toHaveText('Séjour');
  await fleche(page).tap();
  await expect(page.locator('.pro')).toBeVisible();
  await expect(fleche(page)).toHaveAccessibleName('Mes maisons');
  // budget, dossier : la flèche ramène à « Plus »
  for (const v of ['[data-pgo=pbud]', '[data-go=dossier]', '[data-go=gloss]']) {
    await onglet(page, 'plus');
    await page.locator('.pli' + v).tap();
    await expect(fleche(page)).toHaveAccessibleName('Retour');
    await fleche(page).tap();
    await expect(titre(page)).toHaveText('Plus');
  }
  // sur un onglet, l'icône de maison mène bien à « Mes maisons »
  await page.waitForTimeout(700);
  await fleche(page).tap();
  await expect(page.locator('.hcard').first()).toBeVisible();
  expect(errs).toEqual([]);
});

test('NT2 : page ouverte directement sur la 3D, la flèche mène à « Plus »', async ({ base, browser }) => {
  const page: Page = await (await base.contexte(browser, 'proprietaire', TEL)).newPage();
  await page.goto(base.url + '#maison');
  await expect(page.locator('#three canvas')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#busy')).toBeHidden({ timeout: 30_000 });
  await expect(fleche(page)).toHaveAccessibleName('Retour');
  await fleche(page).tap();
  await expect(titre(page)).toHaveText('Plus');
});

for (const compte of ['proprietaire', 'maitre_oeuvre'] as const) {
  test(`NT3 : la 3D du téléphone ne propose pas de créer une tâche (${compte})`, async ({ base, browser }) => {
    const { page, errs } = await maison(base, browser, compte);
    await onglet(page, 'plus');
    await page.locator('.pli[data-go=maison]').tap();
    await expect(page.locator('#three canvas')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('#sheet [data-room=r-sejour]')).toBeVisible();
    await expect(page.locator('#sheet [data-new]')).toHaveCount(0);
    await expect(page.locator('#busy')).toBeHidden({ timeout: 30_000 });
    await page.locator('#sheet [data-room=r-sejour]').tap();
    await expect(titre(page)).toHaveText('Séjour');
    await expect(page.locator('#sheet [data-new]')).toHaveCount(0);
    // une tâche ouverte depuis la pièce y ramène
    await page.locator('#sheet [data-task=t-elec]').first().tap();
    await expect(page.locator('.crumb button')).toHaveText('Séjour');
    await page.locator('.crumb button').tap();
    await expect(titre(page)).toHaveText('Séjour');
    await expect(page.locator('#three')).toBeVisible();
    await page.waitForTimeout(600);
    await fleche(page).tap();
    await expect(page.locator('#sheet [data-room=r-sejour]')).toBeVisible();
    expect(errs).toEqual([]);
  });
}

for (const [compte, noms] of [['proprietaire', ['Photo', 'Dépense', 'Mesure']], ['maitre_oeuvre', ['Photo']], ['artisan', ['Dépense']], ['lecteur', []]] as [Compte, string[]][]) {
  test(`NT5 : premier écran, seulement les gestes permis (${compte})`, async ({ base, browser }) => {
    const { page } = await maison(base, browser, compte);
    expect(await page.locator('.pgest button').evaluateAll((B) => B.map((b) => b.lastChild!.textContent!.trim()))).toEqual(noms);
    await expect(page.locator('.pgest button:disabled')).toHaveCount(0);
    await expect(page.locator('.prepb')).toHaveCount(['proprietaire', 'maitre_oeuvre'].includes(compte) ? 1 : 0);
    if (compte === 'maitre_oeuvre') await expect(page.locator('.banner')).toContainText('Les dates se changent sur tablette ou ordinateur.');
  });
}

test('NT5 : le maître d\'œuvre choisit la tâche, puis la photo y est en base', async ({ base, browser }) => {
  const { page, errs } = await maison(base, browser, 'maitre_oeuvre');
  await page.locator('.pgest [data-pgo=pphoto]').tap();
  await expect(titre(page)).toHaveText('Photo de quelle tâche ?');
  const choix = page.waitForEvent('filechooser');
  await page.locator('[data-pphoto=t-peint]').tap();
  await (await choix).setFiles(PHOTO);
  await expect(titre(page)).toHaveText('Peinture');
  await expect(page.locator('.ppics .ppic')).toHaveCount(1);
  await expect.poll(async () => (await base.doc('tasks', 't-peint'))?.pics?.length).toBe(1);
  expect((await base.doc('tasks', 't-peint'))!.b).toBe(1200);
  expect((await base.doc('meta', 'house'))!.ranger).toBeUndefined();
  // le retour ne repasse pas par la question
  await page.waitForTimeout(300);
  await fleche(page).tap();
  await expect(titre(page)).toHaveText("Sur le chantier aujourd'hui");
  expect(errs).toEqual([]);
});

for (const [compte, nom] of [['proprietaire', 'Partager et compte'], ['artisan', 'Membres et compte'], ['lecteur', 'Membres et compte'], ['maitre_oeuvre', 'Membres et compte']] as [Compte, string][]) {
  test(`NT12 : « Plus » nomme les membres et déconnecte (${compte})`, async ({ base, browser }) => {
    const { page } = await maison(base, browser, compte);
    await onglet(page, 'plus');
    await expect(page.locator('.pli[data-pacc] b')).toHaveText(nom);
    await page.getByRole('button', { name: /^Se déconnecter/ }).tap();
    await expect(page.locator('.gate form, .gate .welgo').first()).toBeVisible();
    await expect(page.locator('.hcard')).toHaveCount(0);
  });
}

test('NT12 : le thème se choisit dans « Plus » et reste au rechargement', async ({ base, browser }) => {
  const { page } = await maison(base, browser, 'artisan');
  await onglet(page, 'plus');
  const T = page.getByRole('group', { name: 'Thème' });
  await T.getByRole('button', { name: 'Sombre' }).tap();
  await expect(T.getByRole('button', { name: 'Sombre' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await onglet(page, 'plus');
  await T.getByRole('button', { name: 'Auto' }).tap();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /./);
});

test('NT15 : sans pièce, ni bouton « Mesure » ni invitation à toucher une pièce', async ({ base, browser }) => {
  for (const id of ['r-sejour', 'r-cuisine', 'r-chambre']) await base.ecrire('proprietaire', 'rooms', id, null);
  const { page } = await maison(base, browser, 'proprietaire');
  await expect(page.locator('.pgest button')).toHaveCount(2);
  await expect(page.locator('[data-pact=mesure]')).toHaveCount(0);
  await onglet(page, 'plan');
  await expect(page.locator('.pro')).toContainText('Les pièces se dessinent sur tablette ou ordinateur');
  await expect(page.locator('.pro')).not.toContainText('Touchez une pièce');
});
