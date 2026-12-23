import type { Browser, Page } from '@playwright/test';
import { test, expect, type Compte } from './base-simulee';
import { contraste, erreurs, exemple } from './outils';

// Lot 2E des correctifs de la passe 4 : lots enchaînés (Q20), état et retard écrits (Q26),
// boutons qui disent sur quoi ils agissent (Q27), « Noter une dépense » sur ordinateur (Q62).

const ECRAN = { viewport: { width: 1440, height: 900 } };
const jour = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
async function ouvrir(base: any, browser: Browser, compte: Compte, onglet = 'budget'): Promise<Page> {
  const page = await (await base.contexte(browser, compte, ECRAN)).newPage();
  await page.goto(base.url);
  await page.click(`nav [data-go=${onglet}]`);
  await page.locator('.wpage').waitFor();
  return page;
}
const tache = (base: any, id: string) => base.doc('tasks', id);
/** Noms, pour un lecteur d'écran, des boutons visibles du panneau. */
const noms = (page: Page) => page.locator('#sheet').evaluate((s) => [...s.querySelectorAll('button')].filter((b) => b.getClientRects().length)
  .map((b) => (b.getAttribute('aria-label') || b.textContent || b.title).replace(/\s+/g, ' ').trim() || b.title));
const doubles = (L: string[]) => L.filter((n, i) => L.indexOf(n) !== i);

test('Q20 : les lots reportés du métré se suivent dans l\'ordre du chantier, et le message le dit', async ({ base, browser }) => {
  const page = await ouvrir(base, browser, 'proprietaire');
  await page.click('[data-goqty]');
  await page.click('[data-qbud]');
  await expect(page.locator('#tmsg')).toContainText('dans l\'ordre du chantier');
  await expect(page.locator('#tmsg')).toContainText('Vérifiez les dates');
  const lire = async () => (await base.sql(`select data from public.docs where coll = 'tasks' and data ->> 'src' = 'qty' and not deleted`)).map((r: any) => r.data);
  const n = parseInt(await page.locator('#tmsg').innerText(), 10);
  expect(n).toBeGreaterThan(2);
  await expect.poll(async () => (await lire()).length).toBe(n);
  const ORDRE = ['demol', 'toit', 'menu', 'elec', 'plomb', 'chauf', 'iso', 'sol', 'peint', 'autre'];
  const T = (await lire()).sort((a: any, b: any) => ORDRE.indexOf(a.lot) - ORDRE.indexOf(b.lot));
  expect(T.map((t: any) => t.lot)).toEqual(expect.arrayContaining(['iso', 'sol', 'peint']));
  expect(T[0].d).toBe(jour(0));
  for (let i = 1; i < T.length; i++) {
    const fin = new Date(T[i - 1].d + 'T12:00'); fin.setDate(fin.getDate() + T[i - 1].w * 7);
    expect(new Date(T[i].d + 'T12:00').toDateString(), `${T[i - 1].lot} puis ${T[i].lot}`).toBe(fin.toDateString());
  }
  // reporter de nouveau ne déplace pas une date choisie à la main
  const peint = T.find((t: any) => t.lot === 'peint');
  await base.ecrire('coproprietaire', 'tasks', peint.id, { ...peint, d: '2028-05-01' });
  await page.waitForTimeout(1200);
  await page.click('[data-qbud]');
  await expect(page.locator('#tmsg')).toContainText('mises à jour');
  await page.waitForTimeout(1200);
  expect((await tache(base, peint.id)).d).toBe('2028-05-01');
  expect(await lire()).toHaveLength(T.length);
});

test('Q26 : la frise écrit l\'état et le retard sur chaque ligne', async ({ base, browser }) => {
  await base.ecrire('proprietaire', 'tasks', 't-elec', { ...(await tache(base, 't-elec')), st: 'doing', d: jour(-30), w: 2 });
  await base.ecrire('proprietaire', 'tasks', 't-peint', { ...(await tache(base, 't-peint')), d: jour(30) });
  const page = await ouvrir(base, browser, 'lecteur', 'planning');
  const ligne = (id: string) => page.locator(`.gtr[data-task=${id}] .gst`);
  await expect(ligne('t-elec')).toHaveText('En cours · en retard de 16 jours');
  await expect(ligne('t-peint')).toHaveText('À faire');
  await expect(ligne('t-demol')).toHaveText('Fait');
  await expect(ligne('t-elec')).toBeVisible();
  // le retard se voit aussi sans la couleur
  expect(await page.locator('.gtr[data-task=t-elec] .gb').evaluate((e) => getComputedStyle(e, '::after').content)).toBe('"!"');
  expect(await page.evaluate(contraste)).toEqual([]);
});

test('Q27 : aucun nom de bouton en double dans Budget, Maison et la fiche d\'une tâche', async ({ page }) => {
  const errs = erreurs(page);
  await page.setViewportSize(ECRAN.viewport);
  await exemple(page);
  await page.click('nav [data-go=budget]');
  await page.locator('.pay [data-tpaytog]').first().waitFor();
  let L = await noms(page);
  expect(L.filter((n) => n.startsWith('Marquer comme payé : ')).length).toBeGreaterThan(3);
  expect(L).not.toContain('Marquer comme payé');
  expect(doubles(L)).toEqual([]);
  await page.click('nav [data-go=maison]');
  await page.locator('[data-cyc]').first().waitFor();
  L = await noms(page);
  expect(L.filter((n) => /: (en cours|à faire)\. Changer le statut$/.test(n)).length).toBeGreaterThan(1);
  expect(doubles(L)).toEqual([]);
  await page.click('nav [data-go=planning]');
  await page.click('.gtr[data-task="t-ex7"]');
  await page.locator('[data-tpaydel]').first().waitFor();
  expect(doubles(await noms(page))).toEqual([]);
  expect(errs).toEqual([]);
});
