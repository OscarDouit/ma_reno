import { devices } from '@playwright/test';
import { test, expect, COMPTES, type BaseSimulee } from './base-simulee';
import { ouvrirTache, vers } from './outils';

// Une tâche peut avoir un « Déjà payé » noté sans détail : ajouter un paiement ne doit pas effacer ce montant.
// t-peint : 1 200 € prévus, 400 € déjà payés, aucun paiement détaillé.
const { defaultBrowserType: _, ...TEL } = devices['Pixel 7'];
const tache = (base: BaseSimulee) => base.doc('tasks', 't-peint') as Promise<any>;
const lignes = async (base: BaseSimulee) => ((await tache(base)).pay || []).map((p: any) => [p.n, p.m, !!p.p]);
const prevoir = async (base: BaseSimulee) => base.ecrire('proprietaire', 'tasks', 't-peint', { ...(await tache(base)), s: 400, mb: COMPTES.artisan.id }); // confiée à l'artisan : sinon il n'y note rien (lot 4C)
const fiche = async (base: BaseSimulee, browser: any) => {
  const page = await (await base.contexte(browser, 'proprietaire', { viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto(base.url); await vers(page, 'planning'); await ouvrirTache(page, 't-peint');
  return page;
};

test('« Ajouter un paiement » garde le déjà payé et propose le reste', async ({ base, browser }) => {
  await prevoir(base);
  const page = await fiche(base, browser);
  await page.click('[data-tpaynew]');
  await expect.poll(() => lignes(base)).toEqual([['Déjà payé', 400, true], ['Paiement', 800, false]]);
  expect((await tache(base)).s).toBe(400);
});

test('« Prévoir trois paiements » garde le déjà payé et répartit le reste', async ({ base, browser }) => {
  await prevoir(base);
  const page = await fiche(base, browser);
  await page.click('[data-tsched]');
  await expect.poll(async () => (await lignes(base)).length).toBeGreaterThan(1);
  const L = await lignes(base);
  expect(L[0]).toEqual(['Déjà payé', 400, true]);
  expect(L.reduce((a: number, l: any) => a + l[1], 0)).toBe(1200);
  expect((await tache(base)).s).toBe(400);
});

for (const compte of ['proprietaire', 'artisan'] as const)
  test(`téléphone (${compte}) : une dépense s'ajoute au déjà payé`, async ({ base, browser }) => {
    await prevoir(base);
    const page = await (await base.contexte(browser, compte, TEL)).newPage();
    await page.goto(base.url);
    await page.click('#ptabs [data-ptab=depenses]');
    await page.locator('[data-pgo=pexp]').first().click();
    const f = page.locator('[data-pexpform]');
    await f.locator('[data-pexpt=t-peint]').click();
    await f.locator('[name=m]').fill('50');
    await f.locator('[name=n]').fill('Rouleaux');
    await f.locator('[type=submit]').click();
    await expect.poll(() => lignes(base)).toEqual([['Déjà payé', 400, true], ['Rouleaux', 50, true]]);
    expect((await tache(base)).s).toBe(450);
  });
