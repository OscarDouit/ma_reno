import { devices, type Browser, type Page } from '@playwright/test';
import { test, expect, CONTENU, MAISON, BaseSimulee, type Compte } from './base-simulee';
import { erreurs, exemple } from './outils';

// Lot 3D des correctifs de la passe 4 : photo tout de suite, « C'est où ? », « À reprendre », photo gardée hors ligne (Q45) ;
// calques Pièces, Électricité et Plomberie au téléphone (Q46).

const { defaultBrowserType: _, ...TEL } = devices['Pixel 7'];
const PHOTO = { name: 'chantier.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') };
const titre = (page: Page) => page.locator('#sheet h2').first();
const meta = async (base: BaseSimulee) => (await base.doc('meta', 'house')) as any;
const envois = (base: BaseSimulee) => base.requetes.filter((r) => r.methode === 'POST' && r.chemin.startsWith('/storage/') && r.statut === 200).map((r) => r.chemin.split('/').pop());

async function ouvrir(base: BaseSimulee, browser: Browser, compte: Compte = 'proprietaire') {
  const page = await (await base.contexte(browser, compte, TEL)).newPage();
  await page.goto(base.url);
  await expect(page.locator('.pgest')).toBeVisible();
  return page;
}
/** Appuie et donne la photo : l'appareil doit s'ouvrir dès l'appui. */
async function photographier(page: Page, bouton = '.pgest [data-pact=photo]') {
  const [choix] = await Promise.all([page.waitForEvent('filechooser', { timeout: 3000 }), page.locator(bouton).tap()]);
  await choix.setFiles(PHOTO);
}
const horsLigne = async (page: Page) => { await page.evaluate(() => navigator.serviceWorker.ready.then(() => 0)); };

test('Q45 : « Photo » ouvre l\'appareil, demande « C\'est où ? », et la photo rejoint la tâche choisie', async ({ base, browser }) => {
  const page = await ouvrir(base, browser), errs = erreurs(page);
  await photographier(page);
  await expect(titre(page)).toHaveText("C'est où ?");
  await expect(page.locator('.pouh img')).toHaveAttribute('src', /^blob:/);
  await page.locator('[data-pout=t-elec]').tap();
  await expect(titre(page)).toHaveText('Électricité du séjour');
  await expect(page.locator('.ppics .ppic')).toHaveCount(1);
  await expect.poll(async () => (await base.doc('tasks', 't-elec'))!.pics?.length).toBe(1);
  await expect.poll(async () => (await meta(base)).ranger).toEqual([]);
  const id = (await base.doc('tasks', 't-elec'))!.pics[0].id;
  await expect.poll(() => envois(base)).toEqual([id]);
  // le reste de la maison n'a pas bougé, et le geste retour ne repose pas la question
  expect(await meta(base)).toMatchObject({ name: MAISON.nom, env: 30000 });
  await page.goBack();
  await expect(titre(page)).toHaveText("Sur le chantier aujourd'hui");
  await expect(page.locator('.ptri')).toHaveCount(0);
  expect(errs).toEqual([]);
});

const finDuRetour = (page: Page) => page.waitForFunction(() => history.state?.tel?.v?.k !== 'pou');

test('Q45 : photo sans tâche et sans réseau, page rechargée, réseau rétabli : elle est envoyée', async ({ browser }) => {
  const base = await BaseSimulee.creer({ contenu: { ...CONTENU, tasks: [] } });
  try {
    const page = await ouvrir(base, browser);
    await horsLigne(page);
    await base.couper();
    await photographier(page);
    await expect(titre(page)).toHaveText("C'est où ?");
    await expect(page.locator('[data-pout]')).toHaveCount(0);
    await page.getByRole('button', { name: 'Plus tard' }).tap();
    await expect(page.locator('.pattn')).toContainText('Une photo est gardée sur ce téléphone');
    // l'écran de la photo quitte l'historique (retour.ts) : recharger pendant ce retour en arrière annulerait le rechargement
    await finDuRetour(page);
    await page.reload();
    await expect(page.locator('.ptri')).toContainText('1 photo à ranger');
    await expect(page.locator('.pattn')).toBeVisible();
    await page.locator('.ptri').tap();
    await expect(page.locator('.pouh img')).toHaveAttribute('src', /^blob:/);
    expect(envois(base)).toEqual([]);
    await base.retablir();
    await expect.poll(async () => (await meta(base)).ranger?.length, { timeout: 40_000 }).toBe(1);
    const id = (await meta(base)).ranger[0].id;
    await expect.poll(() => envois(base), { timeout: 40_000 }).toEqual([id]);
    await page.getByRole('button', { name: 'Plus tard' }).tap();
    await expect(page.locator('.pattn')).toHaveCount(0);
    await finDuRetour(page);
    // une fois partie, elle ne repart pas à l'ouverture suivante
    await page.reload();
    await expect(page.locator('.ptri')).toBeVisible();
    await page.waitForTimeout(1500);
    expect(envois(base)).toEqual([id]);
    expect(base.nonPrevues).toEqual([]);
    // l'autre personne la voit, sur un autre appareil
    const autre = await ouvrir(base, browser, 'coproprietaire');
    await autre.locator('.ptri').tap();
    await expect(autre.locator('.pouh img')).toHaveAttribute('src', /^blob:/);
  } finally { await base.fermer(); }
});

