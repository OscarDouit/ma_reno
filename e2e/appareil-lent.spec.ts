import { test, expect } from '@playwright/test';

// Sur un appareil lent, la fenêtre « Ajouter une pièce » donne le focus au premier champ avec du retard :
// il ne doit pas être repris à la personne qui écrit déjà dans un autre champ.
test('Ajouter une pièce : le focus n\'est pas repris pendant la saisie', async ({ page }) => {
  await page.addInitScript(() => {
    const vrai = window.setTimeout.bind(window);
    (window as any).setTimeout = (f: any, ms?: number, ...a: any[]) => vrai(f, ms === 30 ? 700 : ms, ...a);
  });
  await page.goto('/');
  await page.click('[data-begin]');
  await page.locator('[data-dimafter]').click();
  await page.fill('#dimpop [name=w]', '400');
  await page.locator('#dimpop [name=d]').click();
  await page.keyboard.type('35');
  await page.waitForTimeout(900);
  await page.keyboard.type('0');
  await expect(page.locator('#dimpop [name=w]')).toHaveValue('400');
  await expect(page.locator('#dimpop [name=d]')).toHaveValue('350');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-rq=sejour]')).toBeVisible();
});
