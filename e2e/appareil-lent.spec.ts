import { test, expect } from '@playwright/test';
import { exemple } from './outils';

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

test('Liste ouverte au clavier : un défilement en retard ne la ferme pas, un vrai défilement rend le focus à son bouton', async ({ page }) => {
  await exemple(page);
  await page.click('nav [data-go=planning]');
  await page.locator('[data-task=t-ex7]').first().click();
  const b = page.locator('label:has([data-f=lot]) button.sx');
  await b.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.pmenu .pmo:focus')).toHaveCount(1);
  // appareil lent : l'événement du défilement précédent n'arrive que maintenant
  await page.locator('#sheet').evaluate((s) => s.dispatchEvent(new Event('scroll')));
  await expect(page.locator('.pmenu .pmo:focus')).toHaveCount(1);
  await page.locator('#sheet').evaluate((s) => s.scrollBy(0, 40));
  await expect(page.locator('.pmenu')).toHaveCount(0);
  await expect(b).toBeFocused();
});
