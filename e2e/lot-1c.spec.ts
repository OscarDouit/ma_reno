import { devices, type Browser, type Page } from '@playwright/test';
import { test, expect, type Compte } from './base-simulee';
import { erreurs } from './outils';

// Lot 1C des correctifs de la passe 4 : l'artisan coche « Terminé » au téléphone (Q5).

const { defaultBrowserType: _, ...TEL } = devices['Pixel 7'];
const etat = async (base: any, id: string) => (await base.doc('tasks', id))?.st;
const ligne = (page: Page, id: string) => page.locator('.ptr', { has: page.locator(`[data-pchk=${id}]`) });
const coche = (page: Page, id: string) => page.locator(`[data-pchk=${id}]`);

async function taches(base: any, browser: Browser, compte: Compte) {
  const page = await (await base.contexte(browser, compte, TEL)).newPage();
  await page.goto(base.url);
  await page.locator('#ptabs [data-ptab=taches]').click();
  await expect(page.locator('[data-pchk]')).toHaveCount(3);
  return page as Page;
}
const relire = async (page: Page) => {
  await page.reload();
  await page.locator('#ptabs [data-ptab=taches]').click();
  await expect(page.locator('[data-pchk]')).toHaveCount(3);
};

test('Q5 : artisan au téléphone, la case cochée est « Terminé » en base et après rechargement', async ({ base, browser }) => {
  const page = await taches(base, browser, 'artisan'), errs = erreurs(page);
  await expect(coche(page, 't-elec')).toBeEnabled();
  await coche(page, 't-elec').tap();
  await expect.poll(() => etat(base, 't-elec')).toBe('done');
  await relire(page);
  await expect(coche(page, 't-elec')).toHaveAttribute('aria-pressed', 'true');
  // les autres champs de la tâche n'ont pas bougé
  expect(await base.doc('tasks', 't-elec')).toMatchObject({ b: 5000, s: 1500, d: '2026-12-14', w: 4 });
  expect(errs).toEqual([]);
});

test('Q5 : artisan au téléphone, les trois états de la fiche partent en base', async ({ base, browser }) => {
  const page = await taches(base, browser, 'artisan');
  await ligne(page, 't-elec').locator('.ptb').tap();
  for (const [st, nom] of [['doing', 'En cours'], ['done', 'Terminé'], ['todo', 'À faire']]) {
    await page.getByRole('group', { name: 'État' }).getByRole('button', { name: nom }).tap();
    await expect(page.locator(`[data-pst=${st}]`)).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => etat(base, 't-elec')).toBe(st);
  }
  // le reste reste fermé à l'artisan : ni photo, ni mesure
  await page.locator('#ptabs [data-ptab=chantier]').click();
  await expect(page.locator('[data-pact=mesure]')).toBeDisabled();
  await expect(page.locator('[data-pact=photo]')).toHaveCount(0);
});

test('Q5 : le lecteur ne change rien, et les commandes ont l\'air inactives', async ({ base, browser }) => {
  const page = await taches(base, browser, 'lecteur');
  const aspect = (s: string) => page.locator(s).evaluate((e) => { const c = getComputedStyle(e); return [c.borderTopStyle, c.cursor]; });
  for (const id of ['t-demol', 't-elec', 't-peint']) await expect(coche(page, id)).toBeDisabled();
  expect(await aspect('[data-pchk=t-elec]')).toEqual(['dashed', 'not-allowed']);
  await coche(page, 't-elec').tap({ force: true });
  await ligne(page, 't-elec').locator('.ptb').tap();
  for (const st of ['todo', 'doing', 'done']) await expect(page.locator(`[data-pst=${st}]`)).toBeDisabled();
  expect(await aspect('[data-pst=done]')).toEqual(['dashed', 'not-allowed']);
  // même en retirant « disabled » à la main, rien ne part
  await page.evaluate(() => { const b = document.querySelector<HTMLButtonElement>('[data-pst=done]')!; b.disabled = false; b.click(); });
  await page.waitForTimeout(800);
  expect(await etat(base, 't-elec')).toBe('todo');
  expect(base.requetes.filter((r: any) => r.chemin.startsWith('/rest/v1/docs') && r.methode !== 'GET')).toEqual([]);
});
