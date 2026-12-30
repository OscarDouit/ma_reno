import { test, expect, type Page } from '@playwright/test';
import { erreurs, etapeDossier, exemple, vers } from './outils';

// Lot 1E (audit passe 4) : dossier de mairie juste.

async function dossier(page: Page, etape = 'form') {
  await exemple(page);
  await vers(page, 'dossier');
  await etapeDossier(page, etape);
}
const etatDpc4 = (page: Page) => page.locator('.dpp', { hasText: 'Façades et toitures' }).locator('.dps');
async function choisir(page: Page, cle: string, texte: string) {
  const b = page.locator(`[data-mzc="${cle}"]`);
  const choix = b.locator('xpath=..').locator('.pmo', { hasText: texte }).first();
  // un défilement referme les listes : amener la case à l'écran d'abord, comme une personne
  await expect(async () => { await b.scrollIntoViewIfNeeded(); await b.click(); await expect(choix).toBeVisible({ timeout: 500 }); }).toPass({ timeout: 10_000 });
  await choix.click();
}

test('Q33 : façades avant et après repérées, « Prête » seulement une fois matériaux et couleurs donnés', async ({ page }) => {
  const errs = erreurs(page);
  await dossier(page, 'plan');
  await page.locator('[data-dpo=pieces] summary').click();
  await expect(etatDpc4(page)).toHaveText('À compléter');
  const planches = page.locator('.dpm svg');
  await expect(planches).toHaveCount(2);
  for (const [i, n] of [[0, 7], [1, 9]]) await expect(planches.nth(i).locator('[data-rep]')).toHaveCount(n); // après : une porte et une fenêtre créées
  // façades seules, sans le titre ni le tableau : les dessins eux-mêmes diffèrent
  const dessin = (i: number) => planches.nth(i).evaluate((s) => [...s.querySelectorAll('g[transform*=scale]')].map((g) => g.innerHTML).join(''));
  expect(await dessin(0)).not.toBe(await dessin(1));
  await expect(planches.first()).toContainText('À préciser');
  await etapeDossier(page, 'fen'); await expect(page.locator('[data-dptard]')).toBeVisible();
  for (const [k, t] of [['*|mat0', 'Bois'], ['*|col0', 'Blanc cassé'], ['*|mat', 'Aluminium'], ['*|col', 'Gris anthracite']]) await choisir(page, k, t);
  await expect(page.locator('.dsec[data-k=fen]')).toHaveClass(/ok/); await expect(page.locator('.dpfd')).toHaveText('Matière et couleur choisies');
  await etapeDossier(page, 'plan');
  await expect(etatDpc4(page)).toHaveText('Prête');
  await expect(planches.nth(1)).not.toContainText('À préciser');
  // une seule diffère, avec une teinte hors liste, tapée au clavier
  await etapeDossier(page, 'fen');
  await choisir(page, 'o-ex6|col', 'Autre teinte');
  await expect(page.locator('[data-mzt="o-ex6|col"]')).toBeFocused();
  await page.keyboard.type('RAL 7039');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-mzc="o-ex6|col"]')).toHaveText('RAL 7039');
  await page.waitForTimeout(300);
  await expect(page.locator('[data-mzc="o-ex6|col"]')).toBeFocused();
  await expect(page.locator('[data-mzc="*|col"]')).toHaveText('Différents');
  await etapeDossier(page, 'plan');
  await expect(planches.nth(1)).toContainText('RAL 7039');
  expect(errs).toEqual([]);
});

