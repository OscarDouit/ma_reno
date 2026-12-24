import { devices, type Browser, type Page } from '@playwright/test';
import { test, expect, COMPTES, CONTENU, MAISON, type BaseSimulee, type Compte } from './base-simulee';
import { erreurs, exemple } from './outils';

// Audit de la navigation (passe 5), étape 3, lot 3B : retrouver ses tâches et ses dépenses au téléphone (NT4, NT6, NT10, NT13, NT14).

const { defaultBrowserType: _, ...TEL } = devices['iPhone 13'];
const onglet = (page: Page, t: string) => page.locator(`#ptabs [data-ptab=${t}]`).tap();
const titre = (page: Page) => page.locator('#sheet h2').first();
const noms = (page: Page, dans: string) => page.locator(`${dans} .ptb b`).allTextContents();
const PHOTO = { name: 'ticket.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') };
/** Jour à n jours d'aujourd'hui. */
const jour = (n: number) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
const [DEMOL, ELEC, PEINT] = CONTENU.tasks;
const tache = (base: BaseSimulee, id: string, t: object) => base.ecrire('proprietaire', 'tasks', id, { id, lot: 'autre', rooms: [], w: 1, b: 0, s: 0, st: 'todo', a: '', ...t });

async function ouvrir(base: BaseSimulee, browser: Browser, compte: Compte, ou = '') {
  const page = await (await base.contexte(browser, compte, TEL)).newPage(), errs = erreurs(page);
  await page.goto(base.url + ou);
  await expect(page.locator('#bname')).toHaveText(MAISON.nom);
  await expect(titre(page)).toBeVisible();
  return { page, errs };
}
/** La maison de l'audit : 19 tâches, dont une seule confiée à l'artisan, loin dans la liste. */
async function chantier19(base: BaseSimulee) {
  await tache(base, 't-elec', { ...ELEC, mb: undefined });
  for (let i = 0; i < 15; i++) await tache(base, 't-x' + i, { t: 'Travaux ' + (i + 1), d: jour(-20 + 5 * i), st: i < 3 ? 'doing' : 'todo', w: 8 });
  await tache(base, 't-esc', { t: 'Escalier', d: jour(40), w: 2, b: 3000, mb: COMPTES.artisan.id });
}
/** 34 dépenses payées sur la peinture, une par semaine. */
const depenses34 = (base: BaseSimulee) => {
  const pay = Array.from({ length: 34 }, (_, i) => ({ id: 'q' + i, n: 'Achat ' + (i + 1), m: 10 + i, d: jour(-7 * i), p: true, pd: jour(-7 * i) }));
  return tache(base, 't-peint', { ...PEINT, pay, s: pay.reduce((a, x) => a + x.m, 0) });
};

// ------------------------------------------------------------------ NT4
test('NT4 : l\'artisan voit ses tâches d\'abord, le reste du chantier est replié', async ({ base, browser }) => {
  await chantier19(base);
  const { page, errs } = await ouvrir(base, browser, 'artisan');
  await expect(page.locator('#sheet h3').first()).toHaveText('Vos tâches (1)');
  const l = page.locator('.pvos .ptb[data-id=t-esc]');
  await expect(l).toBeInViewport({ ratio: 1 });
  const reste = page.locator('.preste');
  await expect(reste.locator('summary')).toHaveText('Le reste du chantier (17)');
  await expect(reste.locator('.ptr').first()).toBeHidden();
  await reste.locator('summary').tap();
  await expect(reste.locator('.ptb[data-id=t-x0]')).toBeVisible();
  // cocher chez les autres ne referme pas la partie dépliée
  await reste.locator('[data-pchk=t-x0]').tap();
  await expect.poll(async () => (await base.doc('tasks', 't-x0'))!.st).toBe('done');
  await expect(reste.locator('summary')).toHaveText('Le reste du chantier (16)');
  await expect(reste.locator('.ptb[data-id=t-x1]')).toBeVisible();

  await onglet(page, 'taches');
  await expect(page.getByRole('button', { name: 'Les miennes (1)' })).toHaveAttribute('aria-pressed', 'true');
  expect(await noms(page, '#sheet')).toEqual(['Escalier']);
  await page.getByRole('button', { name: 'Toutes (19)' }).tap();
  await expect(page.locator('#sheet .ptb')).toHaveCount(19);
  await expect(page.locator('#sheet .ptb', { hasText: 'Pour vous' })).toHaveCount(1);
  // le choix tient au retour d'une fiche
  await page.locator('.ptb[data-id=t-x5]').tap();
  await page.locator('.crumb button').tap();
  await expect(page.locator('#sheet .ptb')).toHaveCount(19);
  expect(errs).toEqual([]);
});

