import { devices, type Browser, type Page } from '@playwright/test';
import { test, expect, BaseSimulee, COMPTES, CONTENU, MAISON, type Compte } from './base-simulee';
import { ADRESSE_FICTIVE, CLE_FICTIVE, CLE_SECRETE_FICTIVE } from './preparation';
import { erreurs, tel as telephone, vers, ouvrirTache } from './outils';

// Lot 4C des correctifs de la passe 4 : l'artisan ne reçoit que ses montants (Q42), rôle « Maître d'œuvre » (Q43).
// Les règles de la base, rôle par rôle, sont dans tests/roles-sql.test.ts.

const { defaultBrowserType: _, ...TEL } = devices['Pixel 7'];
const THIERRY = COMPTES.artisan.id;
/** Tâche d'un autre, avec des montants reconnaissables. */
const PEINT = { ...CONTENU.tasks[2], a: 'Peinture Exemple', b: 7777, s: 3333, dv: [{ id: 'd1', a: 'Peinture Exemple', m: 7777, ok: 1, f: [{ id: 'fichier-devis', n: 'devis.pdf', t: 'application/pdf', z: 9 }] }],
  pay: [{ id: 'q1', n: 'Acompte peinture', m: 3333, d: '2026-12-02', p: 1, pd: '2026-12-02' }, { id: 'q2', n: 'Solde peinture', m: 4444, d: '2027-03-20', p: 0 }] };
const MONTANTS = /7[\s\u202f\u00a0]?777|3[\s\u202f\u00a0]?333|4[\s\u202f\u00a0]?444|30[\s\u202f\u00a0]?000/;
const ELEC = CONTENU.tasks[1];