test('Q34 : la situation du terrain reste ouverte et n\'est complète qu\'à la cinquième réponse', async ({ page }) => {
  const errs = erreurs(page);
  await dossier(page);
  const sec = page.locator('details[data-cfo=sit]'), titre = sec.locator('summary');
  const rep = (k: string, v: string) => sec.locator(`[data-dpd=${k}][value=${v}]`);
  // au clavier : Espace répond, Tab passe à la question suivante sans que la page se redessine
  await rep('lot', 'oui').focus();
  for (const [i, k] of ['lot', 'cu', 'zac', 'afu'].entries()) {
    await expect(rep(k, 'oui')).toBeFocused();
    await page.keyboard.press('Space');
    await expect(titre).toContainText(`${i + 1} réponse`);
    await expect(sec).toHaveAttribute('open', '');
    await page.keyboard.press('Tab');
    if (k === 'cu') { await expect(sec.locator('[data-dpd=cuDate]')).toBeVisible(); await rep('zac', 'oui').focus(); }
  }
  await expect(titre).not.toContainText('complet');
  await rep('pup', 'non').check({ force: true });
  await expect(titre).toContainText('complet');
  await expect(sec).toHaveAttribute('open', '');
  expect(errs).toEqual([]);
});

test('Q34 : « Non pour le reste » garde les réponses déjà données, section toujours ouverte', async ({ page }) => {
  await dossier(page);
  const sec = page.locator('details[data-cfo=sit]');
  await expect(sec.locator('[data-cfnon]')).toHaveText('Non à tout');
  await sec.locator('[data-dpd=cu][value=nsp]').check({ force: true });
  await sec.locator('[data-cfnon]').click();
  await expect(sec.locator('[data-dpd=cu][value=nsp]')).toBeChecked();
  for (const k of ['lot', 'zac', 'afu', 'pup']) await expect(sec.locator(`[data-dpd=${k}][value=non]`)).toBeChecked();
  await expect(sec.locator('summary')).toContainText('complet');
  await expect(sec).toHaveAttribute('open', '');
  await expect(sec.locator('[data-cfnon]')).toBeHidden();
});

test('Q35 : le cerfa se crée sans réseau après une première ouverture du Dossier', async ({ page, context }) => {
  await dossier(page);
  await expect(page.locator('#cfoff')).toContainText('sans connexion');
  // hors ligne pour de bon : application rouverte depuis le cache
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(async () => { for (const k of await caches.keys()) if (k.includes('precache') && (await (await caches.open(k)).keys()).length > 10) return true; return false; }), { timeout: 30_000 }).toBe(true);
  await context.setOffline(true);
  await dossier(page);
  const [pdf] = await Promise.all([page.waitForEvent('download'), page.click('[data-dpcerfa]')]);
  const { statSync } = await import('node:fs');
  expect(statSync(await pdf.path()).size).toBeGreaterThan(1_000_000);
});

test('Q35 : sans réseau ni formulaire gardé, le message dit quoi faire', async ({ page }) => {
  await page.route('**/cerfa/*.pdf', (r) => r.abort());
  await dossier(page);
  await expect(page.locator('#cfoff')).toContainText('demande une connexion la première fois');
});

test('Q66 : planches agrandies au clavier, étapes nommées, remplissage automatique', async ({ page }) => {
  await dossier(page, 'plan');
  const p1 = page.getByRole('button', { name: 'Agrandir la planche 1 : DPC4, Façades, État existant' });
  await p1.focus();
  await page.keyboard.press('Enter');
  await expect(p1).toHaveAttribute('aria-expanded', 'true');
  await expect(p1).toHaveClass(/big/);
  await page.keyboard.press('Enter');
  await expect(p1).toHaveAttribute('aria-expanded', 'false');
  await etapeDossier(page, 'form');
  for (const [k, v] of [['nom', 'family-name'], ['prenom', 'given-name'], ['naiss', 'bday'], ['tel', 'tel'], ['email', 'email']])
    await expect(page.locator(`[data-dpd=${k}]`)).toHaveAttribute('autocomplete', v);
  // une étape à la fois : son nom et son état restent annoncés
  const noms = await page.locator('.dsec h3 button').allInnerTexts();
  expect(noms).toHaveLength(5);
  await expect(page.getByRole('button', { name: /^Étape 5 : Formulaire/ })).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.dsec h3 button[aria-expanded=true]')).toHaveCount(1);
});