test('NT4 : rien de confié, l\'artisan le lit dès l\'accueil et voit tout le chantier', async ({ base, browser }) => {
  await tache(base, 't-elec', { ...ELEC, mb: undefined });
  const { page, errs } = await ouvrir(base, browser, 'artisan');
  await expect(page.locator('#sheet')).toContainText('Aucune tâche ne vous est confiée pour l\'instant.');
  await expect(page.locator('.preste,.pvos')).toHaveCount(0);
  await expect(page.locator('.ptb[data-id=t-peint]')).toBeVisible();
  await onglet(page, 'taches');
  await expect(page.locator('#sheet .ptb')).toHaveCount(3);
  await expect(page.locator('[data-pfil]')).toHaveCount(0);
  // confiée pendant qu'il regarde
  await onglet(page, 'chantier');
  await tache(base, 't-peint', { ...PEINT, mb: COMPTES.artisan.id });
  await expect(page.locator('.pvos .ptb')).toHaveText(/Peinture/);
  await expect(page.locator('#sheet')).not.toContainText('Aucune tâche ne vous est confiée');
  expect(errs).toEqual([]);
});

for (const compte of ['proprietaire', 'coproprietaire', 'maitre_oeuvre', 'lecteur'] as Compte[]) {
  test(`NT4 : rien ne change pour les autres rôles (${compte})`, async ({ base, browser }) => {
    const { page } = await ouvrir(base, browser, compte);
    await expect(page.locator('#sheet .ptb').first()).toBeVisible();
    await expect(page.locator('.pvos,.preste')).toHaveCount(0);
    await expect(page.locator('#sheet')).not.toContainText(/confiée|Pour\u00a0?vous/);
    await onglet(page, 'taches');
    await expect(page.locator('#sheet .ptb')).toHaveCount(3);
    await expect(page.locator('[data-pfil]')).toHaveCount(0);
  });
}

// ------------------------------------------------------------------ NT6
test('NT6 : toutes les dépenses se retrouvent, par mois, et la fiche rend la même place', async ({ base, browser }) => {
  await depenses34(base);
  const { page, errs } = await ouvrir(base, browser, 'proprietaire', '#depenses');
  const L = page.locator('.pdl [data-pgo=ppay]');
  await expect(L).toHaveCount(30);
  await expect(page.locator('#sheet h3').last()).toHaveText('Dépenses notées (35)'); // avec l'acompte de l'électricité
  const mois = await page.locator('#sheet h4').allTextContents();
  expect(mois.length).toBeGreaterThan(5);
  expect(new Set(mois).size).toBe(mois.length);
  await page.getByRole('button', { name: 'Voir les 5 plus anciennes' }).tap();
  await expect(L).toHaveCount(35);
  await expect(page.locator('[data-ptout]')).toHaveCount(0);
  await expect(L.nth(30)).toBeFocused();
  // la plus ancienne s'ouvre, puis on revient à la même hauteur
  await L.last().scrollIntoViewIfNeeded();
  const y = await page.locator('#sheet').evaluate((e) => e.scrollTop);
  await L.last().tap();
  await expect(titre(page)).toHaveText('Achat 34');
  await expect(page.locator('.pmont')).toHaveText('43 €');
  expect(new URL(page.url()).hash).toBe('#depenses/t-peint/q33');
  await page.locator('#homeb').tap();
  await expect(L).toHaveCount(35);
  await expect.poll(async () => Math.abs((await page.locator('#sheet').evaluate((e) => e.scrollTop)) - y)).toBeLessThan(3);
  // la fiche de la tâche aussi
  await page.goto(base.url + '#planning/tache/t-peint');
  await expect(L).toHaveCount(8);
  await page.getByRole('button', { name: 'Voir les 26 plus anciennes' }).tap();
  await expect(L).toHaveCount(34);
  expect(errs).toEqual([]);
});

