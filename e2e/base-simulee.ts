import { test as base0, type Browser, type BrowserContext, type BrowserContextOptions, type Route, type WebSocketRoute } from '@playwright/test';
import { PGlite, type Transaction } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { ADRESSE_FICTIVE, CLE_FICTIVE, CLE_SECRETE_FICTIVE } from './preparation';

// Base simulée : comptes et partage, sans jamais joindre la vraie base.
// Un vrai PostgreSQL embarqué (PGlite) reçoit toutes les migrations du dépôt, donc les vraies règles d'accès.
// Il est servi à la place de https://base.exemple.invalid : HTTP (données, comptes, fichiers) et temps réel.
//
//   import { test, expect } from './base-simulee';
//   test('…', async ({ base, browser }) => {
//     const ctx = await base.contexte(browser, 'artisan'), page = await ctx.newPage();   // déjà connecté
//     await page.goto(base.url);                                                          // la maison partagée
//     expect((await base.doc('tasks', 't-elec')).st).toBe('done');                        // ce que la base contient
//   });
//
// Aussi : base.ecrire('coproprietaire', …) (l'autre personne modifie), base.couper() et base.retablir() (réseau),
// base.panne (erreurs choisies), base.avantReponse (agir pendant un envoi), base.requetes (journal des envois), base.sql(…) (accès direct, sans règles).
// Imités et non réels : mots de passe, jetons, stockage des fichiers. Pas servis : e-mails et fonctions de api/ ;
// base.requeteServeur(…) répond à une fonction de api/ exécutée dans le test (exemple : e2e/lot-3e.spec.ts).

export type Compte = 'proprietaire' | 'coproprietaire' | 'maitre_oeuvre' | 'artisan' | 'lecteur';
export type Json = Record<string, any>;
export const MOT_DE_PASSE = 'mot-de-passe-fictif';
export const COMPTES: Record<Compte, { id: string; email: string }> = {
  proprietaire: { id: '10000000-0000-4000-8000-000000000001', email: 'lea@exemple.fr' },
  coproprietaire: { id: '10000000-0000-4000-8000-000000000002', email: 'karim@exemple.fr' },
  artisan: { id: '10000000-0000-4000-8000-000000000003', email: 'thierry@exemple.fr' },
  lecteur: { id: '10000000-0000-4000-8000-000000000004', email: 'sophie@exemple.fr' },
  maitre_oeuvre: { id: '10000000-0000-4000-8000-000000000005', email: 'nadia@exemple.fr' },
};
export const MAISON = { id: '20000000-0000-4000-8000-000000000001', nom: 'Maison des Lilas' };

/** Contenu de la maison partagée : un niveau, trois pièces collées, deux ouvertures, trois tâches. */
export const CONTENU: Record<string, Json[]> = {
  meta: [{ id: 'house', name: MAISON.nom, env: 30000, marge: 10, devis: [], aides: [] }],
  levels: [{ id: 'l1', n: 'Rez-de-chaussée', h: 2.5, o: 0, ground: true }],
  rooms: [
    { id: 'r-sejour', lvl: 'l1', n: 'Séjour', type: 'sejour', x: 0, y: 0, w: 5, d: 4, cond: 'renover', notes: '', floor: '' },
    { id: 'r-cuisine', lvl: 'l1', n: 'Cuisine', type: 'cuisine', x: 5, y: 0, w: 3, d: 4, cond: 'renover', notes: '', floor: '' },
    { id: 'r-chambre', lvl: 'l1', n: 'Chambre', type: 'chambre', x: 0, y: 4, w: 5, d: 3, cond: 'renover', notes: '', floor: '' },
  ],
  openings: [
    { id: 'o-porte', lvl: 'l1', kind: 'porte', dir: 'v', x: 5, y: 2, w: 0.83, h: 2.04, sill: 0, hinge: 0, side: 1, cond: 'renover', notes: '' },
    { id: 'o-fenetre', lvl: 'l1', kind: 'fenetre', dir: 'h', x: 2.5, y: 0, w: 1.2, h: 1.25, sill: 0.9, hinge: 0, side: 1, cond: 'renover', notes: '' },
  ],
  tasks: [
    { id: 't-demol', t: 'Démolition des cloisons', lot: 'demol', rooms: ['r-sejour'], d: '2026-09-07', w: 2, b: 2000, s: 2000, st: 'done', a: 'Nous-mêmes' },
    { id: 't-elec', t: 'Électricité du séjour', lot: 'elec', rooms: ['r-sejour', 'r-cuisine'], d: '2026-12-14', w: 4, b: 5000, s: 1500, st: 'todo', a: 'Élec Exemple', mb: '10000000-0000-4000-8000-000000000003', // confiée à l'artisan
      pay: [{ id: 'p-acompte', n: 'Acompte', m: 1500, d: '2026-12-01', p: true, pd: '2026-12-01' }, { id: 'p-solde', n: 'Solde', m: 3500, d: '2027-02-01', p: false }] },
    { id: 't-peint', t: 'Peinture', lot: 'peint', rooms: ['r-chambre'], d: '2027-03-01', w: 2, b: 1200, s: 0, st: 'todo', a: '' },
  ],
};

