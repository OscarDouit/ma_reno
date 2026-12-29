import { devices, type Browser, type Page } from '@playwright/test';
import { test, expect, type Compte } from './base-simulee';
import { erreurs, tel } from './outils';

// Lot 1C des correctifs de la passe 4 : l'artisan coche « Terminé » au téléphone (Q5), décocher rend l'état d'origine (Q18).

const { defaultBrowserType: _, ...TEL } = devices['Pixel 7'];
const etat = async (base: any, id: string) => (await base.doc('tasks', id))?.st;
const ligne = (page: Page, id: string) => page.locator('.ptr', { has: page.locator(`[data-pchk=${id}]`) });
const coche = (page: Page, id: string) => page.locator(`[data-pchk=${id}]`);

/** L'artisan voit d'abord les siennes (audit passe 5, NT4). */
const toutes = (page: Page) => page.getByRole('button', { name: /^Toutes/ }).tap();

/** Les tâches terminées sont repliées. */
const finies = (page: Page) => page.locator('[data-pfinies]').tap();

async function taches(base: any, browser: Browser, compte: Compte) {
  const page = await (await base.contexte(browser, compte, TEL)).newPage();
  await page.goto(base.url);
  if (compte === 'artisan') await toutes(page);
  await finies(page);
  await expect(page.locator('[data-pchk]')).toHaveCount(3);
  return page as Page;
}
const relire = async (page: Page) => {
  await page.reload();
  await toutes(page);
  await finies(page);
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
  for (const [st, nom] of [['doing', 'En cours'], ['done', 'Terminée'], ['todo', 'À faire']]) {
    await page.getByRole('group', { name: 'Avancement' }).getByRole('button', { name: nom }).tap();
    await expect(page.locator(`[data-pst=${st}]`)).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => etat(base, 't-elec')).toBe(st);
  }
  // le reste reste fermé à l'artisan : ni photo, ni mesure
  await tel.fermer(page);
  await page.locator('#pajout').tap();
  await expect(page.locator('.pajouts button b')).toHaveText(['Une dépense']);
  await expect(page.locator('[data-pact=photo]')).toHaveCount(0);
});

test('Q5 : le lecteur ne change rien, et les commandes ont l\'air inactives', async ({ base, browser }) => {
  const page = await taches(base, browser, 'lecteur');
  const aspect = (s: string) => page.locator(s).evaluate((e) => { const c = getComputedStyle(e); return [c.borderTopStyle, c.cursor]; });
  for (const id of ['t-demol', 't-elec', 't-peint']) await expect(coche(page, id)).toBeDisabled();
  expect(await aspect('[data-pchk=t-elec] i')).toEqual(['dashed', 'not-allowed']);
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

for (const [compte, depart] of [['artisan', 'todo'], ['proprietaire', 'doing']] as const) {
  test(`Q18 : ${compte}, cocher puis décocher rend « ${depart} »`, async ({ base, browser }) => {
    if (depart === 'doing') await base.ecrire('proprietaire', 'tasks', 't-peint', { ...(await base.doc('tasks', 't-peint')), st: 'doing' });
    const page = await taches(base, browser, compte);
    await coche(page, 't-peint').tap();
    await expect.poll(() => etat(base, 't-peint')).toBe('done');
    await coche(page, 't-peint').tap();
    await expect.poll(() => etat(base, 't-peint')).toBe(depart);
    // de même une fois la ligne rangée dans « Terminées », au changement d'écran
    await coche(page, 't-peint').tap();
    await expect.poll(() => etat(base, 't-peint')).toBe('done');
    await tel.onglet(page, 'budget'); await tel.onglet(page, 'travaux');
    await expect(page.locator('h3:has-text("Terminées") + .pcarte .ptr')).toHaveCount(2);
    await coche(page, 't-peint').tap();
    await expect.poll(() => etat(base, 't-peint')).toBe(depart);
    // l'état d'origine n'est pas rangé dans la tâche
    expect(Object.keys((await base.doc('tasks', 't-peint'))!).sort()).toEqual(['a', 'b', 'd', 'id', 'lot', 'rooms', 's', 'st', 't', 'w']);
  });
}

test('Q18 : une tâche terminée depuis la fiche, puis décochée, retrouve son état', async ({ base, browser }) => {
  const page = await taches(base, browser, 'artisan');
  await ligne(page, 't-elec').locator('.ptb').tap();
  await page.locator('[data-pst=done]').tap();
  await tel.fermer(page);
  await coche(page, 't-elec').tap();
  await expect.poll(() => etat(base, 't-elec')).toBe('todo');
});

test('Q18 : une tâche rouverte puis terminée par quelqu\'un d\'autre ne reprend pas un ancien état', async ({ base, browser }) => {
  const page = await taches(base, browser, 'artisan');
  await coche(page, 't-elec').tap();
  await expect.poll(() => etat(base, 't-elec')).toBe('done');
  const t = await base.doc('tasks', 't-elec');
  await base.ecrire('proprietaire', 'tasks', 't-elec', { ...t, st: 'doing' });
  await expect(coche(page, 't-elec')).toHaveAttribute('aria-pressed', 'false');
  await base.ecrire('proprietaire', 'tasks', 't-elec', { ...t, st: 'done' });
  await expect(coche(page, 't-elec')).toHaveAttribute('aria-pressed', 'true');
  await coche(page, 't-elec').tap();
  await expect.poll(() => etat(base, 't-elec')).toBe('doing');
});

test('Q18 : la ligne cochée reste à sa place jusqu\'au changement d\'écran', async ({ base, browser }) => {
  const page = await taches(base, browser, 'proprietaire');
  const y = async () => Math.round((await coche(page, 't-elec').boundingBox())!.y), avant = await y();
  await coche(page, 't-elec').tap();
  await expect(coche(page, 't-elec')).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(2500);
  expect(await y()).toBe(avant);
  await tel.onglet(page, 'budget'); await tel.onglet(page, 'travaux');
  await expect(page.locator('h3:has-text("Terminées") + .pcarte .ptr', { has: coche(page, 't-elec') })).toHaveCount(1);
});
