import { test, expect } from '@playwright/test';
import { erreurs, exemple } from './outils';

// Vague B de la 3e passe : la tâche centrale sans souris, Échap prévisible.

test('Échap ferme le menu ⋯ sans quitter Dossier, Budget ou Planning', async ({ page }) => {
  await exemple(page);
  for (const v of ['dossier', 'budget', 'planning']) {
    await page.click(`nav [data-go=${v}]`);
    await page.click('#hmenu');
    await expect(page.locator('#hmpop')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#hmpop')).toHaveCount(0);
    await expect(page.locator(`nav [data-go=${v}]`)).toHaveAttribute('aria-current', 'true');
    // Échap seul sur la page ne la quitte pas non plus
    await page.locator('body').press('Escape');
    await expect(page.locator(`nav [data-go=${v}]`)).toHaveAttribute('aria-current', 'true');
  }
});

test('créer deux pièces au clavier seul, par leurs dimensions', async ({ page }) => {
  const errs = erreurs(page);
  await page.goto('/');
  await page.click('[data-begin]');
  await page.locator('[data-dimafter]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#dimpop [name=w]')).toBeFocused();
  await page.keyboard.type('400');
  await page.keyboard.press('Tab');
  await page.keyboard.type('350');
  await page.keyboard.press('Enter');
  await expect(page.locator('#rqpop')).toBeVisible();
  await expect(page.locator('#rqpop [data-rq]').first()).toBeFocused(); // la bulle prend le focus 30 ms après son ouverture
  await page.locator('[data-rq=sejour]').focus();
  await page.keyboard.press('Enter');
  await page.locator('[data-rqok]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#rqpop')).toHaveCount(0);
  // deuxième pièce, touche A, collée à droite du séjour
  await page.locator('body').press('a');
  await expect(page.locator('#dimpop [name=w]')).toBeFocused();
  await page.keyboard.type('300');
  await page.keyboard.press('Tab');
  await page.keyboard.type('350');
  await page.keyboard.press('Enter');
  await expect(page.locator('#rqpop')).toBeVisible();
  await expect(page.locator('#rqpop [data-rq]').first()).toBeFocused(); // la bulle prend le focus 30 ms après son ouverture
  await page.keyboard.press('Escape');
  await expect(page.locator('#plan')).toHaveAttribute('aria-label', /2 pièces/);
  expect(errs).toEqual([]);
});
