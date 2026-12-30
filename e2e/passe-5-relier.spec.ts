import type { Browser, Page } from '@playwright/test';
import { test, expect, type Compte } from './base-simulee';
import { allume, contraste, erreurs, menu, partie, piece, toutDeplier, vers } from './outils';

// Audit de la navigation (passe 5), étape 3 sur ordinateur, NO7 : le plan et les travaux se répondent.

const onglet = vers;
const adresse = (page: Page) => expect.poll(() => decodeURIComponent(new URL(page.url()).hash));
const travaux = (page: Page) => page.locator('#sc .ptrav');
/** Rubrique « Pièces » de la fiche d'une tâche. */
const pieces = (page: Page) => page.locator('.t4f [data-rub=tp]');
const surPlan = (page: Page) => pieces(page).locator('[data-surplan]');

/** Maison de l'appareil, remplie avec l'exemple, rouverte à cette adresse. */
async function maison(page: Page, hash = '#plan') {
  await page.goto('/?m=local&debug'); await page.locator('.how').waitFor();
  await page.evaluate(() => (window as any).__app.nav.loadSample());
  await page.waitForTimeout(1500);
  await expect(page.locator('#svst')).toHaveAttribute('data-st', 'ok', { timeout: 20_000 });
  await page.waitForTimeout(800);
  await page.goto('/?m=local' + hash); await page.locator('#sc :is(h2, .tt):visible, .app.colonne [data-lvlmenu]:visible').first().waitFor();
}
async function enLigne(base: any, browser: Browser, compte: Compte, hash: string) {
  const page: Page = await (await base.contexte(browser, compte, { viewport: { width: 1440, height: 900 } })).newPage(), errs = erreurs(page);
  await page.goto(base.url + hash); return { page, errs };
}

test('NO7 : la fiche d\'une pièce du plan montre ses travaux, et une tâche y ramène', async ({ page }) => {
  const errs = erreurs(page); await maison(page);
  await piece(page, 'r-bureau'); await partie(page, 'travaux');
  await expect(page.locator('#fmenu [data-partie=travaux]')).toHaveText('Travaux (6)'); await expect(travaux(page).locator('summary')).toHaveText(/Voir les 3 autres, dont 2\sterminées/);
  // ce qui reste à faire d'abord, le reste replié
  await expect(travaux(page).locator('.tkb:visible')).toHaveCount(3);
  await expect(travaux(page).locator('.tkb').first()).toContainText('Électricité RDC');
  await travaux(page).locator('summary').click(); await expect(travaux(page).locator('.tkb:visible')).toHaveCount(6);
  await travaux(page).locator('[data-task=t-ex6]').click();
  await expect(page.locator('#e-t')).toHaveValue('Isolation des murs RDC'); await expect(page.locator('.t4f [data-back]')).toHaveText('Revenir à : Bureau');
  await page.click('.t4f [data-back]');
  await expect(page.locator('#r-n')).toHaveValue('Bureau'); await adresse(page).toBe('#plan/l1/r-bureau');
  expect(errs).toEqual([]);
});

test('NO7 : une tâche ajoutée depuis le plan garde sa pièce ; une pièce sans tâche le dit', async ({ page }) => {
  await maison(page); await piece(page, 'r-terr'); await partie(page, 'travaux');
  await expect(travaux(page)).toContainText('Aucune tâche pour cette pièce.');
  await travaux(page).locator('[data-new]').click();
  await expect(page.locator('#t4-t')).toBeFocused(); await page.keyboard.type('Poser les dalles'); await page.keyboard.press('Enter');
  await page.locator('.t4 [data-task]', { hasText: 'Poser les dalles' }).click(); await toutDeplier(page);
  await expect(surPlan(page)).toHaveText(['Voir Terrasse sur le plan']);
  await surPlan(page).click(); await expect(travaux(page).locator('.tkb')).toHaveCount(1); await expect(travaux(page)).toContainText('Poser les dalles');
});

