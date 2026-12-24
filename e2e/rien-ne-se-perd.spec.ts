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

const tel = async (base: BaseSimulee, browser: any, compte: Compte) => {
  const page: Page = await (await base.contexte(browser, compte, TEL)).newPage();
  await page.goto(base.url);
  await expect(page.locator('#ptabs')).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => 0));
  await page.reload(); // la page passe désormais par le service worker : elle se rouvre sans réseau
  await expect(etat(page)).toHaveAttribute('data-st', 'ok');
  return page;
};
const noterDepense = async (page: Page, m: string, n: string) => {
  await page.click('#ptabs [data-ptab=depenses]');
  await page.locator('[data-pgo=pexp]').first().click();
  const f = page.locator('[data-pexpform]');
  await f.locator('[data-pexpt=t-elec]').click();
  await f.locator('[name=m]').fill(m);
  await f.locator('[name=n]').fill(n);
  await f.locator('[type=submit]').click();
  // la fiche quitte l'historique (retour.ts) : recharger pendant ce retour en arrière annulerait le rechargement
  await page.waitForFunction(() => history.state?.tel?.v?.k === 'pdep');
};
const depense = async (base: BaseSimulee, n: string) => (await base.doc('tasks', 't-elec'))!.pay.find((p: any) => p.n === n)?.m;

for (const compte of ['proprietaire', 'artisan'] as const)
  test(`Q2 : dépense notée hors ligne (${compte}), page rechargée, réseau rétabli : elle est en base`, async ({ base, browser }) => {
    const page = await tel(base, browser, compte);
    await base.couper();
    await noterDepense(page, '37.5', 'Vis et chevilles');
    await expect(page.locator('#tmsg')).toContainText('envoi au retour du réseau');
    await expect(etat(page)).toBeVisible();
    await expect(etat(page)).toHaveAttribute('data-st', 'offline');
    await expect(etat(page)).toContainText('1 en attente');
    await page.reload();
    await page.click('#ptabs [data-ptab=depenses]');
    await expect(page.locator('main')).toContainText('Vis et chevilles', { timeout: 30_000 });
    expect(await depense(base, 'Vis et chevilles')).toBeUndefined();
    await base.retablir();
    await expect.poll(() => depense(base, 'Vis et chevilles'), { timeout: 30_000 }).toBe(37.5);
    await expect(etat(page)).toHaveAttribute('data-st', 'ok');
    await page.reload();
    await page.click('#ptabs [data-ptab=depenses]');
    await expect(page.locator('main')).toContainText('Vis et chevilles');
  });

test('Q2 : au retour du réseau, la modification hors ligne ne remplace pas celle de l\'autre', async ({ base, browser }) => {
  const page = await tel(base, browser, 'artisan');
  await base.couper();
  await noterDepense(page, '12', 'Gaine');
  await expect(etat(page)).toContainText('1 en attente');
  await page.close();
  const elec = CONTENU.tasks.find((t) => t.id === 't-elec')!;
  await base.ecrire('proprietaire', 'tasks', 't-elec', { ...elec, b: 5200, s: 1520, pay: [...elec.pay, { id: 'p-lea', n: 'Interrupteurs', m: 20, p: true, pd: '2026-12-20', d: '2026-12-20' }] });
  await base.retablir();
  const p2 = await page.context().newPage();
  await p2.goto(base.url);
  await expect.poll(() => depense(base, 'Gaine'), { timeout: 30_000 }).toBe(12);
  expect(await base.doc('tasks', 't-elec')).toMatchObject({ b: 5200, s: 1532 });
  expect(await depense(base, 'Interrupteurs')).toBe(20);
});

