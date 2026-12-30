import { test, expect, devices, type Page } from '@playwright/test';
import { erreurs } from './outils';

/** Glisse sur la grille du plan, d'un point à l'autre (coordonnées de l'écran). */
async function glisser(page: Page, x0: number, y0: number, x1: number, y1: number) {
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  await page.mouse.move(x1, y1, { steps: 6 });
  await page.mouse.up();
}

test('premier parcours : écran de départ, première pièce, chevauchement, Mes maisons', async ({ page }) => {
  const errs = erreurs(page);
  await page.goto('/');
  await page.click('[data-begin]');
  // écran de départ : une seule question, le nom de la maison en haut, pas d'options avancées avant la 3e pièce
  await expect(page.getByRole('heading', { name: 'Avez-vous déjà un plan ?' })).toBeVisible();
  await expect(page.locator('.howc button')).toHaveCount(2); await expect(page.locator('#sheet')).toBeHidden(); await expect(page.locator('#brand')).toContainText('Ma maison');
  await expect(page.locator('[data-addlvl]')).toHaveCount(0);
  await expect(page.locator('#toast.on')).toHaveCount(0);

  // première pièce : la fenêtre « Quelle pièce ? » s'ouvre
  await page.locator('.how [data-picktool=draw], .how .p').first().click();
  await glisser(page, 300, 300, 500, 450);
  await expect(page.locator('#rqpop')).toBeVisible();
  await page.click('[data-rq=sejour]');
  await expect(page.locator('#rqpop')).toBeHidden();

  // une deuxième pièce posée sur la première : on propose de la coller contre
  await page.click('[data-tool=draw]');
  await glisser(page, 420, 380, 600, 520);
  await expect(page.locator('#ovpop')).toContainText('chevauche');
  await page.click('#ovpop [data-ov=fix]');
  await expect(page.locator('#rqpop')).toBeVisible();
  await page.click('[data-rq=cuisine]');

  // retour à Mes maisons : un seul bouton principal, titre sans cadre
  await page.click('#homeb');
  await expect(page.getByRole('heading', { name: 'Mes maisons' })).toBeVisible();
  await expect(page.locator('.hcard .hgo .b.p')).toHaveCount(1);
  expect(errs).toEqual([]);
});

test('téléphone : accueil avec promesse et lien par e-mail', async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  const errs = erreurs(page);
  await page.goto('/?appareil=telephone');
  await expect(page.locator('.welmini')).toContainText('Ma Réno');
  await expect(page.getByRole('link', { name: /envoyer le lien par e-mail/ })).toBeVisible();
  expect(errs).toEqual([]);
  await ctx.close();
});
