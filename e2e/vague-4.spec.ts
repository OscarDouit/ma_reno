import { readFileSync } from 'node:fs';
import type { Browser, Page } from '@playwright/test';
import { test, expect, CONTENU, MAISON, type BaseSimulee, type Compte } from './base-simulee';
import { erreurs, ouvrirTache, vers } from './outils';

// Vague 4 : là où la saisie rapide, l'agenda et l'estimation (lot 4A) rencontrent les rôles (lot 4C).

const [, ELEC, PEINT] = CONTENU.tasks as any[];
async function ouvrir(base: BaseSimulee, browser: Browser, compte: Compte): Promise<Page> {
  const page = await (await base.contexte(browser, compte, { viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto(base.url); await expect(page.locator('#bname')).toHaveText(MAISON.nom);
  await vers(page, 'planning'); await page.locator('.gtr[data-task]').first().waitFor();
  return page;
}
/** Contenu du fichier d'agenda donné par ce bouton, lignes dépliées. */
async function agenda(page: Page, bouton: string): Promise<string> {
  const [d] = await Promise.all([page.waitForEvent('download'), page.click(bouton)]);
  return readFileSync((await d.path())!, 'utf8').replace(/\r\n /g, '');
}

test('Q39 et Q43 : le maître d\'œuvre ajoute une tâche à la volée, sans budget', async ({ base, browser }) => {
  const page = await ouvrir(base, browser, 'maitre_oeuvre'), errs = erreurs(page);
  await expect(page.locator('#qa-b')).toHaveCount(0);
  await page.click('[data-rub=vite] summary'); await page.locator('#qa-t').fill('Peinture du garage'); await page.keyboard.press('Enter');
  await expect(page.locator('#tmsg')).toContainText('« Peinture du garage » ajoutée');
  await expect(page.locator('#qa-t')).toBeFocused();
  await expect.poll(async () => (await base.sql("select data->>'b' as b, data->>'lot' as lot from public.docs where coll = 'tasks' and not deleted and data->>'t' = 'Peinture du garage'"))[0]).toEqual({ b: '0', lot: 'peint' });
  expect(base.requetes.filter((r) => r.statut >= 400)).toEqual([]);
  expect(errs).toEqual([]);
});

test('Q40 et Q42 : l\'agenda de l\'artisan ne contient que ses échéances, mais toutes les dates', async ({ base, browser }) => {
  await base.ecrire('proprietaire', 'tasks', ELEC.id, { ...ELEC, pay: [...(ELEC.pay ?? []), { id: 'e9', n: 'Solde électricité', m: 1234, d: '2027-02-15', p: 0 }] });
  await base.ecrire('proprietaire', 'tasks', PEINT.id, { ...PEINT, pay: [{ id: 'q2', n: 'Solde peinture', m: 4444, d: '2027-03-20', p: 0 }] });
  const page = await ouvrir(base, browser, 'artisan');
  await page.click('#hmenu'); expect(await agenda(page, '#hmpop [data-agenda=planning]')).toContain(`UID:${PEINT.id}@ma-reno`);
  // tâche d'un autre : la date, sans aucun montant
  await ouvrirTache(page, PEINT.id); await expect(page.locator('[data-mbno]')).toBeVisible();
  await expect(page.locator('[data-agendap]')).toHaveCount(0);
  expect(await agenda(page, '[data-agenda=tache]')).not.toMatch(/4\D?444/);
  await page.click('[data-t4x]');
  await ouvrirTache(page, ELEC.id);
  expect(await agenda(page, '[data-agendap=e9]')).toMatch(/Solde électricité.*1\D?234/);
});

test('Q58, Q42 et Q43 : l\'estimation est montrée au maître d\'œuvre, pas à l\'artisan', async ({ base, browser }) => {
  for (const t of CONTENU.tasks as any[]) await base.ecrire('proprietaire', 'tasks', t.id, { ...t, b: 0, s: 0, pay: [], dv: [] });
  const moe = await ouvrir(base, browser, 'maitre_oeuvre'); await vers(moe, 'budget');
  await expect(moe.locator('.est h3')).toContainText('Première estimation : de');
  const artisan = await ouvrir(base, browser, 'artisan'); await vers(artisan, 'budget');
  await expect(artisan.locator('#sc h1, #sc h2').first()).toBeVisible();
  await expect(artisan.locator('.est, .estl')).toHaveCount(0);
});
