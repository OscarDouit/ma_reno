import { devices, type Page } from '@playwright/test';
import { test, expect, CONTENU, MAISON, type BaseSimulee, type Compte } from './base-simulee';

// Lot 1A des correctifs de la passe 4 : Q3, Q2, Q9, Q4. Rien de ce qui est saisi ne se perd.

const { defaultBrowserType: _, ...TEL } = devices['Pixel 7'];
const etat = (page: Page) => page.locator('#svst');
const envois = (base: BaseSimulee) => base.requetes.filter((r) => r.methode === 'POST' && r.chemin.startsWith('/rest/v1/docs'));
const ordi = async (base: BaseSimulee, browser: any, compte: Compte) => {
  const page: Page = await (await base.contexte(browser, compte, { viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto(base.url);
  await page.click('nav [data-go=planning]');
  await expect(page.locator('.gtr[data-task]')).toHaveCount(3);
  await expect(etat(page)).toHaveAttribute('data-st', 'ok');
  return page;
};
const ouvrirTache = (page: Page, id: string) => page.locator(`.gtr[data-task=${id}]`).click();
const saisir = async (page: Page, champ: string, v: string) => { await page.locator(`[data-f=${champ}]`).fill(v); await page.locator(`[data-f=${champ}]`).press('Tab'); };

test('Q3 : après une erreur du serveur, « Réessayer maintenant » renvoie vraiment la modification', async ({ base, browser }) => {
  const page = await ordi(base, browser, 'proprietaire');
  await ouvrirTache(page, 't-peint');
  base.panne = (r) => (r.methode === 'POST' && r.chemin === '/rest/v1/docs' ? 500 : undefined);
  await saisir(page, 'b', '1450');
  await expect(etat(page)).toHaveAttribute('data-st', 'err');
  const avant = envois(base).length;
  // toujours en panne : la pastille ne dit pas « Enregistré »
  await etat(page).click();
  await page.click('[data-svretry]');
  await expect.poll(() => envois(base).length).toBeGreaterThan(avant);
  await expect(etat(page)).toHaveAttribute('data-st', 'err');
  expect((await base.doc('tasks', 't-peint'))!.b).toBe(1200);
  base.panne = null;
  await etat(page).click();
  await page.click('[data-svretry]');
  await expect(etat(page)).toHaveAttribute('data-st', 'ok');
  expect((await base.doc('tasks', 't-peint'))!.b).toBe(1450);
});
