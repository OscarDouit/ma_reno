import type { Browser, BrowserContext, Page } from '@playwright/test';
import { test, expect, BaseSimulee, COMPTES, MAISON, MOT_DE_PASSE } from './base-simulee';
import { ADRESSE_FICTIVE, CLE_FICTIVE, CLE_SECRETE_FICTIVE } from './preparation';
import { erreurs } from './outils';

// Lot 3E des correctifs de la passe 4 : invitations en attente (Q41), retards et tri (Q44), nouveautés (Q63).
// La vraie fonction api/share.ts tourne dans le test, branchée sur la base simulée. Aucun e-mail : SMTP_* n'est pas défini.

/** Sert /api/share aux pages, avec la vraie fonction. */
async function avecPartage(ctx: BrowserContext, base: BaseSimulee) {
  Object.assign(process.env, { VITE_SUPABASE_URL: ADRESSE_FICTIVE, VITE_SUPABASE_ANON_KEY: CLE_FICTIVE, SUPABASE_SERVICE_ROLE_KEY: CLE_SECRETE_FICTIVE, ADMIN_EMAILS: 'admin@exemple.fr' });
  delete process.env.SMTP_USER; delete process.env.SMTP_PASS;
  globalThis.fetch = (e, i) => base.requeteServeur(e as RequestInfo, i);
  const { POST } = await import('../api/share');
  await ctx.route('**/api/share', async (route) => {
    const r = route.request(), rep = await POST(new Request(r.url(), { method: 'POST', headers: { 'content-type': 'application/json', authorization: r.headers().authorization ?? '' }, body: r.postData() }));
    await route.fulfill({ status: rep.status, contentType: 'application/json', body: await rep.text() });
  });
}
/** Base arrêtée à la migration 0008 : l'application en ligne avant que les nouvelles migrations soient exécutées. */
async function ancienne(browser: Browser, fn: (b: BaseSimulee) => Promise<void>) {
  const b = await BaseSimulee.creer({ jusqua: '0008' });
  try { await fn(b); expect(b.nonPrevues).toEqual([]); expect(b.sorties).toEqual([]); } finally { await b.fermer(); }
}
const connecter = async (page: Page, email: string) => {
  await page.fill('[name=email]', email);
  await page.fill('[name=pw]', MOT_DE_PASSE);
  await page.keyboard.press('Enter');
};
const partager = async (page: Page, email: string) => {
  await page.goto('/');
  await page.locator('.hcard [data-share]').first().click();
  await page.fill('.gmail [name=email]', email);
  await page.click('[data-send]');
};
const jour = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** Une seconde maison pour le propriétaire, avec ses tâches. */
async function maison(base: BaseSimulee, n: number, nom: string, taches: object[]) {
  const id = `20000000-0000-4000-8000-00000000000${n}`;
  await base.sql('insert into public.houses (id, name, created_by) values ($1, $2, $3)', [id, nom, COMPTES.proprietaire.id]);
  for (const [i, t] of taches.entries()) await base.sql("insert into public.docs (house_id, coll, id, data) values ($1, 'tasks', $2, $3::text::jsonb)", [id, 't' + i, JSON.stringify(t)]);
  return id;
}

test("Q41 : partagée avec une adresse sans compte, la maison s'ajoute seule à l'ouverture du compte", async ({ base, browser }) => {
  const ctx = await base.contexte(browser, 'proprietaire'), page = await ctx.newPage(), errs = erreurs(page);
  await avecPartage(ctx, base);
  await partager(page, 'Paul@exemple.fr');
  await expect(page.locator('#g-sent')).toContainText("Invitation gardée : Paul@exemple.fr n'a pas encore de compte.");
  await expect(page.locator('#g-mem')).toContainText('paul@exemple.fr');
  await expect(page.locator('#g-mem')).toContainText('Artisan · en attente de son compte');
  await base.creerCompte('paul@exemple.fr'); // l'administrateur ouvre le compte, la personne valide son adresse
  const paul = await (await base.contexte(browser, null)).newPage();
  await paul.goto(base.url);
  await connecter(paul, 'paul@exemple.fr');
  await expect(paul.locator('#bname')).toHaveText(MAISON.nom);
  await expect(paul.locator('#who')).toHaveText('Artisan');
  expect(errs).toEqual([]);
});