test('NT6 : le propriétaire corrige une dépense, joint le ticket, le revoit, annule', async ({ base, browser }) => {
  const { page, errs } = await ouvrir(base, browser, 'proprietaire', '#depenses');
  await page.locator('[data-pgo=ppay][data-m=p-acompte]').tap();
  await expect(titre(page)).toHaveText('Acompte');
  await expect(page.locator('#sheet')).toContainText('Aucun ticket');
  await page.locator('.pcorr summary').tap();
  const f = page.locator('[data-ppform]');
  await expect(f.locator('[name=m]')).toHaveValue('1500');
  await f.locator('[name=m]').fill('zéro'); await f.locator('[type=submit]').tap();
  await expect(f.locator('.gmsg')).toHaveText('Indiquez le montant.');
  await f.locator('[name=m]').fill('1 620,50');
  await f.locator('[name=m]').blur();
  // quelqu'un change le libellé pendant que l'appareil photo est ouvert : sa modification reste, la saisie et la photo aussi
  const choix = page.waitForEvent('filechooser');
  await f.locator('.pfile').tap();
  const ouvert = await choix;
  await tache(base, 't-elec', { ...ELEC, pay: [{ ...ELEC.pay[0], n: 'Acompte signé' }, ELEC.pay[1]] });
  await expect(titre(page)).toHaveText('Acompte signé');
  await ouvert.setFiles(PHOTO);
  await expect(f.locator('.pfile small')).toHaveText('✓ ticket.png');
  await expect(f.locator('[name=m]')).toHaveValue('1 620,50');
  await f.locator('[type=submit]').tap();
  await expect(page.locator('.pmont')).toHaveText('1 620,50 €');
  await expect(page.locator('.pcorr')).not.toHaveAttribute('open');
  await expect(page.locator('.ptick .ppic')).toHaveCount(1);
  await expect.poll(async () => (await base.doc('tasks', 't-elec'))!.pay[0].f?.length).toBe(1);
  const t = (await base.doc('tasks', 't-elec'))!;
  expect(t.pay[0]).toMatchObject({ id: 'p-acompte', n: 'Acompte signé', m: 1620.5, p: true, pd: '2026-12-01' });
  expect(t.s).toBe(1620.5);
  expect(t.pay[1]).toEqual(ELEC.pay[1]);
  // le ticket se revoit
  const [vu] = await Promise.all([page.waitForEvent('popup'), page.locator('.ptick .ppic').tap()]);
  await vu.close();
  // de la dépense à sa tâche, et retour
  await page.locator('.pli[data-pgo=ptask]').tap();
  await expect(titre(page)).toHaveText('Électricité du séjour');
  await page.locator('#homeb').tap();
  await expect(page.locator('.pmont')).toBeVisible();
  // rechargée, la fiche reste
  await page.reload();
  await expect(titre(page)).toHaveText('Acompte signé');
  expect(errs).toEqual([]);
});

