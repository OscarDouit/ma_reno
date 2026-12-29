// Refonte, étape 4 : tâches, artisans, calendrier, budget et autorisations sur ordinateur, avec leur fiche à droite.
import { expect, test, type Page } from '@playwright/test';
import { contraste, erreurs, exemple, vers } from './outils';

const fiche = (p: Page) => p.locator('.t4f');
const ligne = (p: Page, nom: string) => p.locator('.t4 .t4o', { hasText: nom });

test('tâches : la fiche s\'ouvre à droite, la liste ne bouge pas, Échap la ferme et rend la ligne', async ({ page }) => {
  const err = erreurs(page); await exemple(page); await vers(page, 'chantier');
  await expect(page.locator('.t4h h2')).toHaveText('3 tâches en cours');
  await expect(page.locator('.t4g h3')).toHaveText(['En retard', 'En cours', 'Ensuite']);
  await ligne(page, 'Isolation des murs RDC').click();
  await expect(fiche(page).locator('#e-t')).toHaveValue('Isolation des murs RDC');
  const [liste, carte] = await Promise.all([page.locator('.t4').boundingBox(), fiche(page).boundingBox()]);
  expect(liste!.x + liste!.width).toBeLessThanOrEqual(carte!.x); // rien n'est caché
  await expect(ligne(page, 'Isolation des murs RDC')).toHaveAttribute('aria-current', 'true');
  await page.keyboard.press('Escape');
  await expect(fiche(page)).toHaveCount(0); await expect(ligne(page, 'Isolation des murs RDC')).toBeFocused();
  expect(err).toEqual([]);
});

test('une tâche terminée reste à sa place jusqu\'au changement d\'écran', async ({ page }) => {
  await exemple(page); await vers(page, 'chantier');
  const cours = page.locator('.t4g', { has: page.getByRole('heading', { name: 'En cours', exact: true }) });
  await cours.locator('button.t4e').click(); await page.locator('.pmenu').getByRole('option', { name: 'Terminée' }).click();
  await expect(cours.locator('button.t4e')).toHaveText('Terminée'); await expect(cours).toContainText('Isolation des murs RDC');
  await page.locator('[data-t4finies]').click(); await expect(page.locator('.t4g h3').last()).toHaveText('Terminées');
  await page.locator('.sous [data-go=artisans]').click(); await page.locator('.sous [data-go=chantier]').click();
  await expect(page.locator('.t4g h3')).toHaveText(['En retard', 'Ensuite']);
});

test('nouvelle tâche : rien n\'est enregistré avant le bouton', async ({ page }) => {
  await exemple(page); await vers(page, 'chantier');
  await page.locator('.t4b [data-new]').click(); await expect(page.locator('#t4-t')).toBeFocused();
  await page.locator('.t4ok').click(); await expect(page.locator('#t4-err')).toHaveText('Écrivez d\'abord ce qu\'il faut faire.'); await expect(page.locator('#t4-t')).toBeFocused();
  await page.fill('#t4-t', 'Peinture du couloir'); await page.locator('.t4x').click();
  await expect(ligne(page, 'Peinture du couloir')).toHaveCount(0);
  await page.locator('.t4b [data-new]').click(); await expect(page.locator('#t4-t')).toHaveValue('');
  await page.fill('#t4-t', 'Peinture du couloir'); await expect(fiche(page).locator('[data-rub=blot] summary small')).toHaveText('Peinture');
  await page.fill('#t4-b', '1 250,50'); await page.keyboard.press('Enter');
  await expect(fiche(page)).toHaveCount(0); await ligne(page, 'Peinture du couloir').click();
  await expect(fiche(page).locator('[data-f=b]')).toHaveValue('1250.5');
});

