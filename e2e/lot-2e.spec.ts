import type { Browser, Page } from '@playwright/test';
import { test, expect, COMPTES, type Compte } from './base-simulee';
import { contraste, erreurs, exemple, ouvrirTache, vers } from './outils';

// Lot 2E des correctifs de la passe 4 : lots enchaînés (Q20), état et retard écrits (Q26),
// boutons qui disent sur quoi ils agissent (Q27), « Noter une dépense » sur ordinateur (Q62).

const ECRAN = { viewport: { width: 1440, height: 900 } };
const jour = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
async function ouvrir(base: any, browser: Browser, compte: Compte, onglet = 'budget'): Promise<Page> {
  const page = await (await base.contexte(browser, compte, ECRAN)).newPage();
  await page.goto(base.url);
  await vers(page, onglet);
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
  await page.click('[data-t4menu]'); await page.click('[data-goqty]');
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
  const ligne = (id: string) => page.locator(`.gtr[data-task=${id}] .gtl em`);
  await expect(ligne('t-elec')).toHaveText(/^, En cours · en retard de 16 jours, du /);
  await expect(ligne('t-peint')).toHaveText(/^, À faire, du /);
  await expect(ligne('t-demol')).toHaveText(/^, Terminée, du /);
  // le retard se voit aussi sans la couleur
  await expect(page.locator('.gtr[data-task=t-elec] .gtk')).toContainText('+ 16 j'); await expect(page.locator('.gtr[data-task=t-demol] .gtk')).toContainText('Terminée');
  expect(await page.evaluate(contraste)).toEqual([]);
});

test('Q27 : aucun nom de bouton en double dans Budget, Maison et la fiche d\'une tâche', async ({ page }) => {
  const errs = erreurs(page);
  await page.setViewportSize(ECRAN.viewport);
  await exemple(page);
  await vers(page, 'budget');
  await page.locator('.t4y [data-tpaytog]').first().waitFor(); await page.click('[data-t4tous]');
  let L = await noms(page);
  expect(L.filter((n) => n.startsWith('Noter comme payé : ')).length).toBeGreaterThan(3);
  expect(L).not.toContain('Noter comme payé');
  expect(doubles(L)).toEqual([]);
  await vers(page, 'maison'); await page.setViewportSize({ width: 860, height: 900 }); // sur grand écran, la 3D n'a plus de liste
  await page.locator('#sc .rooms [data-room]').first().waitFor();
  expect(doubles(await noms(page))).toEqual([]);
  await page.setViewportSize(ECRAN.viewport);
  // les états des tâches ont quitté la 3D pour « Chantier » (audit passe 5, NO8)
  await vers(page, 'chantier');
  await page.locator('button.t4e').first().waitFor();
  L = await noms(page);
  expect(L.filter((n) => /^État : /.test(n)).length).toBeGreaterThan(1);
  expect(doubles(L)).toEqual([]);
  await vers(page, 'planning');
  await ouvrirTache(page, 't-ex7');
  await page.locator('[data-tpaydel]').first().waitFor();
  expect(doubles(await noms(page))).toEqual([]);
  expect(errs).toEqual([]);
});

test('Q62 : une dépense notée sur ordinateur solde le paiement prévu, au clavier', async ({ base, browser }) => {
  const page = await ouvrir(base, browser, 'proprietaire'), errs = erreurs(page);
  await page.locator('[data-depnew]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#dep-m')).toBeFocused();
  await page.locator('#dep-t').selectOption('t-elec', { force: true });
  await page.locator('#dep-m').focus();
  await page.keyboard.type('3 500,00');
  await page.keyboard.press('Enter');
  await expect(page.locator('.depm')).toContainText('C\'est « Solde » ?');
  expect((await tache(base, 't-elec')).s).toBe(1500); // rien n'est noté avant la réponse
  await expect(page.locator('[data-depsolde=p-solde]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#tmsg')).toContainText('Paiement soldé');
  await expect(page.locator('[data-depform]')).toHaveCount(0);
  await expect(page.locator('[data-depnew]')).toBeFocused();
  await expect.poll(async () => (await tache(base, 't-elec')).s).toBe(5000);
  const t = await tache(base, 't-elec');
  expect(t.pay).toHaveLength(2);
  expect(t.pay[1]).toMatchObject({ id: 'p-solde', n: 'Solde', m: 3500, d: '2027-02-01', pd: jour(0) });
  expect(errs).toEqual([]);
});