test('Q2 : un refus de droits ne bloque pas la file', async ({ base, browser }) => {
  const page = await tel(base, browser, 'artisan');
  await base.couper();
  // une modification que la base refusera, glissée devant une dépense valable
  await page.evaluate(async (m) => {
    const db: IDBDatabase = await new Promise((ok) => { const r = indexedDB.open('ma-reno'); r.onsuccess = () => ok(r.result); });
    const base = { id: 'r-sejour', n: 'Séjour' };
    await new Promise((ok) => { const t = db.transaction('docs', 'readwrite'); t.objectStore('docs').put({ data: { ...base, n: 'Pirate' }, base, at: '0' }, `attente/${m}/thierry@exemple.fr/rooms/r-sejour`); t.oncomplete = ok; });
  }, MAISON.id);
  await noterDepense(page, '8', 'Dominos');
  await page.reload();
  await base.retablir();
  await expect.poll(() => depense(base, 'Dominos'), { timeout: 30_000 }).toBe(8);
  await expect(etat(page)).toHaveAttribute('data-st', 'ok');
  expect((await base.doc('rooms', 'r-sejour'))!.n).toBe('Séjour');
});

test('Q2 : les modifications en attente d\'un compte ne partent pas avec un autre', async ({ base, browser }) => {
  const page = await tel(base, browser, 'proprietaire');
  await base.couper();
  await noterDepense(page, '9', 'Colle');
  await expect(etat(page)).toContainText('1 en attente');
  await page.close();
  await base.retablir();
  const autre = await tel(base, browser, 'coproprietaire');
  const p2 = await page.context().newPage();
  await p2.goto('/icon.svg'); // l'accueil rouvrirait la maison avec l'ancien compte, qui enverrait lui-même sa dépense (audit passe 5, NT9)
  // le même appareil passe au compte de Karim
  await p2.evaluate((s) => localStorage.setItem('sb-base-auth-token', s), await autre.evaluate(() => localStorage.getItem('sb-base-auth-token')!));
  await p2.goto(base.url);
  await expect(etat(p2)).toHaveAttribute('data-st', 'ok');
  await p2.waitForTimeout(1500);
  expect(await depense(base, 'Colle')).toBeUndefined();
});

for (const jeton of ['valable', 'expiré'] as const)
  test(`Q9 : maison rouverte sans réseau en moins de 2 s, avec la date des données (jeton ${jeton})`, async ({ base, browser }) => {
    const page = await tel(base, browser, 'artisan');
    await base.couper();
    if (jeton === 'expiré') await page.evaluate(() => { const k = 'sb-base-auth-token', s = JSON.parse(localStorage.getItem(k)!); s.expires_at = 1; localStorage.setItem(k, JSON.stringify(s)); });
    const t0 = Date.now();
    await page.reload({ waitUntil: 'commit' });
    await page.locator('#ptabs [data-ptab=taches]').click();
    await expect(page.locator('main')).toContainText('Électricité du séjour', { timeout: 30_000 });
    const ms = Date.now() - t0;
    console.log(`Q9, jeton ${jeton} : ${ms} ms`);
    expect(ms).toBeLessThan(2000);
    await expect(page.locator('#who')).toHaveText('Artisan');
    await expect(etat(page)).toHaveAttribute('data-st', 'offline');
    await expect(etat(page)).toHaveAttribute('aria-label', /données du \d/);
    await noterDepense(page, '15', 'Rail');
    // au retour du réseau : données de l'autre reçues, dépense partie
    await base.ecrire('proprietaire', 'tasks', 't-peint', { ...CONTENU.tasks[2], t: 'Peinture blanche' });
    await base.retablir();
    await expect.poll(() => depense(base, 'Rail'), { timeout: 40_000 }).toBe(15);
    await expect(etat(page)).toHaveAttribute('data-st', 'ok', { timeout: 40_000 });
    await page.click('#ptabs [data-ptab=taches]');
    await page.getByRole('button', { name: /^Toutes/ }).click(); // l'artisan voit d'abord les siennes (audit passe 5, NT4)
    await expect(page.locator('main')).toContainText('Peinture blanche');
  });

test('Q9 : droits retirés ou changés depuis la dernière ouverture, la base a le dernier mot', async ({ base, browser }) => {
  const page = await tel(base, browser, 'artisan');
  await base.sql("update public.members set role = 'lecteur' where role = 'artisan'");
  await page.reload();
  await expect(page.locator('#who')).toHaveText('Lecteur');
  await base.sql("delete from public.members where role = 'lecteur' and email = 'thierry@exemple.fr'");
  await page.reload();
  await expect(page.locator('.gmsg')).toContainText("n'existe plus ou ne vous est plus partagée");
  expect(await page.evaluate(async (m) => {
    const db: IDBDatabase = await new Promise((ok) => { const r = indexedDB.open('ma-reno'); r.onsuccess = () => ok(r.result); });
    return new Promise((ok) => { const r = db.transaction('docs').objectStore('docs').getAllKeys(); r.onsuccess = () => ok(r.result.filter((k) => String(k).includes(m)).length); });
  }, MAISON.id)).toBe(0);
});