test('NT6 : supprimer une dépense, puis annuler', async ({ base, browser }) => {
  const { page, errs } = await ouvrir(base, browser, 'proprietaire', '#depenses');
  await page.locator('[data-pgo=ppay][data-m=p-acompte]').tap();
  await page.locator('.pcorr summary').tap();
  await page.locator('[data-ppdel]').tap();
  await expect(titre(page)).toHaveText('Dépenses');
  await expect.poll(async () => (await base.doc('tasks', 't-elec'))!.pay.length).toBe(1);
  expect((await base.doc('tasks', 't-elec'))!.s).toBe(0);
  await page.locator('#undo').tap();
  await expect.poll(async () => (await base.doc('tasks', 't-elec'))!.s).toBe(1500);
  await expect(page.locator('[data-pgo=ppay][data-m=p-acompte]')).toBeVisible();
  // le geste retour ne rouvre pas une fiche disparue
  await expect(page.locator('#homeb')).toHaveAccessibleName('Mes maisons');
  expect(errs).toEqual([]);
});

for (const compte of ['artisan', 'maitre_oeuvre', 'lecteur'] as Compte[]) {
  test(`NT6 : une dépense notée se lit sans se modifier (${compte})`, async ({ base, browser }) => {
    const { page, errs } = await ouvrir(base, browser, compte, '#depenses');
    await page.locator('[data-pgo=ppay][data-m=p-acompte]').tap();
    await expect(titre(page)).toHaveText('Acompte');
    await expect(page.locator('.pmont')).toHaveText('1 500 €');
    await expect(page.locator('.pcorr,[data-ppform],[data-ppdel]')).toHaveCount(0);
    await expect(page.locator('#sheet').getByText('Seul le propriétaire peut corriger')).toHaveCount(compte === 'artisan' ? 1 : 0);
    expect(errs).toEqual([]);
  });
}

test('NT6 : l\'artisan n\'ouvre pas la dépense d\'une tâche qui n\'est pas la sienne, même par son adresse', async ({ base, browser }) => {
  await tache(base, 't-peint', { ...PEINT, pay: [{ id: 'q1', n: 'Acompte peinture', m: 777, d: jour(-9), p: true, pd: jour(-9) }], s: 777 });
  const { page, errs } = await ouvrir(base, browser, 'artisan', '#depenses/t-peint/q1');
  await expect(titre(page)).toHaveText('Vos montants');
  await expect(page.locator('#toast')).toContainText('Cette dépense n\'existe plus');
  await expect(page.locator('body')).not.toContainText('777');
  expect(errs).toEqual([]);
});

test('NT6 : un paiement en retard s\'ouvre et se solde depuis sa fiche', async ({ base, browser }) => {
  await tache(base, 't-elec', { ...ELEC, pay: [ELEC.pay[0], { ...ELEC.pay[1], d: jour(-3) }] });
  const { page, errs } = await ouvrir(base, browser, 'artisan', '#depenses');
  await page.locator('.pdeps.late [data-pgo=ppay]').tap();
  await expect(titre(page)).toHaveText('Solde');
  await expect(page.locator('#sheet')).toContainText('en retard');
  await page.locator('[data-ppaid]').tap();
  await expect.poll(async () => (await base.doc('tasks', 't-elec'))!.s).toBe(5000);
  await expect(page.locator('#sheet')).toContainText('Payé le');
  expect(errs).toEqual([]);
});

// ------------------------------------------------------------------ NT10
test('NT10 : d\'une tâche au plan de sa pièce, et de la pièce à ses tâches', async ({ base, browser }) => {
  await tache(base, 't-peint', { ...PEINT, rooms: ['r-sejour'] });
  const { page, errs } = await ouvrir(base, browser, 'proprietaire', '#planning/tache/t-elec');
  await page.locator('.ppieces').getByRole('button', { name: 'Cuisine' }).tap();
  await expect(titre(page)).toHaveText('Cuisine');
  // l'électricien arrive sur le calque Électricité ; l'adresse se relit
  expect(new URL(page.url()).hash).toBe('#plan/l1/electricite/r-cuisine');
  await expect(page.locator('#plan')).toBeVisible();
  await page.reload();
  await expect(titre(page)).toHaveText('Cuisine');
  await page.locator('#homeb').tap();
  await expect(titre(page)).toHaveText('Électricité du séjour');
  await page.locator('.ppieces').getByRole('button', { name: 'Séjour' }).tap();
  await expect(page.locator('.ptici')).toHaveText('3 tâches ici');
  expect(await noms(page, '.pcard')).toEqual(['Électricité du séjour', 'Peinture', 'Démolition des cloisons']);
  await page.locator('.pcard .ptb[data-id=t-peint]').tap();
  await expect(titre(page)).toHaveText('Peinture');
  await expect(page.locator('.crumb button')).toHaveText('Séjour');
  await page.locator('.crumb button').tap();
  await expect(titre(page)).toHaveText('Séjour');
  // une peinture ouvre le plan simple
  await page.locator('.pcard .ptb[data-id=t-peint]').tap();
  await page.locator('.ppieces').getByRole('button', { name: 'Séjour' }).tap();
  await expect(titre(page)).toHaveText('Séjour');
  expect(errs).toEqual([]);
});