test('Q62 : « Non, autre dépense » ajoute une ligne ; un déjà payé sans détail n\'est pas perdu ; saisie gardée', async ({ base, browser }) => {
  const page = await ouvrir(base, browser, 'proprietaire');
  await page.click('[data-depnew]');
  await page.click('[data-depform] [type=submit]');
  await expect(page.locator('.depm')).toContainText('Indiquez le montant');
  await page.locator('#dep-t').selectOption('t-elec', { force: true });
  await page.fill('#dep-m', '3500');
  await page.click('[data-depform] [type=submit]');
  await page.click('[data-depsolde=""]');
  await expect.poll(async () => (await tache(base, 't-elec')).pay.length).toBe(3);
  expect((await tache(base, 't-elec')).pay[1].p).toBeFalsy();
  // t-demol : 2 000 € payés, sans détail des paiements
  await page.click('[data-depnew]');
  await page.locator('#dep-t').selectOption('t-demol', { force: true });
  await page.fill('#dep-m', '48,90');
  await page.fill('#dep-n', 'Sacs à gravats');
  // l'autre personne modifie la maison pendant la saisie
  await base.ecrire('coproprietaire', 'tasks', 't-peint', { ...(await tache(base, 't-peint')), b: 1300 });
  await page.waitForTimeout(1200);
  await expect(page.locator('#dep-m')).toHaveValue('48,90');
  await page.click('[data-depform] [type=submit]');
  await expect.poll(async () => (await tache(base, 't-demol')).s).toBe(2048.9);
  expect((await tache(base, 't-demol')).pay.map((x: any) => [x.n, x.m])).toEqual([['Déjà payé', 2000], ['Sacs à gravats', 48.9]]);
});

test('Q62 : l\'artisan note une dépense et un paiement, la base les accepte', async ({ base, browser }) => {
  await base.sql("update public.docs set data = data || jsonb_build_object('mb', $1::text) where id = 't-peint'", [COMPTES.artisan.id]); // confiée à lui (lot 4C)
  const page = await ouvrir(base, browser, 'artisan');
  await page.click('[data-depnew]');
  await expect(page.locator('#dep-f')).toHaveCount(0);
  await page.locator('#dep-t').selectOption('t-peint', { force: true });
  await page.fill('#dep-m', '60');
  await page.click('[data-depform] [type=submit]');
  await expect.poll(async () => (await tache(base, 't-peint')).s).toBe(60);
  await expect(page.locator('#undo')).toBeHidden();
  await expect(page.locator('#hundo')).toBeDisabled();
  // depuis la fiche : dépense, puis paiement prévu coché
  await vers(page, 'planning');
  await ouvrirTache(page, 't-elec');
  await expect(page.locator('[data-tpaytog="t-elec|p-acompte"]')).toBeDisabled();
  await page.click('[data-depnew]');
  await page.fill('#dep-m', '12,5');
  await page.click('[data-depform] [type=submit]');
  await expect.poll(async () => (await tache(base, 't-elec')).s).toBe(1512.5);
  page.once('dialog', (d) => d.accept());
  await page.click('[data-tpaytog="t-elec|p-solde"]');
  await expect.poll(async () => (await tache(base, 't-elec')).s).toBe(5012.5);
  expect(await tache(base, 't-elec')).toMatchObject({ b: 5000, d: '2026-12-14', a: 'Élec Exemple' });
  expect(base.requetes.filter((r: any) => r.statut >= 400)).toEqual([]);
});

test('Q62 : le lecteur ne note rien', async ({ base, browser }) => {
  const page = await ouvrir(base, browser, 'lecteur');
  await expect(page.locator('[data-depnew]')).toHaveCount(0);
  await expect(page.locator('.t4y [data-tpaytog]').first()).toBeDisabled();
  await page.evaluate(() => { const b = document.querySelector<HTMLButtonElement>('.t4y [data-tpaytog]')!; b.disabled = false; b.click(); });
  await page.waitForTimeout(800);
  expect((await tache(base, 't-elec')).s).toBe(1500);
});
