import type { Page } from '@playwright/test';
import { test, expect, MAISON } from './base-simulee';
import { allume, contraste, erreurs, exemple } from './outils';

// Refonte de l'interface, étape 1 : trois onglets, page « Comment ça marche », « Partager ou imprimer », nom de la maison.
const page1 = (page: Page) => page.getByRole('dialog', { name: 'Votre rénovation, du plan au dernier paiement' });
const neuf = { cookies: [], origins: [] };

test.describe('Première arrivée', () => {
  test.use({ storageState: neuf });
  test('la page s\'ouvre, revient après un simple OK, et plus jamais après « Ne plus afficher »', async ({ page, context }) => {
    const errs = erreurs(page); await page.goto('/?m=exemple'); await expect(page1(page)).toBeVisible();
    await expect(page1(page).locator('ol h3')).toHaveCount(4); expect(await page.evaluate(contraste)).toEqual([]);
    await page.getByRole('button', { name: 'Voir le détail des étapes' }).click(); await expect(page.getByText('Murs, portes et fenêtres, cote par cote')).toBeVisible();
    await page.click('[data-bv=ok]'); await expect(page1(page)).toHaveCount(0);
    await page.reload(); await page.waitForTimeout(3000); await expect(page1(page)).toHaveCount(0); // même visite
    const p = await context.newPage(); await p.goto('/?m=exemple'); await expect(page1(p)).toBeVisible();
    await p.getByLabel('Ne plus afficher').check(); await p.click('[data-bv=ok]'); await p.close();
    const q = await context.newPage(); await q.goto('/?m=exemple'); await q.waitForTimeout(4000); await expect(page1(q)).toHaveCount(0);
    expect(errs).toEqual([]);
  });
});

test('« ? » rouvre la page, avec les mots du bâtiment, les raccourcis et le thème', async ({ page }) => {
  await exemple(page); await page.click('#haide'); await expect(page1(page)).toBeVisible(); await expect(page.getByLabel('Ne plus afficher')).toHaveCount(0);
  await page.keyboard.press('Escape'); await expect(page1(page)).toHaveCount(0);
  await page.click('#haide'); await page.getByRole('button', { name: 'Mots du bâtiment' }).click(); await expect(page.locator('#sc h2')).toHaveText('Les mots du bâtiment');
});

test('trois onglets ; chacun retrouve la vue où on l\'avait laissé', async ({ page }) => {
  await exemple(page); await expect(page.locator('header nav button')).toHaveText(['Maison', 'Travaux', 'Budget']);
  await page.click('header nav [data-onglet=travaux]'); await expect(allume(page)).toHaveText('Tâches');
  await page.locator('.sous').getByRole('button', { name: 'Autorisations' }).click(); await expect(allume(page)).toHaveText('Autorisations');
  await page.click('header nav [data-onglet=maison]'); await page.locator('.sous [data-go=plan]').click(); await expect(allume(page)).toHaveText('Plan');
  await page.click('header nav [data-onglet=budget]'); await expect(page.locator('.kpis')).toBeVisible();
  await page.click('header nav [data-onglet=travaux]'); await expect(allume(page)).toHaveText('Autorisations');
  await page.click('header nav [data-onglet=maison]'); await expect(allume(page)).toHaveText('Plan');
});

test('le nom de la maison ouvre sa fiche, où on la renomme, en ligne aussi', async ({ base, browser }) => {
  const page = await (await base.contexte(browser, 'proprietaire', { viewport: { width: 1440, height: 900 } })).newPage(); await page.goto(base.url);
  await expect(page.locator('#bname')).toHaveText(MAISON.nom); await page.click('#brand');
  const nom = page.getByRole('textbox', { name: 'Nom de la maison' }); await nom.fill('Chez nous'); await nom.press('Enter');
  await expect(page.locator('#bname')).toHaveText('Chez nous'); await expect(page.locator('#tmsg')).toContainText('Chez nous');
  await page.goto('/?m='); await expect(page.locator('.htop h3').first()).toHaveText('Chez nous');
});

test('« Partager ou imprimer » : trois groupes, le tableur et le calendrier se téléchargent', async ({ page }) => {
  await exemple(page); await page.click('#hmenu');
  await expect(page.locator('#hmpop .hmg > p')).toHaveText(['Partager', 'Imprimer en PDF', 'Envoyer ailleurs']);
  const [csv] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: 'Le budget dans un tableur' }).click()]); expect(csv.suggestedFilename()).toMatch(/\.csv$/);
  await expect(page.locator('#hmpop')).toHaveCount(0); await page.click('#hmenu');
  const [pdf] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: 'Le calendrier' }).click()]); expect(pdf.suggestedFilename()).toMatch(/calendrier\.pdf$/);
  await page.click('#hmenu');
  const [men] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: /portes et fenêtres/ }).click()]); expect(men.suggestedFilename()).toMatch(/portes et fenetres\.pdf$/);
});