/** Ce que Supabase fournit avant les migrations : rôles, comptes, fichiers, publication du temps réel. */
const SOCLE = `
create role anon; create role authenticated; create role service_role bypassrls;
grant usage on schema public to anon, authenticated, service_role;
create schema auth; grant usage on schema auth to anon, authenticated, service_role;
create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, encrypted_password text,
  raw_user_meta_data jsonb not null default '{}', email_confirmed_at timestamptz default now(), last_sign_in_at timestamptz, created_at timestamptz not null default now());
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select auth.jwt() ->> 'role' $$;
create schema storage; grant usage on schema storage to anon, authenticated, service_role;
create table storage.buckets (id text primary key, name text not null, public boolean default false, file_size_limit bigint);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id), name text not null,
  owner uuid default auth.uid(), metadata jsonb, created_at timestamptz default now(), unique (bucket_id, name));
alter table storage.objects enable row level security;
grant select, insert, update, delete on storage.objects to authenticated, service_role;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
create publication supabase_realtime;`;

/** Journal des changements des tables publiées, relu après chaque écriture pour le temps réel. */
const JOURNAL = `
create schema simulation;
create table simulation.journal (n bigserial primary key, tbl text, type text, ligne jsonb, ancienne jsonb);
create function simulation.noter() returns trigger language plpgsql security definer as $$
begin
  insert into simulation.journal (tbl, type, ligne, ancienne) values (tg_table_name, tg_op,
    case when tg_op <> 'DELETE' then to_jsonb(new) end, case when tg_op <> 'INSERT' then to_jsonb(old) end);
  return null;
end $$;
do $$ declare t record; begin
  for t in select tablename from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' loop
    execute format('create trigger simulation_journal after insert or update or delete on public.%I for each row execute function simulation.noter()', t.tablename);
  end loop;
end $$;`;

type Requete = { methode: string; chemin: string; corps: any; compte: string | null; statut: number };
type Appel = { methode: string; chemin: string; q: URLSearchParams; corps: any; brut: Buffer | null; entetes: Record<string, string>; uid: string | null; jeton: string | null };
type Reponse = { statut: number; corps?: unknown; brut?: { octets: Buffer; type: string } };
type Abonnement = { id: number; table: string; event: string; filtre?: string };
type Canal = { ws: WebSocketRoute; joinRef: string; topic: string; uid: string; abos: Abonnement[] };

