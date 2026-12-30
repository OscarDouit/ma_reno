import { test, expect, devices, type Page } from '@playwright/test';
import { erreurs, exemple, tel, vers } from './outils';

// Audit d'accessibilité, passe 7 : la fiche de droite au clavier (B1), la valeur des listes (B3), la place gardée au téléphone (B4), « En retard » écrit (B6).

const dans = (p: Page, q: string) => p.evaluate((s) => !!document.activeElement?.closest(s), q);

test('B1 : une fiche ouverte au clavier prend le focus, et le rend à sa ligne', async ({ page }) => {
  const errs = erreurs(page); await exemple(page);
  for (const [vue, q, nom] of [['chantier', '[data-task=t-ex4]', /^Fiche de la tâche\s: Électricité RDC/], ['artisans', '[data-artisan]', /^Fiche de l'artisan\s: Élec Moreau/], ['planning', '.gtr[data-task=t-ex4]', /^Fiche de la tâche/], ['budget', '[data-task=t-ex4]', /^Fiche de la tâche/]] as const) {
    await vers(page, vue); const l = page.locator(`#sc ${q}`).first(); await l.focus(); await page.keyboard.press('Enter');
    await expect(page.locator('.t4f')).toBeFocused(); await expect(page.locator('.t4f')).toHaveAccessibleName(nom);
    await page.keyboard.press('Tab'); expect(await dans(page, '.t4f')).toBe(true);
    await page.locator('.t4f .t4x').focus(); await page.keyboard.press('Enter');
    await expect(page.locator('.t4f')).toHaveCount(0); await expect(page.locator(`#sc ${q}`).first()).toBeFocused();
  }
  // à la souris, le focus reste sur la ligne
  await vers(page, 'chantier'); await page.locator('#sc [data-task=t-ex4]').click();
  await expect(page.locator('.t4f')).toBeVisible(); await page.waitForTimeout(150); expect(await dans(page, '.t4f')).toBe(false);
  expect(errs).toEqual([]);
});

test('B3 : une liste de choix dit son nom et sa valeur, à jour après un changement', async ({ page }) => {
  await exemple(page); await vers(page, 'chantier');
  const b = page.locator('.sxh[data-t4st=t-ex6] + button.sx'); await expect(b).toHaveAccessibleName('État : Isolation des murs RDC, En cours');
  await b.focus(); await page.keyboard.press('ArrowDown'); await expect(page.locator('.pmenu')).toHaveAccessibleName('État : Isolation des murs RDC');
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
  await expect(page.locator('.sxh[data-t4st=t-ex6] + button.sx')).toHaveAccessibleName('État : Isolation des murs RDC, Terminée');
  // liste nommée par son libellé
  await vers(page, 'planning'); await page.locator('.t4vite summary').click(); await expect(page.locator('#qa-l-sx')).toHaveAccessibleName(/^Corps de métier, ./);
});

test('B6 : un paiement en retard est écrit, pas seulement rouge', async ({ page }) => {
  await exemple(page); await vers(page, 'artisans');
  await expect(page.locator('[data-artisan]', { hasText: 'Isol\'Habitat' }).locator('.t4e2')).toContainText('En retard');
  await expect(page.locator('[data-artisan]', { hasText: 'Couverture Martin' })).not.toContainText('En retard');
});

test.describe('téléphone', () => {
  const { defaultBrowserType: _, ...iphone } = devices['iPhone 13']; test.use(iphone);
  test('B4 : fermer une fiche rend sa place ; B6 au téléphone', async ({ page }) => {
    const errs = erreurs(page); await exemple(page);
    for (const q of ['[data-pgo=ptask][data-id=t-ex7]', '#pajout']) for (const croix of [true, false]) {
      await page.locator(q).focus(); await page.keyboard.press('Enter'); await expect(page.locator('.pfeu')).toBeFocused();
      if (croix) { await page.locator('.pfeu .pfx').focus(); await page.keyboard.press('Enter'); } else await page.keyboard.press('Escape');
      await expect(page.locator('.pfeu')).toHaveCount(0); await expect(page.locator(q)).toBeFocused();
    }
    // une fiche ouverte depuis une autre : on revient au premier bouton
    await page.locator('#pajout').focus(); await page.keyboard.press('Enter'); await page.locator('.pajouts button').first().focus(); await page.keyboard.press('Enter');
    await expect(page.locator('.pfeu h2')).toHaveText('Nouvelle tâche'); await page.keyboard.press('Escape'); await expect(page.locator('#pajout')).toBeFocused();
    // au doigt : même place, sans contour
    await page.locator('[data-pgo=ptask][data-id=t-ex7]').tap(); await page.locator('.pfeu .pfx').tap(); await expect(page.locator('.pfeu')).toHaveCount(0);
    await expect(page.locator('[data-pgo=ptask][data-id=t-ex7]')).toBeFocused();
    expect(await page.evaluate(() => document.activeElement!.matches(':focus-visible'))).toBe(false);
    await tel.travaux(page, 'artisans'); await expect(page.locator('[data-pgo=artisan]', { hasText: 'Isol\'Habitat' })).toContainText('En retard');
    await tel.onglet(page, 'maison'); await page.locator('[data-pmvue="3d"]').focus(); await page.keyboard.press('Enter');
    await expect(page.locator('body')).toHaveAttribute('data-ptab', '3d'); await expect(page.locator('[data-pmvue="3d"]')).toBeFocused();
    expect(errs).toEqual([]);
  });
});
