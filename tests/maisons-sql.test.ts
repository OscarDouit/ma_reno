// Migrations 0009 et 0010 (audit passe 4, Q41, Q44, Q63), exécutées avec toutes les autres dans un vrai PostgreSQL embarqué.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
// La base compte les jours à l'heure de Paris, comme les téléphones de France : sans cela, l'essai échoue chaque soir entre minuit à Paris et minuit UTC.
vi.hoisted(() => { process.env.TZ = 'Europe/Paris'; });
import { readFileSync } from 'node:fs';
import { BaseSimulee, COMPTES, MAISON } from '../e2e/base-simulee';
import { watch } from '../src/account/echeances';
import { newsLines, sinceTxt } from '../src/account/nouveautes';
import { DAY, TODAY } from '../src/app/ref';
import { ymd } from '../src/app/state';

const { proprietaire: LEA, coproprietaire: KARIM, artisan: THIERRY, lecteur: SOPHIE } = COMPTES;
const H2 = '20000000-0000-4000-8000-000000000002';
let b: BaseSimulee;
/** Requête faite avec les droits d'un compte (null : personne n'est connecté). */
const en = (uid: string | null, q: string, p: unknown[] = []) => b.db.transaction(async (tx) => {
  await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: uid ?? '' })]);
  await tx.exec('set local role ' + (uid ? 'authenticated' : 'anon'));
  return (await tx.query<any>(q, p)).rows;
});
const attente = (email: string, role = 'artisan', par = LEA.id, maison = MAISON.id, fin = '90 days') =>
  b.sql(`insert into public.pending_members (house_id, email, role, invited_by, expires_at) values ($1, $2, $3, $4, now() + $5::interval)`, [maison, email, role, par, fin]);
const acces = (email: string) => b.sql('select m.house_id, m.role from public.members m join auth.users u on u.id = m.user_id where u.email = $1', [email]);
const reste = async (email: string) => (await b.sql('select 1 from public.pending_members where email = $1', [email])).length;

beforeAll(async () => {
  b = await BaseSimulee.creer();
  await b.sql('insert into public.houses (id, name, created_by) values ($1, $2, $3)', [H2, 'Atelier', SOPHIE.id]);
}, 60_000);
afterAll(() => b.fermer());