/** Requête que l'application n'envoyait pas quand ce fichier a été écrit : à ajouter ici plutôt qu'à contourner. */
class NonPrevu extends Error {}
const nom = (s: string) => { if (!/^\w+$/.test(s)) throw new NonPrevu(`nom « ${s} »`); return `"${s}"`; };
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class BaseSimulee {
  readonly url = '/?m=' + MAISON.id;
  /** Toutes les requêtes reçues, dans l'ordre. */
  readonly requetes: Requete[] = [];
  /** Requêtes refusées parce que la simulation ne les connaît pas ; la fixture échoue s'il y en a. */
  readonly nonPrevues: string[] = [];
  /** Requêtes vers une autre adresse que localhost et la base simulée ; la fixture échoue s'il y en a. */
  readonly sorties: string[] = [];
  /** Erreur choisie : renvoyer un statut HTTP (500…) pour les requêtes voulues, rien pour les autres. */
  panne: ((r: { methode: string; chemin: string; corps: any }) => number | undefined) | null = null;
  /** Appelé quand la base a traité une requête, avant que la page reçoive la réponse : pour jouer ce qui arrive entre les deux. */
  avantReponse: ((r: { methode: string; chemin: string; corps: any }) => Promise<void>) | null = null;
  /** Délai ajouté à chaque réponse, en ms. */
  latence = 0;

  private coupe = false;
  private jetons = new Map<string, string>(); // jeton d'accès ou de renouvellement -> compte
  private colonnes = new Map<string, string>(); // table.colonne -> type
  private fichiers = new Map<string, { octets: Buffer; type: string }>();
  private canaux: Canal[] = [];
  private sockets = new Set<WebSocketRoute>();
  private contextes = new Set<BrowserContext>();
  private file: Promise<unknown> = Promise.resolve();
  private numero = 0;
  private liens = new Set<string>(); // jetons d'e-mail déjà utilisés

  private constructor(readonly db: PGlite) {}

  /** `jusqua` : s'arrêter à une migration (« 0008 »), pour tester l'application avant l'exécution des suivantes. */
  static async creer({ jusqua = '9999', contenu = CONTENU } = {}) {
    const db = new PGlite(), b = new BaseSimulee(db);
    await db.exec(SOCLE);
    for (const f of readdirSync('supabase/migrations').filter((x) => x.endsWith('.sql') && x.slice(0, 4) <= jusqua).sort())
      await db.exec(readFileSync('supabase/migrations/' + f, 'utf8')).catch((e) => { throw new Error(`Migration ${f} : ${e.message}`); });
    const cols = await db.query<Json>(`select c.relname t, a.attname c, format_type(a.atttypid, null) ty from pg_attribute a
      join pg_class c on c.oid = a.attrelid where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v') and a.attnum > 0 and not a.attisdropped`);
    for (const r of cols.rows) b.colonnes.set(r.t + '.' + r.c, r.ty);
    for (const c of Object.values(COMPTES)) await b.creerCompte(c.email, c.id);
    await db.query('insert into public.houses (id, name, created_by) values ($1, $2, $3)', [MAISON.id, MAISON.nom, COMPTES.proprietaire.id]);
    for (const role of ['coproprietaire', 'artisan', 'lecteur', ...(jusqua >= '0011' ? ['maitre_oeuvre' as const] : [])] as const)
      await db.query('insert into public.members (house_id, user_id, role, email) values ($1, $2, $3, $4)', [MAISON.id, COMPTES[role].id, role, COMPTES[role].email]);
    for (const [coll, docs] of Object.entries(contenu))
      for (const { id, ...d } of docs)
        await db.query('insert into public.docs (house_id, coll, id, data) values ($1, $2, $3, $4::text::jsonb)', [MAISON.id, coll, id, JSON.stringify({ ...d, id })]);
    await db.exec(JOURNAL);
    return b;
  }

  async fermer() {
    for (const c of this.contextes) await c.close().catch(() => {});
    await this.file.catch(() => {});
    await this.db.close();
  }

  // ---------------------------------------------------------------- pour les tests
  /** Navigateur neuf branché sur la base simulée, connecté au compte (null : personne n'est connecté). */
  async contexte(browser: Browser, compte: Compte | null, options: BrowserContextOptions = {}): Promise<BrowserContext> {
    const session = compte && this.session(COMPTES[compte].id, COMPTES[compte].email);
    const ctx = await browser.newContext({
      ...options,
      ...(session ? { storageState: { cookies: [], origins: [{ origin: 'http://localhost:4173', localStorage: [{ name: 'mareno.bienvenue', value: '1' }, { name: 'sb-base-auth-token', value: JSON.stringify(session) }] }] } } : {}),
    });
    await this.brancher(ctx);
    return ctx;
  }
  /** Sert la base simulée aux pages d'un navigateur déjà créé. */
  async brancher(ctx: BrowserContext) {
    this.contextes.add(ctx);
    ctx.on('close', () => this.contextes.delete(ctx));
    ctx.on('request', (r) => { if (/^(https?|wss?):/.test(r.url()) && new URL(r.url()).hostname !== 'localhost' && !r.url().startsWith(ADRESSE_FICTIVE)) this.sorties.push(r.url()); });
    await ctx.route(ADRESSE_FICTIVE + '/**', (r) => this.http(r).catch(() => {})); // page fermée pendant la réponse
    await ctx.routeWebSocket(ADRESSE_FICTIVE.replace('https', 'wss') + '/**', (ws) => this.tempsReel(ws));
    if (this.coupe) await ctx.setOffline(true);
  }
  /** Coupe le réseau de tous les navigateurs : pages, base et temps réel. */
  async couper() {
    this.coupe = true;
    for (const c of this.contextes) await c.setOffline(true);
    this.canaux = [];
    for (const ws of this.sockets) await ws.close().catch(() => {});
    this.sockets.clear();
  }
  async retablir() {
    this.coupe = false;
    for (const c of this.contextes) await c.setOffline(false);
  }
  /** Contenu d'un élément de la maison, tel que la base le garde ; null s'il est absent ou supprimé. */
  async doc(coll: string, id: string): Promise<Json | null> {
    return (await this.sql('select data from public.docs where house_id = $1 and coll = $2 and id = $3 and not deleted', [MAISON.id, coll, id]))[0]?.data ?? null;
  }
  /** Quelqu'un d'autre écrit (ou supprime, avec null) avec ses propres droits ; les pages ouvertes le reçoivent en temps réel. */
  async ecrire(compte: Compte, coll: string, id: string, data: Json | null) {
    await this.enTant(COMPTES[compte].id, (tx) => tx.query(
      `insert into public.docs (house_id, coll, id, data, deleted, client) values ($1, $2, $3, $4::text::jsonb, $5, 'autre-appareil')
       on conflict (house_id, coll, id) do update set data = excluded.data, deleted = excluded.deleted, client = excluded.client`,
      [MAISON.id, coll, id, data && JSON.stringify(data), !data]));
    await this.diffuser();
  }
  /** SQL direct, sans règles d'accès. */
  async sql<T = Json>(q: string, params: unknown[] = []): Promise<T[]> {
    const { rows } = await this.db.query<T>(q, params as any[]);
    await this.diffuser();
    return rows;
  }
  async creerCompte(email: string, id: string = crypto.randomUUID()) {
    await this.db.query('insert into auth.users (id, email, encrypted_password) values ($1, $2, $3)', [id, email, MOT_DE_PASSE]);
    return id;
  }
  /** Requête d'une fonction de api/ exécutée dans le test : à mettre à la place de `fetch`. Accepte la clé secrète fictive. */
  async requeteServeur(entree: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const r = new Request(entree, init), u = new URL(r.url);
    if (u.origin !== ADRESSE_FICTIVE) { this.sorties.push(r.url); throw new TypeError('fetch failed'); }
    const texte = await r.text(), entetes = Object.fromEntries(r.headers), jeton = (entetes.authorization ?? '').replace(/^Bearer /, '');
    const rep = await this.repondre({ methode: r.method, chemin: u.pathname, q: u.searchParams, corps: texte ? JSON.parse(texte) : null, brut: null, entetes,
      uid: this.jetons.get(jeton) ?? null, jeton: jeton || null });
    if (r.method !== 'GET') await this.diffuser();
    return new Response(rep.corps === undefined ? null : JSON.stringify(rep.corps), { status: rep.statut, headers: { 'content-type': 'application/json' } });
  }

  // ---------------------------------------------------------------- comptes
  private session(id: string, email: string) {
    const exp = Math.floor(Date.now() / 1000) + 3600, n = ++this.numero;
    const access_token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: id, email, role: 'authenticated', aud: 'authenticated', exp, session_id: String(n) })}.${b64('fictif')}`;
    const refresh_token = 'renouvellement-' + n;
    this.jetons.set(access_token, id).set(refresh_token, id);
    return { access_token, refresh_token, token_type: 'bearer', expires_in: 3600, expires_at: exp, user: this.personne(id, email) };
  }
  private personne(id: string, email: string) {
    return { id, email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, identities: [], created_at: '2026-01-01T00:00:00Z' };
  }
  private async compteDe(id: string | null | undefined) {
    return id ? (await this.db.query<Json>('select id, email, encrypted_password from auth.users where id = $1', [id])).rows[0] : undefined;
  }
  private async auth(a: Appel): Promise<Reponse> {
    const chemin = a.chemin.replace('/auth/v1', ''), refus = (statut: number, error_code: string, msg: string) => ({ statut, corps: { code: statut, error_code, msg } });
    if (chemin === '/token') {
      const type = a.q.get('grant_type');
      if (type === 'password') {
        const u = (await this.db.query<Json>('select id, email from auth.users where lower(email) = lower($1) and encrypted_password = $2', [a.corps.email, a.corps.password])).rows[0];
        return u ? { statut: 200, corps: this.session(u.id, u.email) } : refus(400, 'invalid_credentials', 'Invalid login credentials');
      }
      if (type === 'refresh_token') {
        const u = await this.compteDe(this.jetons.get(a.corps.refresh_token));
        return u ? { statut: 200, corps: this.session(u.id, u.email) } : refus(400, 'refresh_token_not_found', 'Invalid Refresh Token');
      }
    }
    if (chemin === '/admin/users' && a.methode === 'GET' && a.jeton === CLE_SECRETE_FICTIVE) {
      const { rows } = await this.db.query<Json>('select id, email, email_confirmed_at, last_sign_in_at from auth.users order by created_at');
      return { statut: 200, corps: { users: +(a.q.get('page') || 1) > 1 ? [] : rows, aud: 'authenticated' } };
    }
    if (chemin === '/user' && ['GET', 'PUT'].includes(a.methode)) {
      const u = await this.compteDe(a.uid);
      if (!u) return refus(403, 'bad_jwt', 'invalid JWT');
      if (a.methode === 'PUT' && a.corps.password) await this.db.query('update auth.users set encrypted_password = $2 where id = $1', [u.id, a.corps.password]);
      return { statut: 200, corps: this.personne(u.id, u.email) };
    }
    if (chemin === '/logout') { if (a.jeton) this.jetons.delete(a.jeton); return { statut: 204 }; }
    if (chemin === '/recover') return { statut: 200, corps: {} }; // aucun e-mail ne part
    if (chemin === '/verify' && a.methode === 'POST') { // lien d'un e-mail : son jeton est « lien-<adresse> », et ne sert qu'une fois
      const u = this.liens.has(a.corps.token_hash) ? undefined : (await this.db.query<Json>("select id, email from auth.users where 'lien-' || email = $1", [a.corps.token_hash])).rows[0];
      this.liens.add(a.corps.token_hash);
      return u ? { statut: 200, corps: this.session(u.id, u.email) } : refus(403, 'otp_expired', 'Email link is invalid or has expired');
    }
    throw new NonPrevu('compte');
  }

  // ---------------------------------------------------------------- données (API REST de Supabase)
  private enTant<T>(uid: string | null, fn: (tx: Transaction) => Promise<T>, role = uid ? 'authenticated' : 'anon'): Promise<T> {
    return this.db.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: uid ?? '', role })]);
      await tx.exec('set local role ' + role);
      return fn(tx);
    }) as Promise<T>;
  }
  private typeDe(table: string, col: string) {
    const t = this.colonnes.get(table + '.' + col);
    if (!t) throw Object.assign(new Error(`column ${table}.${col} does not exist`), { code: '42703' });
    return t;
  }
  private filtres(table: string, q: URLSearchParams, params: unknown[]) {
    const OPS: Record<string, string> = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=', like: 'like', ilike: 'ilike' }, out: string[] = [];
    for (const [cle, val] of q) {
      if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(cle)) continue;
      const c = 't.' + nom(cle), ty = this.typeDe(table, cle), [, non, op, v] = /^(not\.)?(\w+)\.([\s\S]*)$/.exec(val) ?? [];
      const p = (x: string) => `$${params.push(x)}::text::${ty}`;
      let s: string;
      if (op === 'is' && /^(null|true|false)$/.test(v)) s = `${c} is ${v}`;
      else if (op === 'in') s = `${c} in (${[...v.slice(1, -1).matchAll(/"((?:[^"\\]|\\.)*)"|([^,]+)/g)].map((m) => p(m[1] !== undefined ? m[1].replace(/\\(.)/g, '$1') : m[2])).join() || 'null'})`;
      else if (op && OPS[op]) s = `${c} ${OPS[op]} ${p(op.endsWith('like') ? v.replace(/\*/g, '%') : v)}`;
      else throw new NonPrevu(`filtre ${cle}=${val}`);
      out.push(non ? `not (${s})` : s);
    }
    return out.length ? ' where ' + out.join(' and ') : '';
  }
  /** Colonnes demandées, avec une table liée par clé étrangère : « role,houses(id,name) ». */
  private async choix(table: string, select: string) {
    const out: string[] = [];
    for (const m of (select.replace(/\s/g, '') || '*').matchAll(/([^,()]+)(?:\(([^()]*)\))?/g)) {
      if (m[1] === '*') out.push('t.*');
      else if (m[2] === undefined) { this.typeDe(table, m[1]); out.push('t.' + nom(m[1])); }
      else {
        const fk = (await this.db.query<Json>(`select a.attname c, b.attname r from pg_constraint k join pg_attribute a on a.attrelid = k.conrelid and a.attnum = k.conkey[1]
          join pg_attribute b on b.attrelid = k.confrelid and b.attnum = k.confkey[1] where k.contype = 'f' and k.conrelid = to_regclass($1) and k.confrelid = to_regclass($2)`, ['public.' + table, 'public.' + m[1]])).rows[0];
        if (!fk) throw new NonPrevu(`table liée ${m[1]}`);
        out.push(`(select to_jsonb(e) from (select ${m[2].split(',').map((c) => (c === '*' ? '*' : nom(c))).join()} from public.${nom(m[1])} l where l.${nom(fk.r)} = t.${nom(fk.c)}) e) as ${nom(m[1])}`);
      }
    }
    return out.join(', ');
  }
  private async rest(a: Appel): Promise<Reponse> {
    const chemin = a.chemin.replace('/rest/v1/', ''), prefer = a.entetes.prefer ?? '', params: unknown[] = [];
    if (chemin.startsWith('rpc/')) return this.fonction(chemin.slice(4), a);
    const table = chemin, T = 'public.' + nom(table);
    if (![...this.colonnes.keys()].some((k) => k.startsWith(table + '.'))) return { statut: 404, corps: { code: 'PGRST205', message: `Could not find the table 'public.${table}'` } };
    if (/count=/.test(prefer)) throw new NonPrevu('comptage');
    const rendre = a.methode === 'GET' || prefer.includes('return=representation');
    const cols = rendre ? await this.choix(table, a.q.get('select') ?? '*') : '';
    let sql: string;
    if (a.methode === 'GET') {
      sql = `select ${cols} from ${T} t${this.filtres(table, a.q, params)}`;
      const ordre = a.q.get('order')?.split(',').map((o) => { const [c, ...m] = o.split('.'); return `t.${nom(c)}${m.includes('desc') ? ' desc' : ''}${m.includes('nullsfirst') ? ' nulls first' : m.includes('nullslast') ? ' nulls last' : ''}`; });
      if (ordre) sql += ' order by ' + ordre.join();
      sql += ` limit ${Math.min(+(a.q.get('limit') ?? 1000), 1000)} offset ${+(a.q.get('offset') ?? 0)}`; // 1 000 lignes au plus, comme Supabase
    } else if (a.methode === 'POST') {
      const lignes: Json[] = Array.isArray(a.corps) ? a.corps : [a.corps], ks = [...new Set(lignes.flatMap(Object.keys))];
      ks.forEach((k) => this.typeDe(table, k));
      params.push(JSON.stringify(lignes));
      sql = `insert into ${T} as t (${ks.map(nom).join()}) select ${ks.map(nom).join()} from jsonb_populate_recordset(null::${T}, $1::text::jsonb)`;
      const conflit = a.q.get('on_conflict')?.split(',').map(nom).join();
      if (prefer.includes('resolution=')) {
        if (!conflit) throw new NonPrevu('upsert sans onConflict');
        sql += ` on conflict (${conflit}) do ` + (prefer.includes('ignore-duplicates') ? 'nothing' : 'update set ' + ks.map((k) => `${nom(k)} = excluded.${nom(k)}`).join());
      }
    } else if (a.methode === 'PATCH') {
      const ks = Object.keys(a.corps); ks.forEach((k) => this.typeDe(table, k));
      params.push(JSON.stringify(a.corps));
      sql = `update ${T} t set ${ks.map((k) => `${nom(k)} = v.${nom(k)}`).join()} from jsonb_populate_record(null::${T}, $1::text::jsonb) v${this.filtres(table, a.q, params)}`;
    } else if (a.methode === 'DELETE') sql = `delete from ${T} t${this.filtres(table, a.q, params)}`;
    else throw new NonPrevu('méthode');
    if (a.methode !== 'GET' && rendre) sql += ' returning ' + cols;
    const lignes = await this.enTant(a.uid, async (tx) => {
      if (!rendre) { await tx.query(sql, params as any[]); return []; }
      return (await tx.query<{ r: Json }>(`with q as (${sql}) select to_jsonb(q) r from q`, params as any[])).rows.map((x) => x.r);
    }, a.jeton === CLE_SECRETE_FICTIVE ? 'service_role' : undefined);
    const ok = a.methode === 'POST' ? 201 : 200;
    if (!rendre) return { statut: a.methode === 'POST' ? 201 : 204 };
    if ((a.entetes.accept ?? '').includes('vnd.pgrst.object'))
      return lignes.length === 1 ? { statut: ok, corps: lignes[0] } : { statut: 406, corps: { code: 'PGRST116', message: 'Cannot coerce the result to a single JSON object', details: `The result contains ${lignes.length} rows` } };
    return { statut: ok, corps: lignes };
  }
  private async fonction(fn: string, a: Appel): Promise<Reponse> {
    const p = (await this.db.query<Json>(`select proretset s, prorettype::regtype::text t from pg_proc where pronamespace = 'public'::regnamespace and proname = $1`, [fn])).rows[0];
    if (!p) return { statut: 404, corps: { code: 'PGRST202', message: `Could not find the function public.${fn}` } };
    const args = Object.entries(a.corps ?? {}), appel = `public.${nom(fn)}(${args.map(([k], i) => `${nom(k)} => $${i + 1}`).join()})`, vals = args.map(([, v]) => v) as any[];
    return this.enTant(a.uid, async (tx) => {
      if (p.s) return { statut: 200, corps: (await tx.query<Json>(`select to_jsonb(r) r from ${appel} r`, vals)).rows.map((x) => x.r) };
      const { rows } = await tx.query<Json>(p.t === 'void' ? `select ${appel}` : `select to_jsonb(${appel}) r`, vals);
      return p.t === 'void' ? { statut: 204 } : { statut: 200, corps: rows[0].r };
    });
  }

  // ---------------------------------------------------------------- fichiers
  private async stockage(a: Appel): Promise<Reponse> {
    const chemin = decodeURIComponent(a.chemin.replace('/storage/v1/object/', '')), absent = { statut: 400, corps: { statusCode: '404', error: 'not_found', message: 'Object not found' } };
    if (a.methode === 'POST' && chemin.startsWith('list/')) {
      const pre = String(a.corps.prefix ?? '').replace(/\/?$/, '/');
      const noms = await this.enTant(a.uid, async (tx) => (await tx.query<Json>('select id, name, created_at from storage.objects where bucket_id = $1 and starts_with(name, $2) order by name', [chemin.slice(5), pre])).rows);
      return { statut: 200, corps: noms.map((f) => ({ ...f, name: f.name.slice(pre.length) })) };
    }
    const [, seau, objet] = /^(?:authenticated\/)?([^/]+)\/?(.*)$/.exec(chemin)!;
    if (a.methode === 'DELETE' && !objet) {
      const faits = await this.enTant(a.uid, async (tx) => (await tx.query<Json>('delete from storage.objects where bucket_id = $1 and name = any($2::text[]) returning name', [seau, a.corps.prefixes])).rows);
      faits.forEach((f) => this.fichiers.delete(seau + '/' + f.name));
      return { statut: 200, corps: faits };
    }
    if (a.methode === 'POST' || a.methode === 'PUT') {
      const maj = a.methode === 'PUT' || a.entetes['x-upsert'] === 'true';
      await this.enTant(a.uid, (tx) => tx.query(`insert into storage.objects (bucket_id, name) values ($1, $2)${maj ? ' on conflict (bucket_id, name) do nothing' : ''}`, [seau, objet]));
      this.fichiers.set(seau + '/' + objet, corpsDeFichier(a));
      return { statut: 200, corps: { Id: objet, Key: seau + '/' + objet } };
    }
    if (a.methode === 'GET') {
      const lisible = await this.enTant(a.uid, async (tx) => (await tx.query('select 1 from storage.objects where bucket_id = $1 and name = $2', [seau, objet])).rows.length), f = this.fichiers.get(seau + '/' + objet);
      return lisible && f ? { statut: 200, brut: f } : absent;
    }
    throw new NonPrevu('fichier');
  }

  // ---------------------------------------------------------------- HTTP
  private async http(route: Route) {
    const r = route.request(), u = new URL(r.url()), entetes = r.headers(), brut = r.postDataBuffer();
    if (this.latence) await attendre(this.latence);
    if (this.coupe) return route.abort('internetdisconnected');
    let corps: any = null;
    if (brut && /json/.test(entetes['content-type'] ?? '')) corps = JSON.parse(brut.toString());
    const jeton = (entetes.authorization ?? '').replace(/^Bearer /, ''), uid = this.jetons.get(jeton) ?? null;
    const a: Appel = { methode: r.method(), chemin: u.pathname, q: u.searchParams, corps, brut, entetes, uid, jeton: jeton || null };
    let rep: Reponse;
    const panne = this.panne?.(a);
    if (panne) rep = { statut: panne, corps: { code: String(panne), message: 'Panne simulée' } };
    else if (jeton && jeton !== CLE_FICTIVE && !uid && !u.pathname.startsWith('/auth/')) rep = { statut: 401, corps: { code: 'PGRST301', message: 'JWT expired' } };
    else rep = await this.repondre(a);
    this.requetes.push({ methode: a.methode, chemin: u.pathname + u.search, corps, compte: uid && (Object.entries(COMPTES).find(([, c]) => c.id === uid)?.[0] ?? uid), statut: rep.statut });
    await this.avantReponse?.(a);
    const headers = { 'access-control-allow-origin': '*', 'access-control-expose-headers': '*' };
    if (rep.brut) await route.fulfill({ status: rep.statut, headers, contentType: rep.brut.type, body: rep.brut.octets });
    else if (rep.corps === undefined) await route.fulfill({ status: rep.statut, headers });
    else await route.fulfill({ status: rep.statut, headers, json: rep.corps });
    if (a.methode !== 'GET') await this.diffuser();
  }
  private async repondre(a: Appel): Promise<Reponse> {
    try {
      if (a.chemin.startsWith('/auth/v1/')) return await this.auth(a);
      if (a.chemin.startsWith('/rest/v1/')) return await this.rest(a);
      if (a.chemin.startsWith('/storage/v1/object/')) return await this.stockage(a);
      throw new NonPrevu('adresse');
    } catch (e: any) {
      if (e instanceof NonPrevu) {
        this.nonPrevues.push(`${a.methode} ${a.chemin}?${a.q} : ${e.message}`);
        return { statut: 501, corps: { code: 'simulation', message: 'Base simulée, requête non prévue : ' + e.message } };
      }
      // Mêmes statuts que l'API de Supabase
      const c = String(e.code ?? ''), statut = c === '42501' ? (a.uid ? 403 : 401) : c === '23505' || c === '23503' ? 409 : /^[0-9A-Z]{5}$/.test(c) ? 400 : 500;
      return { statut, corps: { code: c, message: e.message, details: e.detail ?? null, hint: e.hint ?? null } };
    }
  }

  // ---------------------------------------------------------------- temps réel
  private tempsReel(ws: WebSocketRoute) {
    if (this.coupe) { ws.close().catch(() => {}); return; }
    this.sockets.add(ws);
    ws.onClose(() => { this.sockets.delete(ws); this.canaux = this.canaux.filter((c) => c.ws !== ws); });
    ws.onMessage((m) => {
      const [joinRef, ref, topic, ev, p] = JSON.parse(String(m)), ok = (response: unknown = {}) => ws.send(JSON.stringify([joinRef, ref, topic, 'phx_reply', { status: 'ok', response }]));
      if (ev === 'phx_join') {
        const uid = this.jetons.get(p.access_token);
        if (!uid) { ws.send(JSON.stringify([joinRef, ref, topic, 'phx_reply', { status: 'error', response: { reason: 'jeton refusé' } }])); return; }
        const demandes: Json[] = p.config?.postgres_changes ?? [];
        const abos = demandes.map((d) => ({ id: ++this.numero, table: d.table, event: d.event, filtre: d.filter }));
        this.canaux.push({ ws, joinRef, topic, uid, abos });
        ok({ postgres_changes: demandes.map((d, i) => ({ ...d, id: abos[i].id })) });
        ws.send(JSON.stringify([joinRef, null, topic, 'system', { status: 'ok', extension: 'postgres_changes', message: 'Subscribed to PostgreSQL', channel: topic.replace('realtime:', '') }]));
      } else if (ev === 'phx_leave') { this.canaux = this.canaux.filter((c) => !(c.ws === ws && c.topic === topic)); ok(); }
      else if (ev === 'heartbeat') ok();
    });
  }
  /** Envoie les changements récents aux pages abonnées, si leur compte a le droit de lire la ligne. */
  private diffuser() {
    return (this.file = this.file.catch(() => {}).then(async () => {
      const J = (await this.db.query<Json>('with x as (delete from simulation.journal returning *) select * from x order by n').catch((e) => { if (this.db.closed) return { rows: [] as Json[] }; throw e; })).rows;
      for (const j of J) for (const c of [...this.canaux]) {
        const ligne = j.ligne ?? j.ancienne;
        const ids = c.abos.filter((a) => a.table === j.tbl && (a.event === '*' || a.event === j.type) && (!a.filtre || convient(a.filtre, ligne))).map((a) => a.id);
        if (!ids.length || (j.ligne && !(await this.lisible(c.uid, j.tbl, j.ligne)))) continue;
        const columns = Object.keys(ligne).map((name) => ({ name, type: this.colonnes.get(j.tbl + '.' + name) }));
        const data = { schema: 'public', table: j.tbl, type: j.type, commit_timestamp: new Date().toISOString(), columns, record: j.ligne ?? undefined, old_record: j.ancienne ?? undefined, errors: null };
        c.ws.send(JSON.stringify([null, null, c.topic, 'postgres_changes', { ids, data }]));
      }
    }));
  }
  private async lisible(uid: string, table: string, ligne: Json) {
    const cles = (await this.db.query<Json>(`select a.attname c from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey) where i.indisprimary and i.indrelid = to_regclass($1)`, ['public.' + table])).rows.map((r) => r.c as string);
    const q = `select 1 from public.${nom(table)} t where ${cles.map((c, i) => `t.${nom(c)} = $${i + 1}::text::${this.typeDe(table, c)}`).join(' and ')}`;
    return this.enTant(uid, async (tx) => (await tx.query(q, cles.map((c) => String(ligne[c])))).rows.length > 0);
  }
}