test('Q45 : photo hors ligne dans une tâche : miniature « en attente », puis envoyée', async ({ base, browser }) => {
  const page = await ouvrir(base, browser);
  await horsLigne(page);
  await page.locator('[data-pgo=ptask][data-id=t-elec]').tap();
  await base.couper();
  await photographier(page, '.ppadd');
  await expect(page.locator('.ppic.att img')).toHaveAttribute('src', /^blob:/);
  await expect(titre(page)).toHaveText('Électricité du séjour');
  await base.retablir();
  await expect.poll(() => envois(base).length, { timeout: 40_000 }).toBe(1);
  await expect(page.locator('.ppic')).toHaveCount(1);
  await expect(page.locator('.ppic.att')).toHaveCount(0);
  await expect.poll(async () => (await base.doc('tasks', 't-elec'))!.pics?.[0].id).toBe(envois(base)[0]);
});

test('Q45 : réponse du serveur perdue ou erreur 500 : la photo est renvoyée, sans doublon', async ({ base, browser }) => {
  const page = await ouvrir(base, browser);
  let n = 0;
  base.panne = (r) => (r.methode === 'POST' && r.chemin.startsWith('/storage/') && ++n === 1 ? 500 : undefined);
  await photographier(page);
  await page.getByRole('button', { name: 'Plus tard' }).tap();
  await expect(page.locator('.pattn')).toBeVisible();
  // le fichier est en fait déjà arrivé : le second envoi est refusé comme doublon, et c'est très bien
  await expect.poll(async () => (await meta(base)).ranger?.length).toBe(1);
  const id = (await meta(base)).ranger[0].id;
  await base.sql(`insert into storage.objects (bucket_id, name) values ('assets', $1)`, [MAISON.id + '/' + id]);
  await page.reload();
  await expect.poll(() => n).toBe(2);
  await expect(page.locator('.pattn')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.ptri')).toBeVisible();
  await page.waitForTimeout(1000);
  expect(n).toBe(2);
});

test('Q45 : une pièce plutôt qu\'une tâche, « Annuler », puis « Supprimer la photo »', async ({ base, browser }) => {
  const page = await ouvrir(base, browser);
  await photographier(page);
  await page.locator('[data-poup=r-chambre]').tap();
  await expect.poll(async () => (await base.doc('rooms', 'r-chambre'))!.pics?.length).toBe(1);
  await expect(page.locator('.ptri')).toHaveCount(0);
  // annuler remet la photo « à ranger », sans la perdre
  await page.locator('#undo').tap();
  await expect(page.locator('.ptri')).toContainText('1 photo à ranger');
  await page.locator('.ptri').tap();
  await page.locator('[data-poup=r-chambre]').tap();
  await page.locator('#ptabs [data-ptab=plan]').tap();
  await page.locator('#plan [data-room=r-chambre]').first().tap();
  await expect(page.locator('.pcard .ppic')).toHaveCount(1);
  await expect(page.locator('#toast')).not.toHaveClass(/on/, { timeout: 15_000 }); // le message couvre un instant le bouton
  await photographier(page, '.pcard .ppadd');
  await expect(page.locator('.pcard .ppic')).toHaveCount(2);
  await page.locator('#ptabs [data-ptab=chantier]').tap();
  await photographier(page);
  await page.locator('[data-poux]').tap();
  await expect(titre(page)).toHaveText("Sur le chantier aujourd'hui");
  await expect.poll(async () => (await meta(base)).ranger).toEqual([]);
  // sur ordinateur, les photos de la pièce se retrouvent dans le panneau du plan
  const pc = await (await base.contexte(browser, 'coproprietaire')).newPage();
  await pc.goto(base.url + '#plan');
  await pc.locator('.pprises summary').click();
  await expect(pc.locator('.pprises .ppic img[src^="blob:"]')).toHaveCount(2);
});

test('Q45 : « À reprendre » : phrase, photo et pièce deviennent une tâche', async ({ base, browser }) => {
  const page = await ouvrir(base, browser), errs = erreurs(page);
  await page.locator('.prepb').tap();
  await page.locator('[data-prform] [type=submit]').tap();
  await expect(page.locator('[data-prform] .gmsg')).toHaveText('Dites en quelques mots ce qui est à reprendre.');
  await page.locator('[data-prform] [name=x]').fill('Prise oubliée derrière la porte');
  await page.locator('[data-prr=r-chambre]').tap();
  // la photo prise en cours de route ne fait rien perdre
  await photographier(page, '[data-prform] [data-pact=photo]');
  await expect(page.locator('[data-prform] .ppic')).toBeVisible();
  await expect(page.locator('[data-prform] [name=x]')).toHaveValue('Prise oubliée derrière la porte');
  await expect(page.locator('[data-prr=r-chambre]')).toHaveAttribute('aria-pressed', 'true');
  // ni un rechargement de la page
  await page.reload();
  await page.locator('.prepb').tap();
  await expect(page.locator('[data-prform] [name=x]')).toHaveValue('Prise oubliée derrière la porte');
  await expect(page.locator('[data-prform] .ppic')).toBeVisible();
  await page.locator('[data-prform] [type=submit]').tap();
  await expect(page.locator('h3', { hasText: 'À reprendre (1)' })).toBeVisible();
  const lire = async () => (await base.sql(`select data from public.docs where coll = 'tasks' and data ->> 'rep' = 'true'`)).map((r) => r.data);
  await expect.poll(async () => (await lire()).length).toBe(1);
  expect((await lire())[0]).toMatchObject({ t: 'Prise oubliée derrière la porte', rooms: ['r-chambre'], st: 'todo', b: 0, s: 0, w: 1 });
  expect((await lire())[0].pics).toHaveLength(1);
  await expect.poll(async () => (await meta(base)).ranger).toEqual([]);
  // cochée, elle quitte la liste
  await page.locator('.ptr', { hasText: 'Prise oubliée' }).locator('[data-pchk]').tap();
  await expect(page.locator('h3', { hasText: 'À reprendre' })).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('Q45 : depuis la question, « point à reprendre » garde la photo ; Entrée enregistre', async ({ base, browser }) => {
  const page = await ouvrir(base, browser);
  await photographier(page);
  await page.locator('.prepb').tap();
  await expect(page.locator('[data-prform] .ppic')).toBeVisible();
  await page.locator('[data-prform] [name=x]').fill('Joint à refaire');
  await page.locator('[data-prform] [name=x]').press('Enter');
  await expect(page.locator('h3', { hasText: 'À reprendre (1)' })).toBeVisible();
  await expect(page.locator('.ptr', { hasText: 'Joint à refaire' })).toContainText('1 photo');
});

test('Q45 : ticket et photo du mètre pris hors ligne partent aussi au retour du réseau', async ({ base, browser }) => {
  const page = await ouvrir(base, browser);
  await horsLigne(page);
  await base.couper();
  await page.locator('.pgest [data-pgo=pexp]').tap();
  await page.locator('[data-pexpform] [name=m]').fill('42');
  await page.locator('[data-pexpt=t-peint]').tap();
  await page.locator('[data-pexpform] [type=file]').setInputFiles(PHOTO);
  await page.locator('[data-pexpform] [type=submit]').tap();
  await expect(titre(page)).toHaveText('Dépenses');
  await base.retablir();
  await expect.poll(async () => (await base.doc('tasks', 't-peint'))!.pay?.[0]?.f?.length, { timeout: 40_000 }).toBe(1);
  const id = (await base.doc('tasks', 't-peint'))!.pay[0].f[0].id;
  await expect.poll(() => envois(base), { timeout: 40_000 }).toEqual([id]);
});

for (const compte of ['artisan', 'lecteur'] as const) {
  test(`Q45, Q46 : ${compte} : ni « À reprendre » ni photo, mais les calques du plan`, async ({ base, browser }) => {
    const page = await ouvrir(base, browser, compte);
    await expect(page.locator('.prepb, .ptri')).toHaveCount(0);
    if (compte === 'lecteur') await expect(page.locator('.pgest [data-pact=photo]')).toBeDisabled();
    else await expect(page.locator('.pgest [data-pact=photo]')).toHaveCount(0);
    await page.locator('#ptabs [data-ptab=taches]').tap();
    await expect(page.locator('.prepb')).toHaveCount(0);
    await page.locator('#ptabs [data-ptab=plan]').tap();
    await page.locator('[data-pcalq=elec]').tap();
    await expect(page.locator('#sheet')).toContainText('Aucun équipement électrique à ce niveau');
  });
}

test('Q46 : les calques du téléphone montrent les mêmes appareils que l\'ordinateur', async ({ browser }) => {
  const appareils = (page: Page) => page.locator('#plan [data-dev]').evaluateAll((L) => L.map((e) => (e as HTMLElement).dataset.dev!).sort());
  const niveaux = (page: Page) => page.evaluate(() => [...new Set([...document.querySelectorAll<HTMLElement>('#tools [data-lvl]')].map((b) => b.dataset.lvl!))]);
  const pc = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage(), tel = await (await browser.newContext(TEL)).newPage(), errs = erreurs(tel);
  await exemple(pc); await exemple(tel);
  await pc.locator('nav [data-go=plan]').first().click();
  await tel.locator('#ptabs [data-ptab=plan]').tap();
  await expect(tel.locator('.pcalq [aria-pressed=true]')).toHaveText('Pièces');
  let total = 0;
  for (const calque of ['elec', 'plomb']) {
    await pc.locator(`#tools [data-layer=${calque}]`).click();
    await tel.locator(`[data-pcalq=${calque}]`).tap();
    await expect(tel.locator(`[data-pcalq=${calque}]`)).toHaveAttribute('aria-pressed', 'true');
    for (const l of await niveaux(pc)) {
      if (!(await pc.locator(`#tools [data-lvl="${l}"][aria-pressed=true]`).count())) await pc.locator(`#tools [data-lvl="${l}"]`).click();
      if (!(await tel.locator(`#tools [data-lvl="${l}"][aria-pressed=true]`).count())) {
        if (!(await tel.locator(`#tools [data-lvl="${l}"]`).isVisible())) await tel.locator('#tools [data-lvl][aria-pressed=true]').tap();
        await tel.locator(`#tools [data-lvl="${l}"]`).tap();
      }
      await expect(tel.locator(`#tools [data-lvl="${l}"]`)).toHaveAttribute('aria-pressed', 'true');
      const a = await appareils(pc);
      expect(await appareils(tel), `${calque} ${l}`).toEqual(a);
      if (a.length) await expect(tel.locator('.pleg3 summary b')).toHaveText(new RegExp(`^${a.length} équipement`));
      total += a.length;
    }
  }
  expect(total).toBeGreaterThan(40);
  // lecture seule : toucher un appareil n'ouvre rien et ne déplace rien
  await tel.locator('#plan [data-dev]').first().tap({ force: true });
  await expect(tel.locator('.pcalq')).toBeVisible();
  // « Mesure » ramène aux pièces, que l'on doit pouvoir toucher
  await tel.locator('#ptabs [data-ptab=chantier]').tap();
  await tel.locator('[data-pact=mesure]').tap();
  await expect(tel.locator('.pcalq [aria-pressed=true]')).toHaveText('Pièces');
  await expect(tel.locator('#plan [data-room]').first()).toBeAttached();
  expect(errs).toEqual([]);
});

test('Q45, Q46 : cibles de 48 px et rien qui déborde sur les nouveaux écrans', async ({ browser }) => {
  const page = await (await browser.newContext({ ...TEL, viewport: { width: 360, height: 740 } })).newPage();
  await exemple(page);
  const petites = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#sheet button, #sheet summary, #sheet input')].filter((b) => b.getClientRects().length).map((b) => {
    const r = b.getBoundingClientRect(), a = getComputedStyle(b, '::after'), h = a.position === 'absolute' && !b.matches('.ppic') ? parseFloat(a.height) : 0;
    return { nom: (b.textContent!.trim() || b.getAttribute('aria-label') || b.className).slice(0, 40), h: Math.round(Math.max(r.height, h)), d: r.right > innerWidth + 1 };
  }).filter((x) => x.h < 48 || x.d));
  await photographier(page);
  await expect(titre(page)).toHaveText("C'est où ?");
  expect(await petites(), "C'est où").toEqual([]);
  await page.locator('.prepb').tap();
  await expect(page.locator('[data-prform]')).toBeVisible();
  expect(await petites(), 'à reprendre').toEqual([]);
  await page.locator('#ptabs [data-ptab=plan]').tap();
  await page.locator('[data-pcalq=elec]').tap();
  await page.locator('.pleg3 summary').tap();
  await expect(page.locator('.pleg3 li').first()).toBeVisible();
  expect(await petites(), 'calques').toEqual([]);
});