test('Q9 : sur ordinateur, dessiner le plan ne fait pas passer la copie de l\'appareil pour à jour', async ({ base, browser }) => {
  const page = await ordi(base, browser, 'proprietaire');
  await page.click('nav [data-go=plan]');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => 0));
  await page.reload(); // la page passe désormais par le service worker
  await expect(page.locator('#plan')).toBeVisible();
  await expect(etat(page)).toHaveAttribute('data-st', 'ok');
  await base.couper();
  await page.reload({ waitUntil: 'commit' });
  await expect(page.locator('#plan')).toBeVisible({ timeout: 30_000 });
  await expect(etat(page)).toHaveAttribute('data-st', 'offline');
  await expect(etat(page)).toHaveAttribute('aria-label', /données du \d/);
  await base.retablir();
  await expect(etat(page)).toHaveAttribute('data-st', 'ok', { timeout: 40_000 });
});

test('Q9 : sans compte ouvert, la copie de l\'appareil ne se montre pas', async ({ base, browser }) => {
  const page = await tel(base, browser, 'artisan');
  await page.evaluate(() => localStorage.removeItem('sb-base-auth-token'));
  await base.couper();
  await page.reload();
  await expect(page.locator('.gate')).toBeVisible();
  await expect(page.locator('#bname')).not.toHaveText(MAISON.nom);
});

const PEINT = CONTENU.tasks.find((t) => t.id === 't-peint')!;
const champ = (page: Page, c: string) => page.locator(`[data-f=${c}]`);

test('Q4 : « Annuler » ne défait que son propre changement', async ({ base, browser }) => {
  const karim = await ordi(base, browser, 'coproprietaire'), lea = await ordi(base, browser, 'proprietaire');
  await ouvrirTache(karim, 't-peint');
  await saisir(karim, 'b', '1450');
  await expect.poll(async () => (await base.doc('tasks', 't-peint'))!.b).toBe(1450);
  await ouvrirTache(lea, 't-peint');
  await expect(champ(lea, 'b')).toHaveValue('1450');
  await saisir(lea, 'a', 'Peintre Lambert');
  await expect(champ(karim, 'a')).toHaveValue('Peintre Lambert');
  await karim.click('#hundo');
  await expect(champ(karim, 'b')).toHaveValue('1200');
  await expect.poll(async () => (await base.doc('tasks', 't-peint'))!.b).toBe(1200);
  expect((await base.doc('tasks', 't-peint'))!.a).toBe('Peintre Lambert');
  await expect(karim.locator('#undoask')).toHaveCount(0);
  // « Rétablir » suit la même règle
  await base.ecrire('proprietaire', 'tasks', 't-peint', { ...PEINT, a: 'Peintre Lambert', w: 3 });
  await expect(champ(karim, 'w')).toHaveValue('3');
  await karim.click('#hredo');
  await expect.poll(async () => await base.doc('tasks', 't-peint')).toMatchObject({ b: 1450, a: 'Peintre Lambert', w: 3 });
});

test('Q4 : si l\'autre a changé le même champ, « Annuler » demande', async ({ base, browser }) => {
  const page = await ordi(base, browser, 'coproprietaire');
  await ouvrirTache(page, 't-peint');
  const preparer = async () => {
    await saisir(page, 'b', '1450');
    await expect.poll(async () => (await base.doc('tasks', 't-peint'))!.b).toBe(1450);
    await base.ecrire('proprietaire', 'tasks', 't-peint', { ...PEINT, b: 1600 });
    await expect(champ(page, 'b')).toHaveValue('1600');
    await page.click('#hundo');
    await expect(page.locator('#undoask')).toContainText('1 600');
    await expect(page.locator('#undoask')).toContainText('1 200');
  };
  await preparer();
  await page.screenshot({ path: 'test-results/q4-question.png' });
  await page.keyboard.press('Escape'); // rien ne change, l'annulation reste possible
  await expect(page.locator('#undoask')).toHaveCount(0);
  await expect(champ(page, 'b')).toHaveValue('1600');
  await page.click('#hundo');
  await page.click('[data-undokeep]');
  await expect(champ(page, 'b')).toHaveValue('1600');
  await expect(page.locator('#hundo')).toBeDisabled();
  await base.ecrire('proprietaire', 'tasks', 't-peint', PEINT);
  await expect(champ(page, 'b')).toHaveValue('1200');
  await preparer();
  await page.click('[data-undoforce]');
  await expect.poll(async () => (await base.doc('tasks', 't-peint'))!.b).toBe(1200);
});