// ------------------------------------------------------------------ NT13
for (const compte of ['proprietaire', 'maitre_oeuvre', 'artisan', 'lecteur'] as Compte[]) {
  test(`NT13 : une tâche qui devait commencer se dit, et se commence d'un appui (${compte})`, async ({ base, browser }) => {
    await tache(base, 't-elec', { ...ELEC, d: jour(-10) });
    const { page, errs } = await ouvrir(base, browser, compte);
    const l = page.locator('.ptr', { has: page.locator('[data-id=t-elec]') });
    await expect(l).toContainText('devait commencer le');
    if (compte !== 'artisan') {
      await expect(page.locator('#sheet h3', { hasText: 'Devait commencer (1)' })).toBeVisible();
      await expect(page.locator('#sheet')).not.toContainText('Aucune tâche en cours');
      await expect(page.locator('#sheet h3', { hasText: 'À venir' })).toBeVisible(); // la peinture, plus tard
    }
    await expect(page.locator('[data-pcomm]')).toHaveCount(compte === 'lecteur' ? 0 : 1);
    if (compte === 'lecteur') return;
    await l.getByRole('button', { name: /^C'est commencé/ }).tap();
    await expect.poll(async () => (await base.doc('tasks', 't-elec'))!.st).toBe('doing');
    await expect(l).toContainText('fin prévue');
    await expect(page.locator('[data-pcomm]')).toHaveCount(0);
    if (compte !== 'artisan') await expect(page.locator('#sheet h3', { hasText: 'En cours (1)' })).toBeVisible();
    expect((await base.doc('tasks', 't-elec'))!.b).toBe(5000);
    expect(errs).toEqual([]);
  });
}

test('NT13 : sans date, ou prévue plus tard, une tâche n\'est pas dite en retard de début', async ({ base, browser }) => {
  await tache(base, 't-elec', { ...ELEC, d: jour(5) });
  await tache(base, 't-peint', { ...PEINT, d: '' });
  await tache(base, 't-jour', { t: 'Cloison', d: jour(0) });
  const { page } = await ouvrir(base, browser, 'proprietaire');
  await expect(page.locator('#sheet')).not.toContainText('Devait commencer');
  await expect(page.locator('.ptr', { hasText: 'Cloison' })).toContainText("commence aujourd'hui");
  await expect(page.locator('[data-pcomm]')).toHaveCount(1);
});

// ------------------------------------------------------------------ NT14
test('NT14 : les retards de « Mes maisons » mènent aux paiements et aux tâches', async ({ base, browser }) => {
  await tache(base, 't-elec', { ...ELEC, d: jour(-60), pay: [ELEC.pay[0], { ...ELEC.pay[1], d: jour(-3) }] });
  const { page, errs } = await ouvrir(base, browser, 'proprietaire');
  await page.goto('/');
  await page.getByRole('button', { name: /1.paiement en retard/ }).tap();
  await expect(titre(page)).toHaveText('Dépenses');
  await expect(page.locator('.pdeps.late [data-pgo=ppay]')).toBeInViewport({ ratio: 1 });
  await page.goto('/');
  await page.getByRole('button', { name: /1.tâche en retard/ }).tap();
  await expect(titre(page)).toHaveText('Tâches');
  await expect(page.locator('.ptr:has(.late) [data-id=t-elec]')).toBeVisible();
  expect(errs).toEqual([]);
});

test('NT14 : l\'artisan arrive sur une liste qui montre la tâche en retard, même celle d\'un autre', async ({ base, browser }) => {
  await tache(base, 't-peint', { ...PEINT, d: jour(-60) });
  await tache(base, 't-elec', { ...ELEC, d: jour(5) });
  const { page } = await ouvrir(base, browser, 'artisan');
  await page.goto('/');
  await page.getByRole('button', { name: /1.tâche en retard/ }).tap();
  await expect(page.locator('.ptr:has(.late) [data-id=t-peint]')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Toutes/ })).toHaveAttribute('aria-pressed', 'true');
});

