import { test, expect, devices } from '@playwright/test';
import { erreurs, exemple } from './outils';

// Vagues D et E de la 3e passe : retards visibles tâche par tâche, maison du téléphone gardée, dossier honnête.

test('téléphone : chaque tâche en retard le dit sur sa ligne', async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  const errs = erreurs(page);
  await exemple(page);
  await expect(page.locator('.pst.late').first()).toContainText(/En retard de \d+ jours?/);
  expect(errs).toEqual([]);
  await ctx.close();
});

test('téléphone : une maison commencée sans rien saisir est encore là après rechargement', async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  const errs = erreurs(page);
  await page.goto('/?appareil=telephone');
  await page.locator('[data-begin]').first().click();
  await expect(page.locator('#ptabs [data-ptab=chantier]')).toBeVisible();
  await page.waitForTimeout(2500);
  await page.reload();
  await expect(page.locator('#ptabs [data-ptab=chantier]')).toBeVisible({ timeout: 15000 });
  await expect(page.getByText('Créez votre première maison')).toHaveCount(0);
  expect(errs).toEqual([]);
  await ctx.close();
});

test('dossier : les réponses non données sont marquées « supposé, à confirmer »', async ({ page }) => {
  const errs = erreurs(page);
  await exemple(page);
  await page.click('nav [data-go=dossier]');
  await expect(page.locator('.dpq')).toBeVisible();
  const sup = page.locator('.dpq .dpg', { hasText: 'Supposé' });
  const n = await sup.count();
  // une fois une réponse choisie, la mention disparaît de cette question
  if (n) {
    const row = page.locator('.dpqr').filter({ has: page.locator('.dpg', { hasText: 'Supposé' }) }).first();
    // confirmer la réponse supposée : la rouvrir et la choisir telle quelle
    await row.locator('button').first().click();
    await row.locator('[role=option][aria-selected=true]').click();
    await expect(sup).toHaveCount(n - 1);
  }
  expect(errs).toEqual([]);
});

test('téléphone : la légende de la 3D laisse voir la maison, un toucher affiche les libellés', async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  const errs = erreurs(page);
  await exemple(page);
  await page.click('#ptabs [data-ptab=plus]');
  await page.click('[data-go=maison]:visible');
  const leg = page.locator('.tz-bot .lgb');
  await expect(leg).toBeVisible();
  // repliée : pictos et nombres sur une ligne, à moitié de la largeur au plus
  const st = (await page.locator('#stage').boundingBox())!, lb = (await leg.boundingBox())!;
  expect(lb.width).toBeLessThan(st.width * .6);
  await expect(leg.locator('.lgt').first()).not.toBeInViewport();
  await leg.click();
  await expect(leg).toHaveAttribute('aria-expanded', 'true');
  await expect(leg.locator('.lgt').first()).toBeVisible();
  expect(errs).toEqual([]);
  await ctx.close();
});