describe('invitations en attente (0009)', () => {
  it('à l\'ouverture du compte : la bonne adresse, la bonne maison, le bon rôle', async () => {
    await attente('paul@exemple.fr');
    await b.creerCompte('autre@exemple.fr');
    expect(await acces('autre@exemple.fr')).toEqual([]);
    await b.creerCompte('Paul@Exemple.fr');
    expect(await acces('Paul@Exemple.fr')).toEqual([{ house_id: MAISON.id, role: 'artisan' }]);
    expect(await reste('paul@exemple.fr')).toBe(0);
  });
  it('rien tant que l\'adresse n\'est pas vérifiée', async () => {
    await attente('nina@exemple.fr', 'lecteur');
    await b.sql("insert into auth.users (email, email_confirmed_at) values ('nina@exemple.fr', null)");
    expect(await acces('nina@exemple.fr')).toEqual([]);
    await b.sql("update auth.users set last_sign_in_at = null, email = email where email = 'nina@exemple.fr'");
    expect(await acces('nina@exemple.fr')).toEqual([]);
    await b.sql("update auth.users set email_confirmed_at = now() where email = 'nina@exemple.fr'");
    expect(await acces('nina@exemple.fr')).toEqual([{ house_id: MAISON.id, role: 'lecteur' }]);
  });
  it('ni invitation expirée, ni invitation de quelqu\'un qui n\'a plus le droit de partager', async () => {
    await attente('vieux@exemple.fr', 'artisan', LEA.id, MAISON.id, '-1 day');
    await attente('faux@exemple.fr', 'artisan', THIERRY.id); // un artisan ne partage pas
    await attente('ailleurs@exemple.fr', 'artisan', LEA.id, H2); // Léa n'est pas membre de l'atelier
    await attente('chef@exemple.fr', 'coproprietaire', KARIM.id); // seul le propriétaire nomme un co-propriétaire
    for (const e of ['vieux', 'faux', 'ailleurs', 'chef']) {
      await b.creerCompte(e + '@exemple.fr');
      expect(await acces(e + '@exemple.fr'), e).toEqual([]);
    }
  });
  it('un membre n\'est pas rétrogradé, et un échec n\'empêche pas d\'ouvrir le compte', async () => {
    await attente(KARIM.email, 'lecteur');
    await b.sql('update auth.users set email_confirmed_at = now() where id = $1', [KARIM.id]);
    expect(await acces(KARIM.email)).toEqual([{ house_id: MAISON.id, role: 'coproprietaire' }]);
    await attente('panne@exemple.fr');
    await b.sql(`alter table public.members add constraint panne check (email <> 'panne@exemple.fr')`);
    await b.creerCompte('panne@exemple.fr');
    expect(await acces('panne@exemple.fr')).toEqual([]);
    expect(await reste('panne@exemple.fr')).toBe(1);
    await b.sql('alter table public.members drop constraint panne');
  });
  it('seuls propriétaire et co-propriétaire voient et annulent ; personne n\'écrit depuis le site', async () => {
    await attente('eve@exemple.fr');
    const voit = async (uid: string) => (await en(uid, "select 1 from public.pending_members where email = 'eve@exemple.fr'")).length;
    expect([await voit(LEA.id), await voit(KARIM.id), await voit(THIERRY.id), await voit(SOPHIE.id)]).toEqual([1, 1, 0, 0]);
    await expect(en(null, 'select 1 from public.pending_members')).rejects.toThrow(/permission denied/);
    await en(THIERRY.id, "delete from public.pending_members where email = 'eve@exemple.fr'");
    expect(await reste('eve@exemple.fr')).toBe(1);
    await expect(en(LEA.id, "insert into public.pending_members (house_id, email, role, invited_by) values ($1, 'x@exemple.fr', 'artisan', $2)", [MAISON.id, LEA.id])).rejects.toThrow(/permission denied/);
    await expect(en(LEA.id, "update public.pending_members set role = 'lecteur'")).rejects.toThrow(/permission denied/);
    await en(KARIM.id, "delete from public.pending_members where email = 'eve@exemple.fr'");
    expect(await reste('eve@exemple.fr')).toBe(0);
  });
  it('les deux migrations peuvent être relancées', async () => {
    for (const f of ['0009_invitations_en_attente', '0010_retards_et_nouveautes']) await b.db.exec(readFileSync(`supabase/migrations/${f}.sql`, 'utf8'));
    expect(await en(LEA.id, 'select name from public.house_summaries()')).toEqual([{ name: MAISON.nom }]);
  });
});

const j = (n: number) => ymd(new Date(new Date(TODAY).setDate(new Date(TODAY).getDate() + n)));
describe('retards et échéances (0010)', () => {
  const tasks: Record<string, any>[] = [
    { t: 'Finie', d: j(-60), w: 1, st: 'done', pay: [{ n: 'Solde', m: 100.5, d: j(-1) }, { n: 'Réglé', m: 9, d: j(-9), p: 1 }, { n: 'Réglé aussi', m: 9, d: j(-9), p: true }] },
    { t: 'Finit aujourd\'hui', d: j(-7), w: 1, st: 'doing' }, { t: 'En retard d\'un jour', d: j(-8), w: 1, st: 'doing' },
    { t: 'Sans durée', d: j(-8), st: 'todo' }, { t: 'Demi-semaine', d: j(-4), w: 0.5, st: 'todo' }, { t: 'Demi-semaine juste', d: j(-3), w: 0.5, st: 'todo' },
    { t: 'Date impossible', d: '2026-02-31', w: 'x', st: 'todo', pay: [{ m: 5, d: '' }, { m: 5, d: 'demain' }, { m: 5 }] }, { t: 'Paiements illisibles', pay: 'non', st: 'todo' },
    { t: 'Commence dans 5 jours', d: j(5), w: 2, st: 'todo', pay: [{ n: '', m: 30, d: j(5) }, { n: 'Acompte', m: 40, d: j(-3) }] },
  ];
  it.each([[tasks], [tasks.slice(0, 2)], [[{ t: 'A', d: j(3), st: 'todo', pay: [{ n: 'Avance', m: 12.5, d: j(0) }] }]], [[]]])('la base compte comme l\'application', async (ts) => {
    await b.sql("delete from public.docs where coll = 'tasks'");
    for (const [i, t] of ts.entries()) await b.sql("insert into public.docs (house_id, coll, id, data) values ($1, 'tasks', $2, $3::text::jsonb)", [MAISON.id, 't' + i, JSON.stringify(t)]);
    const [r] = await en(LEA.id, 'select late_pays, late_amount::float, late_tasks, next from public.house_summaries()');
    expect(r).toEqual(watch(ts));
  });
  it('compte ce qu\'il faut', () => {
    expect(watch(tasks)).toEqual({ late_pays: 2, late_amount: 140.5, late_tasks: 3, next: { k: 'task', t: 'Commence dans 5 jours', d: j(5) } });
    expect(DAY).toBe(864e5);
  });
});

