import { test, expect, devices } from '@playwright/test';
import { contraste, erreurs, exemple } from './outils';

const VUES = ['chantier', 'maison', 'plan', 'planning', 'budget', 'dossier'];
const ONGLETS = ['chantier', 'plan', 'taches', 'depenses', 'plus'];

for (const scheme of ['light', 'dark'] as const) {
  test(`exemple sur ordinateur (${scheme}) : aucune erreur, contraste suffisant`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: scheme });
    const errs = erreurs(page);
    await exemple(page);
    for (const v of VUES) {
      await page.click(`nav [data-go=${v}]`);
      await page.waitForTimeout(1200);
      expect(await page.evaluate(contraste), `contraste, vue ${v}`).toEqual([]);
    }
    expect(errs).toEqual([]);
    await page.close();
  });

  test(`exemple sur téléphone (${scheme}) : aucune erreur, contraste suffisant`, async ({ browser }) => {
    const ctx = await browser.newContext({ ...devices['iPhone 13'], colorScheme: scheme });
    const page = await ctx.newPage();
    const errs = erreurs(page);
    await exemple(page);
    for (const t of ONGLETS) {
      await page.click(`#ptabs [data-ptab=${t}]`);
      await page.waitForTimeout(1000);
      expect(await page.evaluate(contraste), `contraste, onglet ${t}`).toEqual([]);
    }
    expect(errs).toEqual([]);
    await ctx.close();
  });
}

test('pages pleine largeur sur iPad et fenêtre étroite', async ({ browser }) => {
  for (const opts of [{ viewport: { width: 1000, height: 760 } }, { ...devices['iPad (gen 7)'] }]) {
    const ctx = await browser.newContext(opts);
    const page = await ctx.newPage();
    const errs = erreurs(page);
    await exemple(page);
    for (const v of ['budget', 'planning']) {
      await page.click(`nav [data-go=${v}]`);
      await expect(page.locator('#app')).toHaveClass(/\bwide\b/);
    }
    await page.click('nav [data-go=plan]');
    await expect(page.locator('#app')).not.toHaveClass(/\bwide\b/);
    expect(errs).toEqual([]);
    await ctx.close();
  }
});

test('planning : titre, mois et légende', async ({ page }) => {
  const errs = erreurs(page);
  await exemple(page);
  await page.click('nav [data-go=planning]');
  await expect(page.locator('.progl').first()).toContainText('terminée');
  const mois = await page.locator('.gth .gtk i').allInnerTexts();
  for (const m of mois) expect(m[0], `mois « ${m} »`).toBe(m[0].toUpperCase());
  expect(errs).toEqual([]);
});

test('menu ⋯ au clavier', async ({ page }) => {
  await exemple(page);
  await page.click('#hmenu');
  const actif = () => page.evaluate(() => document.activeElement?.closest('#hmpop') ? document.activeElement.textContent!.trim() : '');
  const premier = await actif();
  await page.keyboard.press('ArrowDown');
  expect(await actif()).not.toBe(premier);
  await page.keyboard.press('End');
  expect(await actif()).toBe('Sombre');
  await page.keyboard.press('Home');
  expect(await actif()).toBe(premier);
  await page.keyboard.press('Escape');
  await expect(page.locator('#hmpop')).toHaveCount(0);
});

test('téléphone : une dépense garde ses centimes', async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  const errs = erreurs(page);
  await exemple(page);
  await page.click('#ptabs [data-ptab=depenses]');
  await page.click('[data-pgo=pexp]');
  await page.fill('[data-pexpform] [name=m]', '48,90');
  await page.locator('[data-pexpform] .rqp').first().click();
  await page.click('[data-pexpform] [type=submit]');
  await expect(page.locator('#toast')).toContainText('48,90 €');
  expect(errs).toEqual([]);
  await ctx.close();
});