async function ouvrir(base: BaseSimulee, browser: Browser, compte: Compte, tel = false): Promise<Page> {
  const page = await (await base.contexte(browser, compte, tel ? TEL : { viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto(base.url);
  await expect(page.locator('#bname')).toHaveText(MAISON.nom);
  if (tel) await expect(page.locator('#ptabs')).toBeVisible(); else await expect(page.locator('#plan')).toHaveAttribute('aria-label', /3 pièces/);
  return page;
}
const fiche = async (page: Page, id: string) => { await vers(page, 'planning'); await ouvrirTache(page, id); };
const taches = async (page: Page) => { await telephone.travaux(page); await expect(page.locator('[data-pchk]').first()).toBeVisible(); const T = page.getByRole('button', { name: /^Toutes/ }); if (await T.count()) await T.tap(); /* l'artisan voit d'abord les siennes (NT4) */ const f = page.locator('[data-pfinies]'); if ((await f.getAttribute('aria-expanded')) === 'false') await f.tap(); await expect(page.locator('[data-pchk]')).toHaveCount(3); };
const peindre = (base: BaseSimulee, plus = {}) => base.ecrire('proprietaire', 'tasks', 't-peint', { ...PEINT, ...plus });
/** Tout ce que l'appareil garde de la maison, en texte. */
const appareil = (page: Page) => page.evaluate(async () => {
  let out = JSON.stringify({ ...localStorage, ...sessionStorage });
  for (const { name } of await indexedDB.databases()) {
    const db: IDBDatabase = await new Promise((r) => { const q = indexedDB.open(name!); q.onsuccess = () => r(q.result); });
    if ([...db.objectStoreNames].includes('docs')) out += await new Promise<string>((r) => {
      const st = db.transaction('docs').objectStore('docs'), v = st.getAll(), k = st.getAllKeys(); k.onsuccess = () => r(JSON.stringify([k.result, v.result]));
    });
    db.close();
  }
  return out;
});
/** Remet sur l'appareil ce qu'une version d'avant y gardait. */
const planter = (page: Page, L: [string, unknown][]) => page.evaluate(async (L) => {
  for (const { name } of await indexedDB.databases()) {
    const db: IDBDatabase = await new Promise((r) => { const q = indexedDB.open(name!); q.onsuccess = () => r(q.result); });
    if ([...db.objectStoreNames].includes('docs')) await new Promise<void>((r) => { const t = db.transaction('docs', 'readwrite'); for (const [k, v] of L) t.objectStore('docs').put(v, k); t.oncomplete = () => r(); });
    db.close();
  }
}, L);
/** Base arrêtée à la migration 0010 : l'application en ligne avant que la 0011 soit exécutée. */
async function avant(fn: (b: BaseSimulee) => Promise<void>) {
  const b = await BaseSimulee.creer({ jusqua: '0010' });
  try { await fn(b); expect(b.nonPrevues).toEqual([]); expect(b.sorties).toEqual([]); } finally { await b.fermer(); }
}

// ------------------------------------------------------------------ Q42 : « Terminé » n'efface rien
for (const tel of [true, false]) test(`Q42 : « Terminé » par l'artisan ne touche pas aux montants d'un autre (${tel ? 'téléphone' : 'ordinateur'})`, async ({ base, browser }) => {
  await peindre(base);
  const page = await ouvrir(base, browser, 'artisan', tel), errs = erreurs(page);
  if (tel) { await taches(page); await page.locator('[data-pchk=t-peint]').tap(); } else { await fiche(page, 't-peint'); await page.click('[data-st=done]'); }
  await expect.poll(async () => (await base.doc('tasks', 't-peint'))!.st).toBe('done');
  expect(await base.doc('tasks', 't-peint')).toEqual({ ...PEINT, st: 'done' });
  expect(errs).toEqual([]);
});

test('Q42 : « Terminé » hors ligne, page rechargée, pendant que le propriétaire change les montants', async ({ base, browser }) => {
  await peindre(base);
  const page = await ouvrir(base, browser, 'artisan', true);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => 0));
  await page.reload(); await taches(page);
  await expect(page.locator('#svst')).toHaveAttribute('data-st', 'ok');
  await base.couper();
  await page.locator('[data-pchk=t-peint]').tap();
  await page.reload();
  await expect(page.locator('#ptabs')).toBeVisible(); await taches(page);
  await expect(page.locator('[data-pchk=t-peint]')).toHaveAttribute('aria-pressed', 'true');
  expect(await appareil(page)).not.toMatch(/7777|3333|4444/);
  await peindre(base, { b: 8888, t: 'Peinture mate' });
  await base.retablir();
  await expect.poll(async () => (await base.doc('tasks', 't-peint'))!.st, { timeout: 30_000 }).toBe('done');
  expect(await base.doc('tasks', 't-peint')).toEqual({ ...PEINT, b: 8888, t: 'Peinture mate', st: 'done' });
});

test('Q42 : temps réel, le propriétaire change les montants d\'un autre pendant l\'envoi : rien n\'arrive, rien ne se perd', async ({ base, browser }) => {
  await peindre(base);
  const page = await ouvrir(base, browser, 'artisan', true); await taches(page);
  let une = true;
  base.avantReponse = async (r) => { if (une && r.chemin.endsWith('/artisan_task')) { une = false; await peindre(base, { st: 'done', b: 9999, notes: 'Deux couches' }); } };
  await page.locator('[data-pchk=t-peint]').tap();
  await expect.poll(async () => (await base.doc('tasks', 't-peint'))!.b).toBe(9999);
  await page.locator('.ptb[data-id=t-peint]').tap();
  await expect(page.locator('#sc')).toContainText('Deux couches');
  expect(await base.doc('tasks', 't-peint')).toEqual({ ...PEINT, st: 'done', b: 9999, notes: 'Deux couches' });
  expect(await appareil(page)).not.toMatch(/9999|7777/);
});

// ------------------------------------------------------------------ Q42 : ce qui arrive sur l'appareil
test('Q42 : aucun montant d\'un autre n\'est envoyé, gardé ni affiché à l\'artisan', async ({ base, browser }) => {
  await peindre(base);
  const ctx = await base.contexte(browser, 'artisan', { viewport: { width: 1440, height: 900 } }), page = await ctx.newPage(), errs = erreurs(page), recu: string[] = [];
  page.on('response', async (r) => { if (r.url().startsWith(ADRESSE_FICTIVE)) recu.push(await r.text().catch(() => '')); });
  page.on('websocket', (w) => w.on('framereceived', (f) => recu.push(String(f.payload))));
  await page.goto(base.url);
  await expect(page.locator('#plan')).toHaveAttribute('aria-label', /3 pièces/);
  await vers(page, 'budget');
  await expect(page.locator('.wph h2')).toHaveText('Vos montants');
  await expect(page.locator('.kpis')).toContainText(/Prévu5\s000\s€Payé1\s500\s€Reste à payer3\s500\s€/);
  await expect(page.locator('#sc')).not.toContainText(/Enveloppe|Imprévus|Aides|Peinture/);
  await fiche(page, 't-peint');
  await expect(page.locator('[data-mbno]')).toContainText('elle ne vous est pas confiée');
  await expect(page.locator('[data-f=b],[data-f=s],[data-rub=gp],.pays,[data-depnew]')).toHaveCount(0);
  await expect(page.locator('#sc')).not.toContainText(MONTANTS);
  // sa tâche : ses montants, et il note un paiement
  await fiche(page, 't-elec');
  await expect(page.locator('[data-rub=gp]')).toContainText(/5\s000/);
  page.once('dialog', (d) => d.accept());
  await page.locator('.pays .t4k:not([disabled])').click();
  await expect.poll(async () => (await base.doc('tasks', 't-elec'))!.s).toBe(5000);
  await vers(page, 'maison');
  await expect(page.locator('#sc')).not.toContainText(MONTANTS);
  await page.goto('/');
  await expect(page.locator('.hcard').first()).toContainText(/5\s000\s€ prévus pour vous, 5\s000\s€ payés/);
  await expect(page.locator('.hcard').first()).not.toContainText(MONTANTS);
  expect(recu.join('\n').length).toBeGreaterThan(1000);
  expect(recu.join('\n')).not.toMatch(/7777|3333|4444|30000|fichier-devis/);
  expect(await appareil(page)).not.toMatch(/7777|3333|4444|30000|fichier-devis/);
  expect(errs).toEqual([]);
});

test('Q42 : les anciennes copies de l\'appareil perdent les montants des autres, la dépense en attente part quand même', async ({ base, browser }) => {
  await peindre(base);
  const page = await ouvrir(base, browser, 'artisan', true);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => 0));
  await page.reload(); await expect(page.locator('#svst')).toHaveAttribute('data-st', 'ok');
  const q = `attente/${MAISON.id}/${COMPTES.artisan.email}/tasks/`, neuf = { id: 'p-neuf', n: 'Gaines', m: 42, d: '2026-12-20', p: true, pd: '2026-12-20' };
  const vieux = { ...ELEC, mb: undefined }; // d'avant que la tâche lui soit confiée
  await base.couper();
  await planter(page, [
    [`cache/${MAISON.id}/tasks`, { 't-peint': PEINT, 't-elec': vieux, 't-demol': CONTENU.tasks[0] }],
    [`cache/${MAISON.id}/meta`, { house: CONTENU.meta[0] }],
    [q + 't-peint', { data: { ...PEINT, st: 'done' }, base: PEINT, at: 'a1' }],
    [q + 't-elec', { data: { ...vieux, s: 1542, pay: [...ELEC.pay, neuf] }, base: vieux, at: 'a2' }],
  ]);
  await page.reload();
  await expect(page.locator('#ptabs')).toBeVisible(); await taches(page);
  await expect(page.locator('[data-pchk=t-peint]')).toHaveAttribute('aria-pressed', 'true');
  expect(await appareil(page)).not.toMatch(/7777|3333|4444|30000/);
  await base.retablir();
  await expect.poll(async () => (await base.doc('tasks', 't-elec'))!.s, { timeout: 30_000 }).toBe(1542);
  await expect.poll(async () => (await base.doc('tasks', 't-peint'))!.st).toBe('done');
  expect(await base.doc('tasks', 't-elec')).toEqual({ ...ELEC, s: 1542, pay: [...ELEC.pay, neuf] });
  expect(await base.doc('tasks', 't-peint')).toEqual({ ...PEINT, st: 'done' });
});

