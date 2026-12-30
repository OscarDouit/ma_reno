import { devices, expect, test } from '@playwright/test';
import { erreurs, exemple, tel, vers } from './outils';

// Une tâche commencée puis laissée se retrouve au retour, sans question ; rien ne va dans la maison avant « Ajouter la tâche ».

test('ordinateur : la tâche commencée est retrouvée après un changement d\'onglet', async ({ page }) => {
  const err = erreurs(page); await exemple(page); await vers(page, 'chantier');
  const t = page.locator('#t4-t'), repris = page.locator('[data-t4vide]'), neuf = page.locator('.t4b [data-new]');
  // rien d'écrit : rien à retrouver
  await neuf.click(); await vers(page, 'plan'); await vers(page, 'chantier'); await expect(neuf).toBeVisible(); await expect(t).toHaveCount(0);

  await neuf.click(); await t.fill('Poncer le parquet'); await page.fill('#t4-b', '450'); await page.fill('#t4-a', 'Parquets Morel');
  await page.locator('[data-rub=blot] summary').click(); await page.locator('[data-t4blot=sol]').click();
  const retrouvee = async () => { await expect(t).toHaveValue('Poncer le parquet'); await expect(page.locator('#t4-b')).toHaveValue('450'); await expect(page.locator('#t4-a')).toHaveValue('Parquets Morel'); await expect(page.locator('[data-t4blot=sol]')).toHaveAttribute('aria-pressed', 'true'); await expect(repris).toBeVisible(); };
  await vers(page, 'budget'); await vers(page, 'chantier'); await retrouvee();
  await vers(page, 'plan'); await vers(page, 'chantier'); await retrouvee();
  // une autre vue de Travaux ne s'ouvre pas dessus, mais « Ajouter une tâche » la rend
  await vers(page, 'planning'); await expect(page.locator('.t4b [data-new]')).toBeVisible(); await expect(t).toHaveCount(0);
  await page.locator('.t4b [data-new]').click(); await retrouvee();
  // une autre tâche ouverte entre-temps
  await vers(page, 'chantier'); await page.locator('.t4 [data-task]').first().click(); await expect(page.locator('#e-t')).toBeVisible();
  await neuf.click(); await retrouvee();
  await vers(page, 'budget'); await vers(page, 'chantier'); await retrouvee();
  await page.reload(); await retrouvee();

  await page.locator('.t4ok').click(); await expect(t).toHaveCount(0);
  await expect(page.locator('.t4 [data-task]', { hasText: 'Poncer le parquet' })).toHaveCount(1);
  await vers(page, 'budget'); await vers(page, 'chantier'); await expect(neuf).toBeVisible(); await expect(t).toHaveCount(0);
  expect(err).toEqual([]);
});

test('ordinateur : « Effacer » et la croix oublient la tâche commencée', async ({ page }) => {
  await exemple(page); await vers(page, 'chantier');
  const t = page.locator('#t4-t'), neuf = page.locator('.t4b [data-new]');
  await neuf.click(); await t.fill('À oublier'); await vers(page, 'budget'); await vers(page, 'chantier'); await expect(t).toHaveValue('À oublier');
  await page.locator('[data-t4vide]').click(); await expect(t).toHaveValue(''); await expect(t).toBeFocused(); await expect(page.locator('[data-t4vide]')).toHaveCount(0);
  await t.fill('À fermer'); await page.locator('.t4x').click(); await expect(t).toHaveCount(0);
  await vers(page, 'budget'); await vers(page, 'chantier'); await expect(neuf).toBeVisible(); await expect(t).toHaveCount(0);
  await neuf.click(); await expect(t).toHaveValue('');
});

test('téléphone : la tâche commencée est retrouvée avec le bouton +', async ({ browser }) => {
  const page = await (await browser.newContext({ ...devices['iPhone 13'] })).newPage(), err = erreurs(page);
  await exemple(page);
  const f = page.locator('[data-pnform=tache]'), t = f.locator('[name=t]'), a = f.locator('[name=a]'), piece = f.locator('[data-pnp]').nth(1), repris = page.locator('[data-pnvide]');
  await tel.ajouter(page, 'Une tâche'); await tel.onglet(page, 'budget');
  await tel.ajouter(page, 'Une tâche'); await expect(t).toHaveValue(''); await expect(repris).toHaveCount(0);
  await t.fill('Changer le robinet'); await a.fill('Plomberie Roux'); await piece.tap();
  const retrouvee = async () => { await expect(t).toHaveValue('Changer le robinet'); await expect(a).toHaveValue('Plomberie Roux'); await expect(piece).toHaveAttribute('aria-pressed', 'true'); await expect(repris).toBeVisible(); };
  await tel.onglet(page, 'maison'); await tel.ajouter(page, 'Une tâche'); await retrouvee();
  await page.goBack(); await tel.onglet(page, 'travaux'); await tel.ajouter(page, 'Une tâche'); await retrouvee();
  await page.reload(); await tel.ajouter(page, 'Une tâche'); await retrouvee();
  await repris.tap(); await expect(t).toHaveValue(''); await expect(repris).toHaveCount(0);
  await t.fill('Changer le robinet'); await f.locator('[type=submit]').tap(); await expect(tel.fiche(page)).toContainText('Changer le robinet');
  await tel.onglet(page, 'travaux'); await tel.ajouter(page, 'Une tâche'); await expect(t).toHaveValue(''); await expect(repris).toHaveCount(0);
  expect(err).toEqual([]);
});