test('NT14 : sur ordinateur, le retard de paiement ouvre le budget', async ({ base, browser }) => {
  await tache(base, 't-elec', { ...ELEC, pay: [ELEC.pay[0], { ...ELEC.pay[1], d: jour(-3) }] });
  const page = await (await base.contexte(browser, 'proprietaire')).newPage();
  await page.goto(base.url); await expect(page.locator('#bname')).toHaveText(MAISON.nom);
  await page.goto('/');
  await page.getByRole('button', { name: /1.paiement en retard/ }).click();
  await expect(page.locator('header nav [aria-current=true]')).toHaveText('Budget');
});

test('NT14 : sans plan mais avec des tâches, « Continuer » et non « Commencer le plan »', async ({ base, browser }) => {
  for (const id of ['r-sejour', 'r-cuisine', 'r-chambre']) await base.ecrire('proprietaire', 'rooms', id, null);
  const { page } = await ouvrir(base, browser, 'proprietaire');
  await page.goto('/');
  await expect(page.locator('.hgo [data-open]').first()).toHaveText('Continuer');
  for (const t of CONTENU.tasks) await base.ecrire('proprietaire', 'tasks', t.id, null);
  await page.reload();
  await expect(page.locator('.hgo [data-open]').first()).toHaveText('Commencer le plan');
});

test('l\'exemple au téléphone : une dépense s\'ouvre et mène à sa tâche', async ({ browser }) => {
  const page = await (await browser.newContext(TEL)).newPage(), errs = erreurs(page);
  await exemple(page);
  await onglet(page, 'depenses');
  await page.locator('.pdl [data-pgo=ppay]').first().tap();
  await expect(page.locator('.pmont')).toBeVisible();
  await page.locator('.pli[data-pgo=ptask]').tap();
  await expect(page.locator('.pseg')).toBeVisible();
  expect(errs).toEqual([]);
});

test('la page d\'administration, chargée à part, liste et invite toujours', async ({ base, browser }) => {
  const page = await (await base.contexte(browser, 'proprietaire')).newPage(), errs = erreurs(page), envois: unknown[] = [];
  await page.route('**/api/invite*', async (route) => {
    const r = route.request();
    if (r.method() === 'POST') { envois.push(r.postDataJSON()); return route.fulfill({ json: {} }); }
    return route.fulfill({ json: { admin: true, me: 'x', users: [{ id: 'u1', email: 'nouveau@exemple.fr', name: '', admin: false, status: 'invited', invited_at: '2026-12-01T10:00:00Z', last_sign_in_at: null, houses: 0, shared: 0 }] } });
  });
  await page.goto('/?admin');
  await expect(page.locator('.urow')).toContainText('nouveau@exemple.fr');
  await page.fill('.hinv [name=email]', 'autre@exemple.fr'); await page.click('.hinv [type=submit]');
  await expect(page.locator('.hadm .imsg').first()).toHaveText('Invitation envoyée à autre@exemple.fr.');
  expect(envois).toEqual([{ email: 'autre@exemple.fr' }]);
  expect(errs).toEqual([]);
});