test('un devis compte chez l\'artisan qui l\'a fait, et l\'accepter crée ses paiements', async ({ page }) => {
  const err = erreurs(page); await exemple(page); await vers(page, 'artisans');
  await page.locator('[data-t4new=devis]').click(); await page.locator('.t4ok').click();
  await expect(page.locator('#t4-err')).toHaveText('Écrivez d\'abord le nom de l\'artisan.');
  await page.fill('#t4-a', 'Peintures Lenoir'); await page.locator('.t4ok').click(); await expect(page.locator('#t4-err')).toHaveText('Écrivez d\'abord le montant.');
  await page.fill('#t4-m', '3 000'); await page.locator('.t4ok').click(); await expect(page.locator('#t4-err')).toHaveText('Choisissez la tâche de ce devis.');
  const tache = fiche(page).locator('[data-t4tid]').last(), nom = await tache.innerText(); await tache.click();
  await expect(fiche(page).locator('[data-rub=dvt] summary small')).toHaveText(nom);
  await page.locator('.t4ok').click(); await expect(fiche(page).locator('#e-t')).toHaveValue(nom);
  const accord = fiche(page).getByRole('button', { name: /Accepter le devis de Peintures Lenoir/ }); await expect(accord).toBeFocused();
  // l'artisan qui n'a qu'un devis est déjà dans la liste
  await page.locator('.t4x').click(); await expect(ligne(page, 'Peintures Lenoir')).toContainText('1 à accepter');
  await ligne(page, 'Peintures Lenoir').click(); await expect(fiche(page)).toContainText('Devis à accepter : 3 000 €');
  await fiche(page).locator('[data-task]', { hasText: nom }).click(); await accord.click();
  await expect(fiche(page).locator('.pays .t4k')).toHaveCount(3); await expect(fiche(page).locator('[data-f=a]')).toHaveValue('Peintures Lenoir'); await expect(fiche(page).locator('[data-f=b]')).toHaveValue('3000');
  expect(err).toEqual([]);
});

test('nouvel artisan, son téléphone, puis une tâche à lui confier', async ({ page }) => {
  await exemple(page); await vers(page, 'artisans');
  await page.locator('[data-t4new=artisan]').click(); await page.locator('.t4ok').click(); await expect(page.locator('#t4-err')).toHaveText('Écrivez d\'abord son nom.');
  await page.fill('#t4-n', 'Serrurerie Petit'); await page.fill('#t4-tel', '06 12 34 56 78'); await page.locator('.t4ok').click();
  await expect(fiche(page).locator('h2')).toHaveText('Serrurerie Petit'); await expect(fiche(page)).toContainText('Aucune tâche pour l\'instant');
  await fiche(page).locator('[data-rub=tel] summary').click(); await expect(fiche(page).getByRole('link', { name: 'Appeler' })).toHaveAttribute('href', 'tel:0612345678');
  await fiche(page).locator('[data-t4new=tache]').click(); await expect(page.locator('#t4-a')).toHaveValue('Serrurerie Petit');
  await page.fill('#t4-t', 'Changer la serrure'); await page.locator('.t4ok').click();
  await expect(fiche(page).locator('h2')).toHaveText('Serrurerie Petit'); await expect(fiche(page)).toContainText('Changer la serrure');
});

test('calendrier : une ligne ouvre sa tâche, la frise reste', async ({ page }) => {
  await exemple(page); await vers(page, 'planning');
  await expect(page.locator('.t4auj')).toHaveText('Aujourd\'hui'); await expect(page.locator('.t4j.tard').first()).toHaveText(/^\+ \d+ j$/);
  await page.locator('.gtr', { hasText: 'Placo et bandes' }).click();
  await expect(fiche(page).locator('#e-t')).toHaveValue('Placo et bandes'); await expect(page.locator('.gantt')).toBeVisible();
  await expect(page.locator('.sous [data-go=planning]')).toHaveAttribute('aria-pressed', 'true');
});