test("Q41 : l'invitation en attente s'annule, et ne donne alors plus rien", async ({ base, browser }) => {
  const ctx = await base.contexte(browser, 'coproprietaire'), page = await ctx.newPage();
  await avecPartage(ctx, base);
  await partager(page, 'paul@exemple.fr');
  await page.getByRole('button', { name: "Annuler l'invitation de paul@exemple.fr" }).click();
  await expect(page.locator('#g-mem')).not.toContainText('paul@exemple.fr');
  const id = await base.creerCompte('paul@exemple.fr');
  expect(await base.sql('select 1 from public.members where user_id = $1', [id])).toEqual([]);
});

test("Q41 : depuis un lien d'invitation, une personne sans compte en demande un", async ({ base, browser }) => {
  await base.sql("insert into public.invites (house_id, role, code, created_by) values ($1, 'lecteur', 'code-fictif', $2)", [MAISON.id, COMPTES.proprietaire.id]);
  const ctx = await base.contexte(browser, null), page = await ctx.newPage();
  await avecPartage(ctx, base);
  await page.goto('/?invite=code-fictif');
  await page.click('[data-ask]');
  await expect(page.locator('.gmsg')).toHaveText('Indiquez votre e-mail, puis demandez votre compte.');
  await expect(page.locator('[name=email]')).toBeFocused();
  await page.fill('[name=email]', 'paul@exemple.fr');
  await page.click('[data-ask]');
  await expect(page.getByRole('heading')).toHaveText('Invitation gardée'); // l'e-mail aux administrateurs n'est pas configuré ici
  expect(await base.sql('select email, role from public.pending_members')).toEqual([{ email: 'paul@exemple.fr', role: 'lecteur' }]);
  await base.creerCompte('paul@exemple.fr');
  await page.click('[data-back]');
  await connecter(page, 'paul@exemple.fr');
  await expect(page.locator('#who')).toHaveText('Lecteur');
});

test("Q41 : un lien expiré ou une adresse qui a déjà un compte n'ajoutent rien", async ({ base, browser }) => {
  await base.sql("insert into public.invites (house_id, role, code, created_by, expires_at) values ($1, 'lecteur', 'vieux', $2, now() - interval '1 day'), ($1, 'lecteur', 'bon', $2, now() + interval '1 day')", [MAISON.id, COMPTES.proprietaire.id]);
  await base.creerCompte('paul@exemple.fr');
  const ctx = await base.contexte(browser, null), page = await ctx.newPage();
  await avecPartage(ctx, base);
  const demander = (invite: string, email: string) => page.evaluate(async (b) => { const r = await fetch('/api/share', { method: 'POST', body: JSON.stringify(b) }); return [r.status, await r.json()]; }, { invite, email });
  await page.goto('/');
  expect(await demander('vieux', 'nina@exemple.fr')).toEqual([404, { code: 'expired' }]);
  expect(await demander('bon', 'pas une adresse')).toEqual([400, { code: 'email' }]);
  const inconnue = await demander('bon', 'nina@exemple.fr');
  expect(await demander('bon', 'paul@exemple.fr')).toEqual(inconnue); // la réponse ne dit pas qui a un compte
  expect(await base.sql('select email from public.pending_members')).toEqual([{ email: 'nina@exemple.fr' }]);
});

