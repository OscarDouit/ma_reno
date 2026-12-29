import { test, expect, devices } from '@playwright/test';
import { erreurs, exemple, tel, vers } from './outils';

// Vague A de la 3e passe : les chiffres et le plan ne s'abîment pas sur une saisie ordinaire.

test('téléphone : une mesure en mètres tapée dans un champ en cm demande confirmation', async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  const errs = erreurs(page);
  await exemple(page);
  await tel.onglet(page, 'maison');
  await page.waitForTimeout(800);
  const room = page.locator('[data-room], #plan [data-r]').filter({ hasText: 'Séjour' }).first();
  if (await room.count()) await room.click(); else await page.getByText('Séjour', { exact: true }).first().click();
  // valeur du plan en cm (ex. « 500 »), tapée en mètres moins 10 cm (« 4,90 »), comme lue sur le mètre
  const planCm = parseFloat((await page.locator('[data-pmform] [name=w]').getAttribute('placeholder'))!.replace(/\s/g, '').replace(',', '.'));
  const tape = ((planCm - 10) / 100).toFixed(2);
  await page.fill('[data-pmform] [name=w]', tape.replace('.', ','));
  await page.click('[data-pmform] [type=submit]');
  await expect(page.locator('[data-pmform] .pwarn')).toContainText('vraiment');
  await expect(page.locator('[data-pmfix]')).toBeVisible();
  await page.click('[data-pmfix]');
  await expect(page.locator('#toast')).toContainText('Mesure notée');
  // la mesure enregistrée est en mètres plausibles, pas 0,03 m
  await expect(page.locator('.pcard')).toContainText(tape.replace('.', ',') + ' m');
  expect(errs).toEqual([]);
  await ctx.close();
});

test('téléphone : une dépense du montant prévu solde le paiement en retard', async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  const errs = erreurs(page);
  await exemple(page);
  await tel.onglet(page, 'budget');
  const retards = page.locator('.pcarte .ptr:has(small.mal)');
  const avant = await retards.count();
  expect(avant).toBeGreaterThan(0);
  // « Marquer payé » directement sur une ligne en retard
  await retards.first().locator('[data-ppaid]').click();
  await expect(retards).toHaveCount(avant - 1);
  await expect(page.locator('#pretard')).toHaveText(String(avant - 1));
  expect(errs).toEqual([]);
  await ctx.close();
});

test('montants libres : 3 250 € est accepté, sans pas de 100', async ({ page }) => {
  await exemple(page);
  await vers(page, 'planning');
  await page.locator('[data-task]').first().click();
  const b = page.locator('[data-f=b]');
  await b.fill('3250');
  expect(await b.evaluate((i: HTMLInputElement) => i.checkValidity())).toBe(true);
});

test('Nouvelle tâche abandonnée sans saisie : elle ne reste pas', async ({ page }) => {
  await exemple(page);
  await vers(page, 'planning');
  const n = () => page.evaluate(() => document.querySelectorAll('[data-task]').length);
  const avant = await n();
  await page.locator('[data-new]').first().click();
  await page.fill('#t4-t', 'Abandonnée'); await page.keyboard.press('Escape');
  await expect(page.locator('.t4f')).toHaveCount(0);
  await page.waitForTimeout(600);
  expect(await n()).toBe(avant);
});

test('téléphone : noter le montant d\'un paiement prévu propose de le solder', async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  const errs = erreurs(page);
  await exemple(page);
  await tel.onglet(page, 'budget');
  const retards = page.locator('.pcarte .ptr:has(small.mal)'), ligne = retards.first();
  const avant = await retards.count();
  const tache = await ligne.locator('.ptb b').innerText();
  const montant = (await ligne.locator('strong').innerText()).replace(/[^\d,]/g, '');
  await tel.ajouter(page, 'Une dépense');
  await page.fill('[data-pexpform] [name=m]', montant);
  const pill = page.locator('[data-pexpform] [data-pexpt]').filter({ hasText: tache });
  if (!(await pill.isVisible())) await page.click('[data-pexpform] [data-pautre]');
  await pill.first().click();
  await page.click('[data-pexpform] [type=submit]');
  await expect(page.locator('[data-pexpform] .gmsg')).toContainText("C'est « ");
  await page.locator('[data-psolde]').first().click();
  await expect(page.locator('#toast')).toContainText('Paiement soldé');
  await expect(page.locator('.pfeu')).toHaveCount(0);
  await expect(retards).toHaveCount(avant - 1);
  expect(errs).toEqual([]);
  await ctx.close();
});
