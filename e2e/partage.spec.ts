import { devices } from '@playwright/test';
import { test, expect, COMPTES, CONTENU, MAISON, MOT_DE_PASSE, type Compte } from './base-simulee';
import { erreurs } from './outils';

// Lot 0B des correctifs de la passe 4 : la maison partagée, ouverte avec chaque rôle sur la base simulée.

const { defaultBrowserType: _, ...TEL } = devices['Pixel 7'];
const NOM_ROLE: Record<Compte, string> = { proprietaire: 'Propriétaire', coproprietaire: 'Co-propriétaire', maitre_oeuvre: 'Maître d\'œuvre', artisan: 'Artisan', lecteur: 'Lecteur' };
const elec = CONTENU.tasks.find((t) => t.id === 't-elec')!;

for (const compte of Object.keys(COMPTES) as Compte[]) {
  test(`maison partagée ouverte en tant que ${compte}`, async ({ base, browser }) => {
    const ctx = await base.contexte(browser, compte, { viewport: { width: 1440, height: 900 } }), page = await ctx.newPage(), errs = erreurs(page);
    await page.goto(base.url);
    await expect(page.locator('#bname')).toHaveText(MAISON.nom);
    await expect(page.locator('#plan')).toHaveAttribute('aria-label', /3 pièces/);
    if (compte === 'proprietaire') await expect(page.locator('#who')).toBeHidden();
    else await expect(page.locator('#who')).toHaveText(NOM_ROLE[compte]);
    await page.click('nav [data-go=planning]');
    await expect(page.locator('.gtr[data-task]')).toHaveCount(3);
    expect(base.requetes.filter((r) => r.statut >= 400)).toEqual([]);
    expect(new Set(base.requetes.filter((r) => r.chemin.startsWith('/rest/')).map((r) => r.compte))).toEqual(new Set([compte]));
    expect(errs).toEqual([]);
  });
}

test('les règles de la base s\'appliquent à chaque rôle', async ({ base }) => {
  const fini = { ...elec, st: 'done' }, budget = { ...elec, b: 9000 };
  await expect(base.ecrire('lecteur', 'tasks', elec.id, fini)).rejects.toThrow(/row-level security/);
  for (const d of [budget, fini]) await expect(base.ecrire('artisan', 'tasks', elec.id, d)).rejects.toThrow(/row-level security/); // il passe par artisan_task
  await expect(base.ecrire('maitre_oeuvre', 'rooms', 'r-sejour', { n: 'Salon' })).rejects.toThrow(/row-level security/);
  await expect(base.ecrire('artisan', 'rooms', 'r-sejour', { n: 'Salon' })).rejects.toThrow(/row-level security/);
  await base.ecrire('maitre_oeuvre', 'tasks', elec.id, { ...fini, b: 1 });
  expect(await base.doc('tasks', elec.id)).toMatchObject({ st: 'done', b: 5000 });
  await base.ecrire('coproprietaire', 'tasks', elec.id, budget);
  expect(await base.doc('tasks', elec.id)).toMatchObject({ st: 'todo', b: 9000 });
});

test('connexion par le formulaire, puis « Mes maisons »', async ({ base, browser }) => {
  const page = await (await base.contexte(browser, null)).newPage();
  await page.goto('/');
  await page.click('[data-signin]');
  await page.fill('[name=email]', COMPTES.lecteur.email);
  await page.fill('[name=pw]', 'mauvais');
  await page.keyboard.press('Enter');
  await expect(page.locator('.gmsg')).toBeVisible();
  await page.fill('[name=pw]', MOT_DE_PASSE);
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: `Ouvrir ${MAISON.nom}` }).click();
  await expect(page.locator('#who')).toHaveText('Lecteur');
});