test('Q42 : le propriétaire confie une tâche, l\'artisan reçoit ses montants aussitôt, puis ne les a plus', async ({ base, browser }) => {
  await peindre(base);
  await base.ecrire('proprietaire', 'tasks', 't-demol', { ...CONTENU.tasks[0], a: 'peinture exemple ' });
  const lea = await ouvrir(base, browser, 'proprietaire'), thierry = await ouvrir(base, browser, 'artisan'), errs = erreurs(lea);
  await vers(thierry, 'budget');
  await expect(thierry.locator('#sc')).not.toContainText('Peinture');
  await fiche(lea, 't-peint');
  await lea.locator('.mbb button').first().click();
  await lea.getByRole('option', { name: COMPTES.artisan.email }).click();
  await expect.poll(async () => (await base.doc('tasks', 't-peint'))!.mb).toBe(THIERRY);
  await expect(thierry.locator('#sc')).toContainText(/Solde peinture[\s\S]*4\s444/);
  // les autres tâches du même artisan, en une fois
  await lea.click('[data-mball]');
  await expect.poll(async () => (await base.doc('tasks', 't-demol'))!.mb).toBe(THIERRY);
  await expect(lea.locator('[data-mball]')).toHaveCount(0);
  await expect(thierry.locator('#sc')).toContainText('Démolition');
  await lea.click('#hundo'); await lea.click('#hundo');
  await expect.poll(async () => (await base.doc('tasks', 't-peint'))!.mb).toBeUndefined();
  await expect(thierry.locator('#sc')).not.toContainText(/Peinture|4\s444/);
  await expect.poll(() => appareil(thierry)).not.toMatch(/7777|4444/);
  expect(errs).toEqual([]);
});