test('budget : payer, dépasser, mettre de côté', async ({ page }) => {
  const err = erreurs(page); await exemple(page); await vers(page, 'budget');
  await expect(page.locator('.t4h h2')).toHaveText(/encore libres$/);
  const p1 = page.locator('.t4y').first(), nom = await p1.locator('b').innerText();
  await p1.locator('.t4k').click(); await expect(p1.locator('.t4k')).toHaveAttribute('aria-pressed', 'true'); await expect(p1).toContainText(nom); await expect(p1).toContainText('Payé');
  await page.fill('#t4-env', '50 000 €'); await page.keyboard.press('Enter');
  await expect(page.locator('.t4h h2')).toHaveText(/de trop$/); await expect(page.locator('#t4-env')).toHaveValue(/^50.000$/);
  await page.locator('[data-t4menu]').click(); await expect(page.getByRole('menuitem').first()).toBeFocused(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
  await page.fill('#t4-marge', '0'); await page.keyboard.press('Enter'); await expect(page.locator('.t4bv').last()).toHaveText(/^Gardé pour les imprévus\s*0\s€$/);
  await page.locator('.t4x').click(); await page.locator('[data-t4menu]').click(); await page.getByRole('menuitem', { name: 'Aides et subventions' }).click();
  await page.fill('#ai-n', 'MaPrimeRénov\''); await page.fill('#ai-m', '2000'); await page.locator('[data-aiadd]').click();
  await expect(fiche(page)).toContainText('13 500 € attendus'); await expect(page.locator('#ai-n')).toHaveValue('');
  expect(err).toEqual([]);
});

test('budget vide : une phrase, un champ, rien de plus', async ({ page }) => {
  await exemple(page);
  await vers(page, 'budget'); await page.fill('#t4-env', ''); await page.keyboard.press('Enter');
  await expect(page.locator('.t4h h2')).toHaveText('Votre budget'); await expect(page.locator('.t4s')).toContainText('Écrivez la somme');
});

test('autorisations : la réponse, puis une étape à la fois', async ({ page }) => {
  const err = erreurs(page); await exemple(page); await vers(page, 'dossier');
  await expect(page.locator('.dpv > b')).toHaveText('Déclaration préalable de travaux'); await expect(page.locator('.dsec')).toHaveCount(5); await expect(page.locator('.dsec.ouv')).toHaveCount(1);
  await page.locator('[data-dpq="prot:mh"]').first().click(); await expect(page.locator('#dp-ph')).toContainText('en 2 mois');
  await page.locator('[data-dpq="prot:non"]').first().click(); await expect(page.locator('#dp-ph')).toContainText('en 1 mois');
  await page.locator('[data-dpnext]').click(); await expect(page.locator('[data-dpet="2"]')).toHaveAttribute('aria-expanded', 'true'); await expect(page.locator('#dsec0')).toHaveClass(/ok/);
  expect(new URL(page.url()).hash).toBe('#dossier/2');
  // « Plus tard » laisse l'étape à compléter
  await page.locator('[data-dptard]').click(); await expect(page.locator('#dsec1')).toContainText('À compléter'); await expect(page.locator('#dsec1')).not.toHaveClass(/ok/);
  await page.locator('[data-dpet="4"]').click(); await page.locator('[data-dpvoir]').click(); await expect(page.locator('.dpth button').first()).toBeVisible(); await expect(page.locator('[data-dpdf]')).toBeVisible();
  await page.reload(); await expect(page.locator('[data-dpet="4"]')).toHaveAttribute('aria-expanded', 'true', { timeout: 15_000 });
  expect(err).toEqual([]);
});

const ECRANS: [string, (p: Page) => Promise<void>][] = [
  ['tâches', async (p) => { await vers(p, 'chantier'); await ligne(p, 'Isolation des murs RDC').click(); await fiche(p).locator('[data-t4plus]').click(); }],
  ['artisans', async (p) => { await vers(p, 'artisans'); await ligne(p, 'Isol\'Habitat').click(); }],
  ['devis', async (p) => { await vers(p, 'artisans'); await p.locator('[data-t4new=devis]').click(); }],
  ['calendrier', async (p) => { await vers(p, 'planning'); }],
  ['budget', async (p) => { await vers(p, 'budget'); await p.locator('[data-t4menu]').click(); }],
  ['autorisations', async (p) => { await vers(p, 'dossier'); await p.locator('.dsec').first().waitFor(); }],
];
for (const theme of ['light', 'dark'] as const) test(`textes lisibles (${theme})`, async ({ page }) => {
  await page.emulateMedia({ colorScheme: theme }); await exemple(page);
  for (const [nom, aller] of ECRANS) { await aller(page); await page.waitForTimeout(250); expect(await page.evaluate(contraste), nom).toEqual([]); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); }
});
for (const largeur of [1440, 1180, 1024, 768, 600]) test(`rien ne déborde à ${largeur} px, et la fiche se ferme`, async ({ page }) => {
  await page.setViewportSize({ width: largeur, height: 800 }); await exemple(page);
  for (const [nom, aller] of ECRANS) {
    await aller(page); await page.waitForTimeout(150);
    const trop = await page.evaluate(() => [...document.querySelectorAll('#sheet, .t4f, #sc')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => `${e.id || e.className} ${e.scrollWidth} > ${e.clientWidth}`));
    expect(trop, nom).toEqual([]);
    const x = page.locator('.t4x[data-t4x]'); if (await x.count()) { await x.click(); await expect(fiche(page)).toHaveCount(0); } else await page.keyboard.press('Escape');
  }
});