test('une modification part en base et arrive chez l\'autre en temps réel', async ({ base, browser }) => {
  const ouvrir = async (c: Compte) => { const p = await (await base.contexte(browser, c)).newPage(); await p.goto(base.url); await p.click('nav [data-go=planning]'); await expect(p.locator('.gtr[data-task]')).toHaveCount(3); return p; };
  const lea = await ouvrir('proprietaire'), karim = await ouvrir('coproprietaire');
  await lea.locator('.gtr[data-task=t-peint]').click();
  await lea.locator('[data-f=t]').fill('Peinture de la chambre');
  await lea.locator('[data-f=t]').press('Tab');
  await expect(karim.locator('.gtr[data-task=t-peint]')).toContainText('Peinture de la chambre');
  await expect.poll(async () => (await base.doc('tasks', 't-peint'))?.t).toBe('Peinture de la chambre');
  await base.ecrire('coproprietaire', 'tasks', 't-demol', null); // supprimée depuis un autre appareil
  await expect(karim.locator('.gtr[data-task]')).toHaveCount(2);
});

test('réseau coupé, erreurs du serveur, puis réseau rétabli', async ({ base, browser }) => {
  const page = await (await base.contexte(browser, 'proprietaire', TEL)).newPage();
  await page.goto(base.url);
  await expect(page.locator('#bname')).toHaveText(MAISON.nom);
  const lire = () => page.evaluate(async ([u, k]) => { try { return (await fetch(u + '/rest/v1/docs?select=id', { headers: { apikey: k } })).status; } catch { return 'coupé'; } }, ['https://base.exemple.invalid', 'cle-fictive']);
  await base.couper();
  expect(await lire()).toBe('coupé');
  expect(await page.evaluate(() => navigator.onLine)).toBe(false);
  await base.retablir();
  base.panne = (r) => (r.chemin.startsWith('/rest/') ? 500 : undefined);
  expect(await lire()).toBe(500);
  base.panne = null;
  expect(await lire()).toBe(401); // sans compte, la base refuse
  // le temps réel se rétablit seul
  await base.ecrire('coproprietaire', 'meta', 'house', { ...CONTENU.meta[0], name: 'Maison rebaptisée' });
  await expect(page.locator('#bname')).toHaveText('Maison rebaptisée', { timeout: 20_000 });
});

test('la base reste simulée quand la page passe par le service worker, même rechargée hors ligne', async ({ base, browser }) => {
  const page = await (await base.contexte(browser, 'artisan')).newPage();
  await page.goto(base.url);
  await expect(page.locator('#who')).toHaveText('Artisan');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => 0));
  const avant = base.requetes.length;
  await page.reload();
  await expect(page.locator('#who')).toHaveText('Artisan');
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  expect(base.requetes.length).toBeGreaterThan(avant);
  await base.couper();
  await page.reload();
  await expect(page.locator('#brand')).toBeVisible(); // l'application s'ouvre depuis le cache, sans la base
});

test('un fichier n\'est lu et écrit qu\'avec les droits de la maison', async ({ base, browser }) => {
  const envoyer = async (c: Compte, methode: string) => {
    const page = await (await base.contexte(browser, c)).newPage();
    await page.goto(base.url);
    return page.evaluate(async ([u, m]) => {
      const jeton = JSON.parse(localStorage.getItem('sb-base-auth-token')!).access_token, corps = new FormData();
      corps.append('', new Blob(['é\r\n fichier'], { type: 'text/plain' }), 'x.txt');
      const r = await fetch(u, { method: m, headers: { apikey: 'cle-fictive', authorization: 'Bearer ' + jeton }, body: m === 'POST' ? corps : undefined });
      return [r.status, m === 'GET' ? await r.text() : ''];
    }, [`https://base.exemple.invalid/storage/v1/object/assets/${MAISON.id}/essai`, methode]);
  };
  expect((await envoyer('artisan', 'POST'))[0]).toBe(403);
  expect((await envoyer('proprietaire', 'POST'))[0]).toBe(200);
  expect(await envoyer('lecteur', 'GET')).toEqual([200, 'é\r\n fichier']);
});

test('le navigateur de test ne peut joindre que localhost', async ({ page }) => {
  await page.goto('/');
  const joindre = (u: string) => page.evaluate((x) => fetch(x, { mode: 'no-cors' }).then(() => 'joint', () => 'refusé'), u);
  expect(await joindre('/icon.svg')).toBe('joint');
  for (const u of ['https://base.exemple.invalid/', 'https://registry.npmjs.org/', 'https://1.1.1.1/']) expect(await joindre(u)).toBe('refusé');
});