test('Q42 : au téléphone, l\'artisan ne note une dépense que sur ses tâches', async ({ base, browser }) => {
  await peindre(base);
  const page = await ouvrir(base, browser, 'artisan', true);
  await telephone.onglet(page, 'budget');
  await expect(page.locator('#sc')).toContainText('Vos montants');
  await expect(page.locator('#sc')).not.toContainText(MONTANTS);
  await telephone.ajouter(page, 'Une dépense');
  await expect(page.locator('[data-pexpt]')).toHaveCount(1);
  await page.locator('[name=m]').fill('80,50'); await page.locator('[name=n]').fill('Câbles');
  await page.locator('[data-pexpform] [type=submit]').click();
  await expect.poll(async () => (await base.doc('tasks', 't-elec'))!.s).toBe(1580.5);
  await expect(page.locator('#undo')).toBeHidden();
  await taches(page); await page.locator('.ptb[data-id=t-peint]').tap();
  await expect(page.locator('.pfeu [data-mbno]')).toBeVisible();
  await expect(page.locator('.pfeu [data-pgo=pexp]')).toHaveCount(0);
});

// ------------------------------------------------------------------ avant la migration 0011
test('Q42 : avant la migration, l\'écran cache déjà les montants et « Terminé » n\'efface rien', async ({ browser }) => avant(async (base) => {
  await peindre(base);
  const page = await ouvrir(base, browser, 'artisan', true); await taches(page);
  await page.locator('[data-pchk=t-peint]').tap();
  await expect.poll(async () => (await base.doc('tasks', 't-peint'))!.st).toBe('done');
  expect(await base.doc('tasks', 't-peint')).toEqual({ ...PEINT, st: 'done' });
  await peindre(base, { t: 'Peinture mate' }); // temps réel, par l'ancienne table
  await expect(page.locator('.ptb[data-id=t-peint]')).toContainText('Peinture mate');
  await telephone.onglet(page, 'budget');
  await expect(page.locator('#sc')).not.toContainText(MONTANTS);
  await telephone.ajouter(page, 'Une dépense');
  await page.locator('[name=m]').fill('10'); await page.locator('[data-pexpform] [type=submit]').click();
  await expect.poll(async () => (await base.doc('tasks', 't-elec'))!.s).toBe(1510);
  expect(await appareil(page)).not.toMatch(/7777|3333|4444/);
  await page.goto('/');
  await expect(page.locator('.hcard').first()).toContainText('Maison des Lilas');
  await expect(page.locator('.hcard').first()).not.toContainText(/€/);
}));

test('Q43 : avant la migration, choisir « Maître d\'œuvre » le dit clairement', async ({ browser }) => avant(async (base) => {
  const page = await ouvrir(base, browser, 'proprietaire');
  await page.goto('/');
  await page.locator('.hcard [data-share]').first().click();
  await page.check('[name=g-role][value=maitre_oeuvre]');
  await page.click('[data-inv]');
  await expect(page.locator('.gmsg:visible')).toContainText('n\'est pas encore disponible. Choisissez un autre rôle');
}));

// ------------------------------------------------------------------ Q43 : maître d'œuvre
test('Q43 : le maître d\'œuvre change une date et un lien, et c\'est en base', async ({ base, browser }) => {
  const page = await ouvrir(base, browser, 'maitre_oeuvre'), errs = erreurs(page);
  await expect(page.locator('#who')).toHaveText('Maître d\'œuvre');
  await expect(page.locator('.banner')).toContainText('vous modifiez tout le planning');
  await fiche(page, 't-elec');
  await page.locator('[data-f=d]').fill('2027-01-11'); await page.locator('[data-f=d]').press('Tab');
  await expect.poll(async () => (await base.doc('tasks', 't-elec'))!.d).toBe('2027-01-11');
  await page.locator('[data-f=w]').fill('6'); await page.locator('[data-f=w]').press('Tab');
  await expect.poll(async () => (await base.doc('tasks', 't-elec'))!.w).toBe(6);
  await page.locator('[data-liendel]').first().click();
  await expect.poll(async () => (await base.doc('tasks', 't-elec'))!.after).toEqual([]);
  await page.click('#hundo');
  await expect.poll(async () => (await base.doc('tasks', 't-elec'))!.after ?? null).toBeNull();
  // il voit les montants, sans pouvoir les changer ni solder
  await expect(page.locator('[data-rub=gp]')).toContainText(/5\s000/);
  for (const s of ['[data-f=b]', '[data-tpf]', '[data-tpaytog]', '[data-del]']) for (const e of await page.locator(s).all()) await expect(e).toBeDisabled();
  await expect(page.locator('[data-t4new=devis],[data-t4acc],[data-tpaynew],[data-tsched],[data-depnew],.mbb')).toHaveCount(0);
  expect(await base.doc('tasks', 't-elec')).toMatchObject({ b: 5000, s: 1500, pay: ELEC.pay, mb: THIERRY });
  expect(errs).toEqual([]);
});