function convient(filtre: string, ligne: Json) {
  const [, col, op, v] = /^(\w+)=(\w+)\.(.*)$/.exec(filtre) ?? [];
  if (op !== 'eq') throw new Error(`Base simulée, filtre temps réel non prévu : ${filtre}`);
  return String(ligne[col]) === v;
}

/** Octets et type d'un fichier envoyé : corps brut, ou formulaire dont on garde la partie qui porte un nom de fichier. */
function corpsDeFichier(a: Appel): { octets: Buffer; type: string } {
  const type = a.entetes['content-type'] ?? 'application/octet-stream', limite = /boundary=([^;]+)/.exec(type)?.[1];
  if (!limite || !a.brut) return { octets: a.brut ?? Buffer.alloc(0), type };
  const t = a.brut.toString('latin1');
  for (const p of t.split('--' + limite)) {
    const i = p.indexOf('\r\n\r\n');
    if (i > 0 && /filename=/.test(p.slice(0, i))) return { octets: Buffer.from(p.slice(i + 4, -2), 'latin1'), type: /content-type: *([^\r\n]+)/i.exec(p.slice(0, i))?.[1] ?? 'application/octet-stream' };
  }
  throw new NonPrevu('formulaire sans fichier');
}

/** `test` avec une base neuve par test ; il échoue si une requête sort ou n'est pas prévue par la simulation. */
export const test = base0.extend<{ base: BaseSimulee }>({
  base: async ({}, use) => {
    const b = await BaseSimulee.creer();
    await use(b);
    await b.fermer();
    base0.expect(b.nonPrevues, 'requêtes non prévues par la base simulée').toEqual([]);
    base0.expect(b.sorties, 'requêtes sorties de localhost').toEqual([]);
  },
});
export { expect } from '@playwright/test';