describe('nouveautés (0010)', () => {
  it('compte les ajouts, modifications et suppressions des autres, pour un membre seulement', async () => {
    await b.sql("delete from public.docs where coll = 'tasks'");
    await b.sql("update auth.users set raw_user_meta_data = '{\"name\":\"Léa\"}' where id = $1", [LEA.id]);
    await b.ecrire('proprietaire', 'tasks', 'vieux', { t: 'Ancienne' });
    await b.ecrire('proprietaire', 'tasks', 'parti', { t: 'Ancienne aussi' });
    await new Promise((r) => setTimeout(r, 20));
    const [{ n: avant }] = await b.sql<any>('select clock_timestamp() n');
    await new Promise((r) => setTimeout(r, 20));
    await b.ecrire('proprietaire', 'tasks', 'a', { t: 'A' });
    await b.ecrire('proprietaire', 'tasks', 'b', { t: 'B' });
    await b.ecrire('coproprietaire', 'tasks', 'b', { t: 'B2' }); // retouchée par Karim : reste un ajout de Léa
    await b.ecrire('proprietaire', 'tasks', 'vieux', { t: 'Changée' });
    await b.ecrire('proprietaire', 'tasks', 'parti', null);
    await b.ecrire('proprietaire', 'tasks', 'essai', { t: 'E' });
    await b.ecrire('proprietaire', 'tasks', 'essai', null); // ajoutée puis retirée : rien à dire
    const lu = (uid: string) => en(uid, 'select * from public.house_news($1, $2)', [MAISON.id, avant]);
    expect(await lu(KARIM.id)).toEqual([{ who: 'Léa', coll: 'tasks', added: 2, changed: 1, removed: 1 }]);
    expect(await lu(LEA.id)).toEqual([]);
    expect(await lu((await b.sql<any>("select id from auth.users where email = 'autre@exemple.fr'"))[0].id)).toEqual([]);
    await expect(en(null, 'select * from public.house_news($1, now())', [MAISON.id])).rejects.toThrow(/permission denied/);
    // l'auteur et la date viennent du serveur, pas de la requête
    await en(KARIM.id, "update public.docs set created_by = $1, created_at = '2000-01-01' where id = 'a'", [KARIM.id]);
    expect((await b.sql("select created_by, created_at > '2020-01-01' as ok from public.docs where id = 'a'"))[0]).toEqual({ created_by: LEA.id, ok: true });
  });
  it('le dit en une phrase', () => {
    const r = (who: string | null, coll: string, added = 0, changed = 0, removed = 0) => ({ who, coll, added, changed, removed });
    expect(newsLines([r('Léa', 'tasks', 2)])).toEqual(['Léa a ajouté 2 tâches']);
    expect(newsLines([r('Léa', 'rooms', 1, 1), r('Léa', 'tasks', 2)])).toEqual(['Léa a ajouté 2 tâches, 1 pièce et modifié 1 pièce']);
    expect(newsLines([r('Léa', 'tasks', 1, 3, 2), r(null, 'meta', 0, 1)], 1)).toEqual(['Léa a ajouté 1 tâche et fait 5 autres changements', 'Un ancien membre a modifié 1 réglage de la maison']);
    expect(newsLines([])).toEqual([]);
  });
  it('dit depuis quand', () => {
    const now = new Date(2026, 11, 23, 15, 0);
    expect(sinceTxt(new Date(2026, 11, 23, 9, 5).toISOString(), now)).toBe('Depuis 9 h 05');
    expect(sinceTxt(new Date(2026, 11, 22, 23, 0).toISOString(), now)).toBe('Depuis hier');
    expect(sinceTxt(new Date(2026, 11, 19).toISOString(), now)).toBe('Depuis samedi');
    expect(sinceTxt(new Date(2026, 11, 1).toISOString(), now)).toBe('Depuis le 1er décembre');
  });
});
