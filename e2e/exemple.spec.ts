import { test, expect, devices } from '@playwright/test';
import { contraste, erreurs, exemple, tel, vers } from './outils';

const VUES = ['chantier', 'maison', 'plan', 'planning', 'budget', 'dossier'];

for (const scheme of ['light', 'dark'] as const) {
  test(`exemple sur ordinateur (${scheme}) : aucune erreur, contraste suffisant`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: scheme });
    const errs = erreurs(page);
    await exemple(page);
    for (const v of VUES) {
      await vers(page, v);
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
    const lire = async (ou: string) => { await page.waitForTimeout(600); expect(await page.evaluate(contraste), `contraste, ${ou}`).toEqual([]); };
    for (const t of ['maison', 'budget'] as const) { await tel.onglet(page, t); await lire(t); }
    for (const v of ['chantier', 'artisans', 'planning', 'dossier'] as const) { await tel.travaux(page, v); await lire(v); }
    // les fiches
    await tel.travaux(page, 'artisans'); await page.locator('.pav [data-pgo=artisan]').first().click(); await lire('artisan');
    await tel.travaux(page); await page.locator('.ptb').first().click(); await lire('tâche');
    await tel.fermer(page); await page.locator('#pajout').click(); await lire('bouton +'); await tel.fermer(page);
    for (const n of ['Une tâche', 'Un devis', 'Une dépense', 'Une mesure', 'Un point à reprendre']) { await tel.ajouter(page, n); await lire(n); await tel.fermer(page); }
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
      await vers(page, v);
      await expect(page.locator('#app')).toHaveClass(/\bwide\b/);
    }
    await vers(page, 'plan');
    await expect(page.locator('#app')).not.toHaveClass(/\bwide\b/);
    expect(errs).toEqual([]);
    await ctx.close();
  }
});

test('planning : titre, mois et légende', async ({ page }) => {
  const errs = erreurs(page);
  await exemple(page);
  await vers(page, 'planning');
  await expect(page.locator('.progl').first()).toContainText('terminée');
  const mois = await page.locator('.gth .gtk i').allInnerTexts();
  for (const m of mois) expect(m[0], `mois « ${m} »`).toBe(m[0].toUpperCase());
  expect(errs).toEqual([]);
});

test('menu « Partager ou imprimer » au clavier', async ({ page }) => {
  await exemple(page);
  await page.click('#hmenu');
  const actif = () => page.evaluate(() => document.activeElement?.closest('#hmpop') ? document.activeElement.textContent!.trim() : '');
  const premier = await actif();
  await page.keyboard.press('ArrowDown');
  expect(await actif()).not.toBe(premier);
  await page.keyboard.press('End');
  expect(await actif()).toBe('Les dates dans mon agenda');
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
  await tel.ajouter(page, 'Une dépense');
  await page.fill('[data-pexpform] [name=m]', '48,90');
  await page.locator('[data-pexpform] .rqp').first().click();
  await page.click('[data-pexpform] [type=submit]');
  await expect(page.locator('#toast')).toContainText('48,90 €');
  expect(errs).toEqual([]);
  await ctx.close();
});