test('Q44 : retards et prochaine échéance sur chaque carte, et tri « À surveiller d\'abord »', async ({ base, browser }) => {
  await base.sql("delete from public.docs where coll = 'tasks'");
  await maison(base, 2, 'Atelier', [
    { t: 'Toiture', d: jour(-40), w: 2, st: 'doing', pay: [{ id: 'a', n: 'Acompte', m: 1200, d: jour(-10) }, { id: 'b', n: 'Solde', m: 800, d: jour(-1) }] },
    { t: 'Pompe à chaleur', d: jour(12), w: 1, st: 'todo' }]);
  await maison(base, 3, 'Grange', [{ t: 'Peinture', d: jour(30), w: 1, st: 'todo', pay: [{ id: 'a', n: 'Avance', m: 300, d: jour(3) }] }]);
  await base.sql("update public.docs set updated_at = now() where house_id = $1", [MAISON.id]);
  const page = await (await base.contexte(browser, 'proprietaire')).newPage(), errs = erreurs(page);
  const noms = () => page.locator('.hcard[data-id] h3').allInnerTexts();
  await page.goto('/');
  const atelier = page.locator('.hcard', { hasText: 'Atelier' });
  await expect(atelier.locator('[data-late]')).toHaveText(/^1 tâche en retard · 2 paiements en retard \(2\s000\s€\)$/);
  await expect(atelier.locator('[data-next]')).toHaveText(/^Prochain\u00a0: début de «\u00a0Pompe à chaleur\u00a0»,\sle\s\d/);
  await expect(page.locator('.hcard', { hasText: 'Grange' }).locator('[data-next]')).toHaveText(/^Prochain\u00a0: Avance, Peinture \(300\s€\),\sle\s\d/);
  await expect(page.locator('.hcard', { hasText: 'Grange' }).locator('[data-late]')).toHaveCount(0);
  await page.getByRole('button', { name: "À surveiller d'abord" }).click();
  expect(await noms()).toEqual(['Atelier', 'Grange', MAISON.nom]);
  await expect(page.locator('[data-hsort=surveiller]')).toBeFocused();
  await page.reload(); // le choix est gardé
  await expect(page.locator('[data-hsort=surveiller]')).toHaveAttribute('aria-pressed', 'true');
  expect((await noms())[0]).toBe('Atelier');
  await atelier.locator('.hgo [data-open]').click();
  await expect(page.locator('#bname')).toBeVisible();
  expect(errs).toEqual([]);
});

