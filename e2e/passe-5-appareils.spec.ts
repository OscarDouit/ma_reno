import { devices, type Browser, type Page } from '@playwright/test';
import { test, expect, COMPTES, CONTENU, MAISON, type BaseSimulee, type Compte } from './base-simulee';
import { contraste, erreurs, tel as telephone, vers } from './outils';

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
  await expect(page.locator('#sheet :is(h2, .tt, .pro):visible, #pmais:visible, .app.colonne #tools [data-lvlmenu]:visible').first()).toBeVisible();
  return { ctx, page, errs };
}
/** Lien et destinataire d'un « M'envoyer… par e-mail ». */
async function courrier(page: Page, nom: string) {
  const u = new URL((await page.getByRole('link', { name: nom }).getAttribute('href'))!);
  return { a: decodeURIComponent(u.pathname), sujet: u.searchParams.get('subject'), lien: u.searchParams.get('body')!.split(' ').at(-1)! };
}

// ------------------------------------------------------------------ NT16
test('NT16 : au téléphone, le lien envoyé mène à ce qu\'on faisait', async ({ base, browser }) => {
  const { page, errs } = await ouvrir(base, browser, 'proprietaire', '#planning/tache/t-elec');
  await expect(page.locator('[data-lient]')).toBeVisible();
  const e = await courrier(page, 'M\'envoyer cette tâche par e-mail');
  expect(e.a).toBe(COMPTES.proprietaire.email); expect(e.sujet).toContain(ELEC.t);
  expect(e.lien).toBe(`http://localhost:4173${base.url}#planning/tache/t-elec`);
  await telephone.fermer(page); await telephone.travaux(page, 'planning');
  expect((await courrier(page, 'M\'envoyer le calendrier par e-mail')).lien).toContain('#planning');
  await telephone.onglet(page, 'budget');
  expect((await courrier(page, 'M\'envoyer le budget par e-mail')).lien).toContain('#budget');
  // un écran réservé au grand écran : le lien y mène, et l'adresse tient au rechargement
  await page.goto('/icon.svg'); await page.goto(base.url + '#plan/toiture');
  await expect(telephone.fiche(page)).toHaveText('Ceci se prépare sur un grand écran');
  const c = await courrier(page, 'M\'envoyer le lien par e-mail');
  expect(c.a).toBe(COMPTES.proprietaire.email); expect(c.lien).toBe(`http://localhost:4173${base.url}#plan/toiture`);
  await adresse(page).toBe('#plan/toiture');
  // le lien de la tâche, ouvert sur l'ordinateur
  const o = await ouvrir(base, browser, 'proprietaire', new URL(e.lien).hash, BUREAU);
  await expect(o.page.locator('#e-t')).toHaveValue(ELEC.t);
  expect([...errs, ...o.errs]).toEqual([]);
});
test('NT16 : pas de fausse promesse à qui ne modifie pas le planning', async ({ base, browser }) => {
  for (const compte of ['artisan', 'lecteur'] as Compte[]) {
    const { page } = await ouvrir(base, browser, compte, '#planning/tache/t-elec');
    await expect(page.locator('#sheet')).not.toContainText(/se (modifient|changent) sur tablette/);
    await expect(page.getByRole('link', { name: /^M'envoyer/ })).toHaveCount(0);
  }
  const { page } = await ouvrir(base, browser, 'maitre_oeuvre', '#planning/tache/t-elec');
  await expect(page.locator('.banner')).toContainText('Les dates se changent sur tablette ou ordinateur.');
});
test('NT16 : sur ordinateur, « Ouvrir sur mon téléphone » montre un code vers le même écran', async ({ base, browser }) => {
  const { ctx, page, errs } = await ouvrir(base, browser, 'proprietaire', '#planning/tache/t-elec', BUREAU);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  const montrer = async () => { await page.click('#hmenu'); await page.getByRole('menuitem', { name: 'Ouvrir sur mon téléphone' }).click(); await expect(page.locator('.vtel')).toBeVisible(); };
  const lien = async () => { await page.locator('[data-vcop]').click(); await expect(page.locator('[data-vdit]')).toHaveText('Lien copié.'); return page.evaluate(() => navigator.clipboard.readText()); };
  await montrer();
  const d = page.locator('.vtel');
  await expect(d).toContainText(`« ${ELEC.t} » s'y ouvre`);
  await expect(d).toContainText(COMPTES.proprietaire.email);
  await expect(d.locator('.pqrc svg')).toBeVisible();
  const l = await lien();
  expect(l).toBe(`http://localhost:4173${base.url}#planning/tache/t-elec`);
  for (const [width, height] of [[720, 450], [360, 225]]) {
    await page.setViewportSize({ width, height });
    expect(await d.evaluate((e) => e.getBoundingClientRect().right <= innerWidth && e.getBoundingClientRect().bottom <= innerHeight && e.scrollWidth <= e.clientWidth)).toBe(true);
  }
  await page.setViewportSize(BUREAU.viewport);
  await page.keyboard.press('Escape'); await expect(d).toHaveCount(0);
  await expect(page.locator('#e-t')).toHaveValue(ELEC.t); // Échap n'a fermé que la fenêtre
  // ce qui ne se prépare pas au téléphone mène à l'onglet
  await page.goto('/icon.svg'); await page.goto(base.url + '#planning/poses'); await expect(page.locator('#sheet h2').first()).toBeVisible();
  await montrer(); await expect(d).toContainText('« Calendrier » s\'y ouvre'); expect(await lien()).toMatch(/#planning$/);
  // au téléphone, la tâche s'ouvre
  const t = await ouvrir(base, browser, 'proprietaire', new URL(l).hash);
  await expect(telephone.fiche(t.page)).toHaveText(ELEC.t);
  expect([...errs, ...t.errs]).toEqual([]);
});
test('NT16 : sans maison en ligne, l\'ordinateur ne propose pas de code', async ({ page }) => {
  await page.goto('/?m=local'); await page.locator('.how').waitFor();
  await page.click('#hmenu'); await expect(page.locator('#hmpop')).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Ouvrir sur mon téléphone' })).toHaveCount(0);
});

// ------------------------------------------------------------------ NT17
test('NT17 : un point à reprendre garde son nom sur ordinateur', async ({ base, browser }) => {
  await tache(base, 't-rep', REPRISE);
  const { page, errs } = await ouvrir(base, browser, 'proprietaire', '#planning', BUREAU);
  await expect(page.locator('.gtr[data-task=t-rep] .grep')).toHaveText('À reprendre');
  await expect(page.locator('.gantt .grep')).toHaveCount(1);
  await page.locator('.gtr[data-task=t-rep]').click();
  await expect(page.locator('.t4fh .grep')).toHaveText('À reprendre');
  await vers(page, 'chantier');
  await expect(page.locator('.t4t', { has: page.locator('[data-task=t-rep]') }).locator('.grep')).toHaveText('À reprendre');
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
  await vers(page, 'plan');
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

// ------------------------------------------------------------------ NT18
test('NT18 : téléphone couché, le plan garde plus de la moitié de l\'écran', async ({ base, browser }) => {
  const { page, errs } = await ouvrir(base, browser, 'proprietaire', '#plan', COUCHE);
  // sans pièce choisie, le plan prend tout l'écran au-dessus des onglets
  { const s = (await page.locator('#stage').boundingBox())!, o = (await page.locator('#ptabs').boundingBox())!; expect(s.width).toBe(750); expect(s.height).toBeGreaterThan(200); expect(s.y + s.height).toBeLessThanOrEqual(o.y + 1); }
  const boite = (s: string) => page.locator(s).evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom, d: r.right }; });
  const verifier = async () => {
    const [s, c, o] = [await boite('#stage'), await boite('#sheet'), await boite('#ptabs')];
    expect(s.h, 'hauteur du plan').toBeGreaterThan(200); expect(s.w, 'largeur du plan').toBeGreaterThan(420);
    expect(c.x, 'carte à droite').toBeGreaterThanOrEqual(s.d - 1); expect(c.b).toBeLessThanOrEqual(o.y + 1); expect(s.b).toBeLessThanOrEqual(o.y + 1);
  };
  // une pièce touchée : sa fiche à droite, le plan reste
  await page.goto('/icon.svg'); await page.goto(base.url + '#plan/l1/r-sejour'); await expect(page.locator('.pcard h2')).toHaveText('Séjour');
  await verifier();
  for (const b of await page.locator('#ptabs button').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  // redressé : la carte repasse en bas
  await page.setViewportSize({ width: 390, height: 664 });
  await expect.poll(async () => (await boite('#sheet')).y).toBeGreaterThan(200);
  expect(errs).toEqual([]);
});

// ------------------------------------------------------------------ NT20
/** Ferme l'onglet comme si la visite datait d'il y a `heures`. */
async function quitter(page: Page, heures: number) {
  await expect(page.locator('#svst')).toHaveAttribute('data-st', 'ok');
  await page.goto('/icon.svg');
  await page.evaluate((h) => { for (const k of Object.keys(localStorage)) if (k.startsWith('mareno.visite.')) { const v = JSON.parse(localStorage.getItem(k)!); v.at = new Date(Date.now() - h * 36e5).toISOString(); localStorage.setItem(k, JSON.stringify(v)); } }, heures);
}
const rouvrir = async (page: Page, base: BaseSimulee, ou = '#chantier') => { await page.goto(base.url + ou); await expect(page.locator('#sheet :is(h2, .tt, .pro):visible, .app.colonne #tools [data-lvlmenu]:visible').first()).toBeVisible(); };
const nouv = (page: Page) => page.locator('.nouv [role=listitem]');

test('NT20 : le propriétaire retrouve ce que les autres ont changé, et chaque ligne mène à sa tâche', async ({ base, browser }) => {
  const { page, errs } = await ouvrir(base, browser, 'proprietaire', '#chantier');
  await page.waitForTimeout(800);
  await expect(page.locator('.nouv')).toHaveCount(0); // première visite
  await quitter(page, 26);
  await tache(base, 't-elec', { ...ELEC, d: '2027-01-11', pics: [{ id: 'x1', d: '2026-12-23' }, { id: 'x2', d: '2026-12-23' }] }, 'coproprietaire');
  await tache(base, 't-peint', { ...PEINT, st: 'doing' }, 'maitre_oeuvre');
  await tache(base, 't-rep', REPRISE, 'coproprietaire');
  await tache(base, 't-neuve', { t: 'Carrelage', d: '2027-04-01' }, 'coproprietaire');
  await tache(base, 't-demol', { ...DEMOL, w: 3 }); // lui-même, depuis l'ordinateur
  await rouvrir(page, base);
  await expect(page.locator('.nouv h3')).toContainText('Depuis votre dernière visite');
  await expect(page.locator('.nouv h3 small')).toHaveText(/hier|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche/);
  await expect(nouv(page)).toHaveCount(3);
  await page.getByRole('button', { name: 'Voir la suite (1)' }).tap();
  await expect(nouv(page)).toHaveCount(4);
  await expect(page.locator('.nouv')).toContainText('nouvelle date : 11 janvier · 2 photos ajoutées');
  await expect(page.locator('.nouv')).toContainText('commencée');
  await expect(page.locator('.nouv')).toContainText('nouveau point à reprendre');
  await expect(page.locator('.nouv')).not.toContainText(DEMOL.t);
  expect(await page.evaluate(contraste)).toEqual([]);
  // ouverte, donc lue ; les autres restent
  await page.locator('.nouvl[data-id=t-elec]').tap();
  await expect(telephone.fiche(page)).toHaveText(ELEC.t);
  await telephone.fermer(page);
  await expect(nouv(page)).toHaveCount(3);
  // une nouvelle tâche cochée ici est connue ; l'état qu'on change ici n'est pas une nouveauté
  await page.locator('[data-pchk=t-rep]').first().tap();
  await expect(nouv(page)).toHaveCount(2);
  // une courte absence n'efface pas les autres
  await quitter(page, 0.1); await rouvrir(page, base);
  await expect(nouv(page)).toHaveCount(2);
  await page.getByRole('button', { name: 'C\'est vu' }).tap();
  await expect(page.locator('.nouv')).toHaveCount(0);
  await quitter(page, 5); await rouvrir(page, base); await page.waitForTimeout(1000);
  await expect(page.locator('.nouv')).toHaveCount(0);
  expect(errs.filter((e) => !/status of 400/.test(e))).toEqual([]); // les fichiers des deux photos fictives n'existent pas
});
test('NT20 : l\'artisan apprend qu\'une tâche lui est confiée, pas ce qui concerne les autres', async ({ base, browser }) => {
  const { page, errs } = await ouvrir(base, browser, 'artisan', '#chantier');
  await page.waitForTimeout(800);
  await quitter(page, 50);
  await tache(base, 't-peint', { ...PEINT, mb: COMPTES.artisan.id });
  await tache(base, 't-demol', { ...DEMOL, w: 4 });
  await rouvrir(page, base);
  await expect(nouv(page)).toHaveCount(1);
  await expect(nouv(page)).toContainText('vous est confiée');
  expect(await page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('mareno.visite.')).map(([, v]) => v).join())).not.toMatch(/Peinture|1200|Acompte/);
  expect(errs).toEqual([]);
});
test('NT20 : les nouvelles se voient aussi sur l\'ordinateur', async ({ base, browser }) => {
  const { page, errs } = await ouvrir(base, browser, 'proprietaire', '#chantier', BUREAU);
  await page.waitForTimeout(800);
  await quitter(page, 26);
  await tache(base, 't-peint', { ...PEINT, st: 'done' }, 'coproprietaire');
  await rouvrir(page, base);
  await expect(nouv(page)).toHaveText(/Peinture\s*terminée/);
  await page.locator('.nouvl').click();
  await expect(page.locator('#e-t')).toHaveValue(PEINT.t);
  await page.goBack();
  await expect(page.locator('#sc .t4')).toBeVisible(); await expect(page.locator('.nouv')).toHaveCount(0);
  expect(errs).toEqual([]);
});