test('Q43 : il glisse une barre, crée une tâche et la supprime ; le plan et le partage restent fermés', async ({ base, browser }) => {
  const page = await ouvrir(base, browser, 'maitre_oeuvre');
  await vers(page, 'planning');
  await page.locator('.gtr[data-task=t-peint]').focus();
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter');
  await expect.poll(async () => (await base.doc('tasks', 't-peint'))!.d).toBe('2027-03-02');
  await page.locator('.t4b [data-new]').click();
  await page.locator('#t4-t').fill('Réception des travaux'); await page.click('.t4ok');
  const neuve = async () => (await base.sql("select id from public.docs where coll = 'tasks' and not deleted and data->>'t' = 'Réception des travaux'"))[0]?.id;
  await expect.poll(neuve).toBeTruthy();
  await page.locator('.gtr', { hasText: 'Réception des travaux' }).click(); await page.click('[data-del]');
  await expect.poll(neuve).toBeUndefined();
  await vers(page, 'budget');
  await expect(page.locator('[data-mf=env]')).toBeDisabled();
  await page.click('[data-t4menu]'); await page.click('[data-t4new=imprevus]'); await expect(page.locator('[data-mf=marge]')).toBeDisabled();
  await expect(page.locator('[data-depnew]')).toHaveCount(0);
  expect(base.requetes.filter((r) => r.statut >= 400)).toEqual([]);
  await page.goto('/');
  await expect(page.locator('.hcard [data-share].hshare')).toHaveCount(0);
});

test('Q43 : au téléphone, il change un état et note un point à reprendre', async ({ base, browser }) => {
  const page = await ouvrir(base, browser, 'maitre_oeuvre', true); await taches(page);
  await page.locator('[data-pchk=t-peint]').tap();
  await expect.poll(async () => (await base.doc('tasks', 't-peint'))!.st).toBe('done');
  await telephone.ajouter(page, 'Un point à reprendre');
  await page.locator('[data-prform] [name=x]').fill('Joint à refaire');
  await page.locator('[data-prform] [type=submit]').click();
  await expect.poll(async () => (await base.sql("select 1 from public.docs where data->>'t' = 'Joint à refaire'")).length).toBe(1);
  await telephone.fermer(page); await page.locator('#pajout').tap();
  await expect(page.locator('.pajouts button b')).toHaveText(['Une tâche', 'Une photo', 'Un point à reprendre']);
});

test('Q43 : inviter un maître d\'œuvre par e-mail, avec la vraie fonction de partage', async ({ base, browser }) => {
  Object.assign(process.env, { VITE_SUPABASE_URL: ADRESSE_FICTIVE, VITE_SUPABASE_ANON_KEY: CLE_FICTIVE, SUPABASE_SERVICE_ROLE_KEY: CLE_SECRETE_FICTIVE, ADMIN_EMAILS: 'admin@exemple.fr' });
  delete process.env.SMTP_USER; delete process.env.SMTP_PASS;
  globalThis.fetch = (e, i) => base.requeteServeur(e as RequestInfo, i);
  const { POST } = await import('../api/share');
  const id = await base.creerCompte('chantier@exemple.fr'), page = await ouvrir(base, browser, 'proprietaire');
  await page.route('**/api/share', async (route) => {
    const r = route.request(), rep = await POST(new Request(r.url(), { method: 'POST', headers: { 'content-type': 'application/json', authorization: r.headers().authorization ?? '' }, body: r.postData() }));
    await route.fulfill({ status: rep.status, contentType: 'application/json', body: await rep.text() });
  });
  await page.goto('/');
  await page.locator('.hcard [data-share]').first().click();
  await expect(page.locator('.grole', { hasText: 'Artisan' })).not.toContainText(/maître d'œuvre|Voit tout/i);
  await page.check('[name=g-role][value=maitre_oeuvre]');
  await page.fill('.gmail [name=email]', 'chantier@exemple.fr');
  await page.click('[data-send]');
  await expect(page.locator('#g-sent')).toContainText('a maintenant accès');
  expect((await base.sql('select role from public.members where user_id = $1', [id]))[0].role).toBe('maitre_oeuvre');
  await expect(page.locator('#g-mem')).toContainText('chantier@exemple.fr');
});
