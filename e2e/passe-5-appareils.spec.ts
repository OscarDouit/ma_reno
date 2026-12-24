import { devices, type Browser, type Page } from '@playwright/test';
import { test, expect, COMPTES, CONTENU, MAISON, type BaseSimulee, type Compte } from './base-simulee';
import { contraste, erreurs } from './outils';

// Audit de la navigation (passe 5), étape 4, lot 4B : d'un appareil à l'autre (NT16, NT17, NT18, NT20).

const { defaultBrowserType: _, ...TEL } = devices['iPhone 13'];
const COUCHE = { ...TEL, viewport: { width: 750, height: 342 }, screen: { width: 844, height: 390 } };
const BUREAU = { viewport: { width: 1440, height: 900 } };
const [DEMOL, ELEC, PEINT] = CONTENU.tasks;
const adresse = (page: Page) => expect.poll(() => new URL(page.url()).hash);
const tache = (base: BaseSimulee, id: string, t: object, qui: Compte = 'proprietaire') => base.ecrire(qui, 'tasks', id, { id, lot: 'autre', rooms: [], w: 1, b: 0, s: 0, st: 'todo', a: '', ...t });
const REPRISE = { t: 'Prise oubliée', d: '2026-12-22', rep: true, rooms: ['r-cuisine'] };

async function ouvrir(base: BaseSimulee, browser: Browser, compte: Compte, ou = '', options: object = TEL) {
  const ctx = await base.contexte(browser, compte, options), page = await ctx.newPage(), errs = erreurs(page);
  await page.goto(base.url + ou);
  await expect(page.locator('#bname')).toHaveText(MAISON.nom);
  await expect(page.locator('#sheet h2, #sheet .tt, #sheet .pro').first()).toBeVisible();
  return { ctx, page, errs };
}
/** Lien et destinataire d'un « M'envoyer… par e-mail ». */
async function courrier(page: Page, nom: string) {
  const u = new URL((await page.getByRole('link', { name: nom }).getAttribute('href'))!);
  return { a: decodeURIComponent(u.pathname), sujet: u.searchParams.get('subject'), lien: u.searchParams.get('body')!.split(' ').at(-1)! };
}

// ------------------------------------------------------------------ NT17
test('NT17 : un point à reprendre garde son nom sur ordinateur', async ({ base, browser }) => {
  await tache(base, 't-rep', REPRISE);
  const { page, errs } = await ouvrir(base, browser, 'proprietaire', '#planning', BUREAU);
  await expect(page.locator('.gtr[data-task=t-rep] .grep')).toHaveText('À reprendre');
  await expect(page.locator('.gantt .grep')).toHaveCount(1);
  await page.locator('.gtr[data-task=t-rep]').click();
  await expect(page.locator('.kick .grep')).toHaveText('À reprendre');
  await page.click('header nav [data-go=chantier]');
  await expect(page.locator('.tk', { has: page.locator('[data-task=t-rep]') }).locator('.grep')).toHaveText('À reprendre');
  expect(await page.evaluate(contraste)).toEqual([]);
  expect(errs).toEqual([]);
});
const PHOTOS = [{ id: 'ph1', n: 'a.jpg', d: '2026-12-22' }, { id: 'ph2', n: 'b.jpg', d: '2026-12-23' }, { id: 'ph3', n: 'c.jpg', d: '2026-12-23' }];
test('NT17 : les photos à ranger se rangent aussi sur ordinateur', async ({ base, browser }) => {
  await base.ecrire('proprietaire', 'meta', 'house', { ...CONTENU.meta[0], ranger: PHOTOS });
  const { page } = await ouvrir(base, browser, 'proprietaire', '#chantier', BUREAU);
  const P = page.locator('.prg');
  await expect(P).toHaveCount(3);
  // à la souris, puis au clavier : la photo part au choix, pas pendant qu'on parcourt la liste
  await P.first().locator('button.sx').click(); await page.keyboard.press('ArrowDown'); await expect(P).toHaveCount(3); await page.keyboard.press('Escape');
  await P.first().locator('button.sx').click(); await page.getByRole('option', { name: PEINT.t }).click();
  await expect(P).toHaveCount(2);
  await expect.poll(async () => (await base.doc('tasks', 't-peint'))!.pics?.map((p: any) => p.id)).toEqual(['ph1']);
  await expect.poll(async () => (await base.doc('meta', 'house'))!.ranger.map((p: any) => p.id)).toEqual(['ph2', 'ph3']);
  // annulé d'un bloc
  await page.click('#undo'); await expect(P).toHaveCount(3);
  await expect.poll(async () => (await base.doc('tasks', 't-peint'))!.pics?.length ?? 0).toBe(0);
  // la même liste sur le plan ; une pièce, puis une suppression
  await page.click('header nav [data-go=plan]');
  await expect(P).toHaveCount(3);
  await P.first().locator('button.sx').click(); await page.getByRole('option', { name: 'Cuisine' }).click();
  await expect(page.locator('.pprises summary')).toContainText('1 photo dans les pièces');
  await P.first().getByRole('button', { name: /^Supprimer/ }).click();
  await expect(P).toHaveCount(1);
  await expect.poll(async () => (await base.doc('meta', 'house'))!.ranger.map((p: any) => p.id)).toEqual(['ph3']);
  for (const [width, height] of [[720, 450], [360, 225]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => P.first().evaluate((e) => e.getBoundingClientRect().right <= innerWidth && e.scrollWidth <= e.clientWidth)).toBe(true);
  }
});
test('NT17 : sans droit de ranger, les photos se voient seulement', async ({ base, browser }) => {
  await base.ecrire('proprietaire', 'meta', 'house', { ...CONTENU.meta[0], ranger: PHOTOS });
  const { page } = await ouvrir(base, browser, 'lecteur', '#plan', BUREAU);
  await expect(page.locator('.pprises summary')).toContainText('3 photos du chantier');
  await expect(page.locator('.prang')).toHaveCount(0);
});