test('Q4 : une tâche supprimée par l\'autre ne revient pas quand on annule', async ({ base, browser }) => {
  const page = await ordi(base, browser, 'coproprietaire');
  await ouvrirTache(page, 't-peint');
  await saisir(page, 'b', '1450');
  await expect.poll(async () => (await base.doc('tasks', 't-peint'))!.b).toBe(1450);
  await base.ecrire('proprietaire', 'tasks', 't-peint', null);
  await page.click('nav [data-go=planning]');
  await expect(page.locator('.gtr[data-task]')).toHaveCount(2);
  await page.click('#hundo');
  await expect(page.locator('#tmsg')).toContainText('supprimé');
  await page.waitForTimeout(800);
  expect(await base.doc('tasks', 't-peint')).toBeNull();
});

test('Q4 : pièce déplacée par l\'un, renommée par l\'autre', async ({ base, browser }) => {
  const page = await ordi(base, browser, 'coproprietaire');
  await page.click('nav [data-go=plan]');
  await page.locator('#plan [data-room]', { hasText: 'Chambre' }).click();
  await expect(page.locator('#r-n')).toHaveValue('Chambre');
  await page.locator('#r-n').evaluate((e: HTMLElement) => e.blur());
  await page.keyboard.press('ArrowDown');
  await expect.poll(async () => (await base.doc('rooms', 'r-chambre'))!.y).not.toBe(4);
  await base.ecrire('proprietaire', 'rooms', 'r-chambre', { ...(await base.doc('rooms', 'r-chambre')), n: 'Chambre de Zoé' });
  await expect(page.locator('#plan')).toContainText('Chambre de Zoé');
  await page.click('#hundo');
  await expect.poll(async () => await base.doc('rooms', 'r-chambre')).toMatchObject({ y: 4, n: 'Chambre de Zoé' });
});

test('Q4 : ce que l\'autre écrit pendant mon envoi n\'est ni écrasé ni perdu', async ({ base, browser }) => {
  const page = await ordi(base, browser, 'coproprietaire');
  await ouvrirTache(page, 't-peint');
  // la base a reçu mon budget, l'autre écrit, puis seulement ma page apprend que son envoi est passé
  const pendant = (data: any) => {
    base.avantReponse = async (r) => {
      if (r.methode !== 'POST' || r.chemin !== '/rest/v1/docs') return;
      base.avantReponse = null;
      await base.ecrire('proprietaire', 'tasks', 't-peint', data);
      await page.waitForTimeout(300);
    };
  };
  // même champ : l'autre est passé en dernier, sa valeur reste
  pendant({ ...PEINT, b: 1600 });
  await saisir(page, 'b', '1450');
  await expect(champ(page, 'b')).toHaveValue('1600');
  await expect(etat(page)).toHaveAttribute('data-st', 'ok');
  await page.waitForTimeout(500);
  expect((await base.doc('tasks', 't-peint'))!.b).toBe(1600);
  // un autre champ : les deux changements restent
  pendant({ ...PEINT, b: 1600, a: 'Peintre Lambert' });
  await saisir(page, 'b', '1700');
  await expect.poll(async () => await base.doc('tasks', 't-peint')).toMatchObject({ b: 1700, a: 'Peintre Lambert' });
  await expect(champ(page, 'b')).toHaveValue('1700');
  await expect(champ(page, 'a')).toHaveValue('Peintre Lambert');
  await expect(etat(page)).toHaveAttribute('data-st', 'ok');
});