test('NO7 : d\'une tâche à sa pièce sur le plan en un clic, et retour à la même hauteur', async ({ page }) => {
  const errs = erreurs(page); await maison(page, '#planning');
  await page.locator('.gtr[data-task=t-ex9]').locator('.gtl').click(); // Salle de bain complète
  await expect(pieces(page).locator('summary small')).toHaveText('Salle de bain'); await toutDeplier(page);
  await expect(surPlan(page)).toHaveText(['Voir Salle de bain sur le plan']); await expect(pieces(page).locator('.t4lv')).toContainText(['Étage']);
  await page.locator('#sheet').evaluate((e) => { e.scrollTop = 60; });
  await surPlan(page).click();
  await expect(page.locator('#r-n')).toHaveValue('Salle de bain'); await expect(allume(page)).toHaveText('Plan'); await adresse(page).toBe('#plan/l2/r-sdb');
  await expect(page.locator('#plan')).toContainText('Salle de bain');
  await expect(page.locator('#sc>.back')).toHaveText('Salle de bain complète');
  await page.click('#sc>.back');
  await expect(page.locator('#e-t')).toHaveValue('Salle de bain complète'); await expect(allume(page)).toHaveText('Calendrier'); await adresse(page).toBe('#planning/tache/t-ex9');
  await expect.poll(() => page.locator('#sheet').evaluate((e) => e.scrollTop)).toBe(60);
  // au clavier, puis « Précédent » : une seule entrée par écran
  await toutDeplier(page); await surPlan(page).focus(); await page.keyboard.press('Enter'); await expect(page.locator('#r-n')).toHaveValue('Salle de bain');
  await page.waitForTimeout(300); await page.reload(); await expect(page.locator('#sc>.back')).toHaveText('Salle de bain complète');
  await page.keyboard.press('Escape'); await expect(page.locator('#e-t')).toHaveValue('Salle de bain complète');
  await page.waitForTimeout(300); await page.goBack(); await expect(page.locator('.gtr').first()).toBeVisible(); await adresse(page).toBe('#planning');
  expect(errs).toEqual([]);
});

test('NO7 : la pièce s\'ouvre même avec un calque ou la toiture ouverts, et dans l\'état où elle existe', async ({ page }) => {
  await maison(page);
  for (const reste of ['[data-layer=elec]', '[data-roofed]']) {
    await onglet(page, 'plan'); await menu(page, `#tools ${reste}`); await onglet(page, 'planning');
    await page.locator('.gtr[data-task=t-ex9]').locator('.gtl').click(); await toutDeplier(page); await surPlan(page).click();
    await expect(page.locator('#r-n')).toHaveValue('Salle de bain');
  }
});

test('NO7 : les cases des pièces sont repliées, et le bouton touché ne bouge pas', async ({ page }) => {
  await maison(page, '#planning/tache/t-ex9');
  const bouton = page.locator('[data-rt=r-cuisine]'); await expect(bouton).toBeHidden();
  await pieces(page).locator('summary').click(); await bouton.scrollIntoViewIfNeeded();
  const y = (await bouton.boundingBox())!.y; await bouton.click();
  await expect(surPlan(page)).toHaveCount(2); await expect(bouton).toBeVisible();
  expect(Math.abs((await bouton.boundingBox())!.y - y)).toBeLessThan(2);
});

test('NO7 : sous « Commence après », le nom ouvre la tâche et la croix retire le lien', async ({ page }) => {
  await maison(page, '#planning/tache/t-ex9');
  await toutDeplier(page); const L = page.locator('#sc .lienn').first(), nom = await L.innerText(); await L.click();
  await expect(page.locator('#e-t')).toHaveValue(nom); await page.waitForTimeout(300);
  await page.goBack(); await expect(page.locator('#e-t')).toHaveValue('Salle de bain complète');
  await toutDeplier(page); await expect(page.locator('#sc [data-liendel]').first()).toBeVisible();
});

test('NO7 : artisan et lecteur suivent les liens, sans rien pouvoir modifier', async ({ base, browser }) => {
  for (const compte of ['artisan', 'lecteur', 'maitre_oeuvre'] as Compte[]) {
    const { page, errs } = await enLigne(base, browser, compte, '#planning/tache/t-elec');
    await expect(page.locator('#e-t')).toHaveValue('Électricité du séjour');
    await toutDeplier(page); expect(await page.locator('[data-rt]').count() > 0).toBe(compte === 'maitre_oeuvre');
    await surPlan(page).first().click(); await expect(page.locator('#r-n')).toBeDisabled();
    await expect(travaux(page)).toContainText('Électricité du séjour');
    await expect(travaux(page).locator('[data-new]')).toHaveCount(compte === 'maitre_oeuvre' ? 1 : 0);
    await page.click('#sc>.back'); await expect(page.locator('#e-t')).toHaveValue('Électricité du séjour');
    expect(errs).toEqual([]); await page.context().close();
  }
});

test('NO7 : contraste, et rien ne déborde à 200 et 400 %', async ({ page }) => {
  await maison(page);
  for (const [w, h] of [[1440, 900], [720, 450], [360, 225]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const hash of ['#plan/l1/r-bureau', '#planning/tache/t-ex15']) {
      await page.goto('about:blank'); await page.goto('/?m=local' + hash);
      if (hash.startsWith('#plan/')) await partie(page, 'travaux');
      const bloc = hash.startsWith('#plan/') ? travaux(page) : pieces(page); await bloc.scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
      const b = (await bloc.boundingBox())!; expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(w + 1);
      expect(await bloc.evaluate((e) => [e, ...e.querySelectorAll('*')].filter((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline' && !x.closest('svg')).length)).toBe(0);
      expect(await page.evaluate(contraste)).toEqual([]);
    }
  }
});