test('Q63 : la carte dit ce que les autres ont fait depuis ma dernière visite', async ({ base, browser }) => {
  await base.sql(`update auth.users set raw_user_meta_data = '{"name":"Léa"}' where id = $1`, [COMPTES.proprietaire.id]);
  const page = await (await base.contexte(browser, 'coproprietaire')).newPage(), errs = erreurs(page);
  await page.goto('/');
  await expect(page.locator('.hcard [data-id]').or(page.locator('.hcard h3').first())).toBeVisible();
  await expect(page.locator('[data-news]')).toBeHidden(); // jamais ouverte ici : rien à comparer
  await page.goto(base.url);
  await expect(page.locator('#bname')).toHaveText(MAISON.nom);
  await page.goto('/');
  await expect(page.locator('.hcard h3').first()).toBeVisible();
  await base.ecrire('proprietaire', 'tasks', 'n1', { id: 'n1', t: 'Carrelage', st: 'todo' });
  await base.ecrire('proprietaire', 'tasks', 'n2', { id: 'n2', t: 'Plinthes', st: 'todo' });
  await base.ecrire('coproprietaire', 'tasks', 'n3', { id: 'n3', t: 'La mienne', st: 'todo' });
  await page.reload();
  await expect(page.locator('[data-news]')).toHaveText(/^Depuis \d+ h \d\d\u00a0: Léa a ajouté 2 tâches\.$/);
  await page.locator('.hcard [data-share]').first().click();
  await expect(page.locator('#g-news')).toContainText('Léa a ajouté');
  await page.keyboard.press('Escape');
  await page.goto(base.url); // vue : plus une nouveauté
  await expect(page.locator('#bname')).toHaveText(MAISON.nom);
  await page.goto('/');
  await expect(page.locator('.hcard h3').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expect(page.locator('[data-news]')).toBeHidden();
  expect(errs).toEqual([]);
});

test('sans les migrations 0009 et 0010, tout marche comme avant', async ({ browser }) => {
  await ancienne(browser, async (base) => {
    await maison(base, 2, 'Atelier', [{ t: 'Toiture', d: jour(-40), w: 2, st: 'doing' }]);
    await base.sql("insert into public.invites (house_id, role, code, created_by) values ($1, 'artisan', 'code-fictif', $2)", [MAISON.id, COMPTES.proprietaire.id]);
    const ctx = await base.contexte(browser, 'proprietaire'), page = await ctx.newPage();
    const exceptions: string[] = []; page.on('pageerror', (e) => exceptions.push(e.message));
    await avecPartage(ctx, base);
    await page.goto(base.url);
    await expect(page.locator('#bname')).toHaveText(MAISON.nom);
    await page.goto('/');
    await expect(page.locator('.hcard[data-id]')).toHaveCount(2);
    await expect(page.locator('.hcard', { hasText: 'Atelier' })).toContainText('0 tâche terminée sur 1');
    await expect(page.locator('[data-late], [data-next], [data-hsort]')).toHaveCount(0);
    await partager(page, 'paul@exemple.fr');
    await expect(page.locator('#g-sent')).toContainText("paul@exemple.fr n'a pas encore de compte, et la demande n'est pas partie. Réessayez plus tard.");
    await expect(page.locator('#g-mem li')).toHaveCount(await page.locator('#g-mem b').count());
    await partager(page, COMPTES.artisan.email); // déjà membre d'une maison : le partage direct marche toujours
    await expect(page.locator('#g-sent')).toContainText(/fait déjà partie|a maintenant accès/);
    const invite = await base.contexte(browser, null), p2 = await invite.newPage();
    await avecPartage(invite, base);
    await p2.goto('/?invite=code-fictif');
    await p2.fill('[name=email]', 'paul@exemple.fr');
    await p2.click('[data-ask]');
    await expect(p2.getByRole('heading')).toHaveText('Demande non envoyée');
    await base.creerCompte('paul@exemple.fr');
    await p2.click('[data-back]');
    await connecter(p2, 'paul@exemple.fr'); // le lien sert toujours
    await expect(p2.locator('#who')).toHaveText('Artisan');
    expect(exceptions).toEqual([]);
  });
});

test('une maison qui passe de l\'appareil au compte garde ses photos et ses pièces jointes', async ({ base, browser }) => {
  const page = await (await base.contexte(browser, 'proprietaire')).newPage();
  await page.goto('/?m=local');
  await expect(page.locator('#plan')).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok, ko) => { const r = indexedDB.open('ma-reno'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
    const tx = db.transaction(['docs', 'blobs'], 'readwrite'), s = tx.objectStore('docs'), f = tx.objectStore('blobs');
    for (const id of ['atache01', 'apiece01', 'adevis01', 'apaye001', 'arange01', 'acalque1', 'aperdu01']) f.put(new Blob([id], { type: 'image/jpeg' }), id);
    s.put({ id: 'l1', n: 'Rez-de-chaussée', h: 2.5, o: 0, ground: true, bg: { url: '/_blob/acalque1' } }, 'house/local/levels/l1');
    s.put({ id: 'r1', lvl: 'l1', n: 'Séjour', type: 'sejour', x: 0, y: 0, w: 4, d: 4, pics: [{ id: 'apiece01', d: '2026-12-01' }] }, 'house/local/rooms/r1');
    s.put({ id: 't1', t: 'Peinture', st: 'todo', pics: [{ id: 'atache01' }], dv: [{ id: 'd1', f: [{ id: 'adevis01', n: 'devis.pdf' }] }], pay: [{ id: 'p1', m: 5, f: [{ id: 'apaye001', n: 'ticket.jpg' }] }] }, 'house/local/tasks/t1');
    s.put({ id: 'ranger', pics: [{ id: 'arange01' }] }, 'house/local/meta/ranger');
    await new Promise((ok) => (tx.oncomplete = ok));
  });
  await page.goto('/');
  await page.locator('.hcard', { hasText: 'Sur cet appareil' }).locator('[data-more]').click();
  await page.click('[data-import]');
  await page.fill('[name=n]', 'Ma reprise');
  await page.click('[type=submit]');
  await expect(page.locator('#bname')).toHaveText('Ma reprise');
  const noms = (await base.sql("select split_part(name, '/', 2) n from storage.objects order by 1")).map((x) => x.n);
  expect(noms).toEqual(['acalque1', 'adevis01', 'apaye001', 'apiece01', 'arange01', 'atache01']); // pas « aperdu01 », cité nulle part
});
