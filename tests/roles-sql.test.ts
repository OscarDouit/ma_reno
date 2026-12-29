// Migration 0011 (audit passe 4, Q42 et Q43) : ce que chaque rôle lit et écrit, dans un vrai PostgreSQL embarqué.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BaseSimulee, COMPTES, CONTENU, MAISON, type Compte } from '../e2e/base-simulee';
import { ecart, masquer, poser } from '../src/platform/montants';

const THIERRY = COMPTES.artisan.id, PAUL = '10000000-0000-4000-8000-000000000009';
let b: BaseSimulee;
const en = (qui: Compte | string, q: string, p: unknown[] = []) => b.db.transaction(async (tx) => {
  await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: COMPTES[qui as Compte]?.id ?? qui })]);
  await tx.exec('set local role authenticated');
  return (await tx.query<any>(q, p)).rows;
});
const ELEC = { ...CONTENU.tasks[1],
  dv: [{ id: 'd1', a: 'Élec Exemple', m: 5000, ok: 1, f: [{ id: 'f-retenu' }] }, { id: 'd2', a: 'Volt Concurrent', m: 4200, f: [{ id: 'f-concurrent' }] }],
  pay: [{ ...CONTENU.tasks[1].pay[0], f: [{ id: 'f-facture' }] }, CONTENU.tasks[1].pay[1]] };
const PEINT = { ...CONTENU.tasks[2], s: 400, dv: [{ id: 'd3', a: 'Peinture Exemple', m: 1200, ok: 1, f: [{ id: 'f-peinture' }] }], pay: [{ id: 'p-p', n: 'Acompte', m: 400, p: 1, d: '2026-12-02', pd: '2026-12-02' }], ph: [{ id: 'f-photo-peinture' }] };
const vu = (qui: Compte | string, id: string) => en(qui, "select data from public.docs_artisan where coll = 'tasks' and id = $1", [id]).then((r) => r.map((x) => x.data));
const rpc = (qui: Compte | string, id: string, etat: string | null, pay: unknown = null) =>
  en(qui, 'select public.artisan_task($1, $2, $3, $4::text::jsonb) as d', [MAISON.id, id, etat, pay && JSON.stringify(pay)]).then((r) => r[0].d);
const ecrit = (qui: Compte, id: string, d: unknown) => b.ecrire(qui, 'tasks', id, d as any);

beforeAll(async () => {
  b = await BaseSimulee.creer();
  await b.creerCompte('paul@exemple.fr', PAUL);
  await b.sql("insert into public.members (house_id, user_id, role, email) values ($1, $2, 'artisan', 'paul@exemple.fr')", [MAISON.id, PAUL]);
}, 60_000);
beforeEach(async () => { await ecrit('proprietaire', 't-elec', ELEC); await ecrit('proprietaire', 't-peint', PEINT); });
afterAll(() => b.fermer());

describe('Q42 : l\'artisan ne lit que ses montants', () => {
  it('la version complète des tâches et de la fiche lui est fermée ; le reste de la maison reste lisible', async () => {
    expect(await en('artisan', "select id from public.docs where coll in ('tasks', 'meta')")).toEqual([]);
    expect((await en('artisan', "select id from public.docs where coll = 'rooms'")).length).toBe(3);
    for (const r of ['proprietaire', 'coproprietaire', 'maitre_oeuvre', 'lecteur'] as const)
      expect((await en(r, "select id from public.docs where coll = 'tasks'")).length, r).toBe(3);
  });
  it('tâche confiée : prévu, payé, paiements et devis retenu, pas le devis concurrent', async () => {
    const [d, ...reste] = await vu('artisan', 't-elec');
    expect(reste).toEqual([]);
    expect(d).toEqual({ ...ELEC, dv: [ELEC.dv[0]] });
  });
  it('tâche non confiée : aucun montant, aucune facture, mais le travail et les dates', async () => {
    const [d, ...reste] = await vu('artisan', 't-peint');
    expect(reste).toEqual([]);
    const { b: _b, s: _s, pay: _p, dv: _d, ...sans } = PEINT;
    expect(d).toEqual(sans);
    expect((await vu(PAUL, 't-elec'))).toEqual([expect.not.objectContaining({ b: 5000 })]);
    expect(JSON.stringify(await vu(PAUL, 't-elec'))).not.toMatch(/5000|1500|3500|4200/);
  });
  it('confier puis retirer une tâche change aussitôt ce qui est lisible', async () => {
    await ecrit('proprietaire', 't-elec', { ...ELEC, mb: PAUL });
    expect((await vu('artisan', 't-elec'))[0].b).toBeUndefined();
    expect((await vu(PAUL, 't-elec'))[0].b).toBe(5000);
    await ecrit('proprietaire', 't-elec', { ...ELEC, mb: '' });
    for (const q of ['artisan', PAUL]) expect((await vu(q, 't-elec')).map((d) => d.b), q).toEqual([undefined]);
    await ecrit('proprietaire', 't-elec', null);
    expect(await en('artisan', "select 1 from public.docs_artisan where id = 't-elec' and not deleted")).toEqual([]);
  });
  it('fiche de la maison : ni enveloppe, ni marge, ni aides', async () => {
    const [m] = await en('artisan', "select data from public.docs_artisan where coll = 'meta'");
    expect(m.data).toEqual({ id: 'house', name: MAISON.nom });
  });
  it('personne d\'autre ne lit ni n\'écrit les copies', async () => {
    for (const r of ['proprietaire', 'lecteur', 'maitre_oeuvre'] as const) expect(await en(r, 'select 1 from public.docs_artisan'), r).toEqual([]);
    await expect(en('artisan', "update public.docs_artisan set data = '{}'")).rejects.toThrow(/permission denied/);
    await expect(en('artisan', 'select public.tache_artisan(null, null)')).rejects.toThrow(/permission denied/);
  });
  it('fichiers : ses factures et les photos, pas les factures des autres', async () => {
    const F = ['f-retenu', 'f-facture', 'f-concurrent', 'f-peinture', 'f-photo-peinture', 'f-inconnu'];
    for (const f of F) await b.sql("insert into storage.objects (bucket_id, name) values ('assets', $1) on conflict do nothing", [MAISON.id + '/' + f]);
    const lit = async (qui: Compte | string) => (await en(qui, "select name from storage.objects where bucket_id = 'assets'")).map((x) => x.name.split('/')[1]).filter((f) => F.includes(f)).sort();
    expect(await lit('artisan')).toEqual(['f-facture', 'f-photo-peinture', 'f-retenu']);
    expect(await lit(PAUL)).toEqual(['f-photo-peinture']);
    expect((await lit('lecteur')).length).toBe(6);
    const ajoute = (qui: Compte) => en(qui, "insert into storage.objects (bucket_id, name) values ('assets', $1)", [`${MAISON.id}/n-${qui}`]);
    await ajoute('maitre_oeuvre');
    await expect(ajoute('artisan')).rejects.toThrow(/row-level security/);
    await expect(ajoute('lecteur')).rejects.toThrow(/row-level security/);
    expect(await en('maitre_oeuvre', "delete from storage.objects where bucket_id = 'assets' returning 1")).toEqual([]);
  });
  it('résumé de l\'accueil : ses montants et ses échéances seulement', async () => {
    const [l] = await en('proprietaire', 'select * from public.house_summaries()'), [a] = await en('artisan', 'select * from public.house_summaries()'), [p] = await en(PAUL, 'select * from public.house_summaries()');
    expect([+l.budget, +l.spent, l.own_amounts]).toEqual([8200, 3900, false]);
    expect([+a.budget, +a.spent, a.own_amounts, a.tasks]).toEqual([5000, 1500, true, 3]);
    expect([+p.budget, +p.spent, +p.late_amount, p.late_pays]).toEqual([0, 0, 0, 0]);
    expect(p.next?.k).not.toBe('pay');
  });
});

describe('Q42 : l\'artisan n\'écrit que son avancement et ses paiements', () => {
  it('« Terminé » sur la tâche d\'un autre ne touche à aucun montant', async () => {
    const rendu = await rpc('artisan', 't-peint', 'done');
    expect(rendu.b).toBeUndefined();
    expect(await b.doc('tasks', 't-peint')).toEqual({ ...PEINT, st: 'done' });
  });
  it('écrire directement la tâche est refusé, même la sienne', async () => {
    await expect(ecrit('artisan', 't-elec', { ...ELEC, st: 'done' })).rejects.toThrow(/row-level security|droits/);
    const { b: _b, ...sans } = PEINT;
    await expect(ecrit('artisan', 't-peint', sans)).rejects.toThrow();
    expect(await b.doc('tasks', 't-peint')).toEqual(PEINT);
  });
  it('il solde son paiement, pas celui d\'un autre', async () => {
    const regle = { id: 'p-solde', n: 'Autre nom', m: 3400, d: '2020-01-01', p: true, pd: '2026-12-23' };
    await rpc('artisan', 't-elec', null, [regle]);
    const d = await b.doc('tasks', 't-elec');
    expect(d!.pay[1]).toEqual({ id: 'p-solde', n: 'Solde', m: 3400, d: '2027-02-01', p: true, pd: '2026-12-23' });
    expect([d!.s, d!.b]).toEqual([4900, 5000]);
    await expect(rpc(PAUL, 't-elec', null, [regle])).rejects.toThrow(/pas confiée/);
    await expect(rpc('artisan', 't-peint', null, [{ id: 'x', n: 'x', m: 1, p: 1 }])).rejects.toThrow(/pas confiée/);
  });
  it('un paiement renvoyé deux fois, déjà réglé, prévu ou négatif', async () => {
    const q = { id: 'p-neuf', n: 'Câbles', m: 80.5, d: '2026-12-23', p: 1, pd: '2026-12-23', b: 99 };
    await rpc('artisan', 't-elec', 'doing', [q]); await rpc('artisan', 't-elec', null, [q, { ...ELEC.pay[0], m: 1 }]);
    const d = await b.doc('tasks', 't-elec');
    expect(d!.pay.map((x: any) => x.m)).toEqual([1500, 3500, 80.5]);
    expect([d!.s, d!.st, d!.pay[2].b]).toEqual([1580.5, 'doing', undefined]);
    for (const mauvais of [{ ...q, id: 'n1', p: 0 }, { ...q, id: 'n2', m: -5 }, { ...q, id: 'n3', m: '12' }, { ...q, id: '' }, 'x'])
      await expect(rpc('artisan', 't-elec', null, [mauvais]), JSON.stringify(mauvais)).rejects.toThrow(/paiement réglé/);
    await expect(rpc('artisan', 't-elec', 'payé')).rejects.toThrow(/État inconnu/);
  });
  it('« déjà payé » sans détail ne se perd pas', async () => {
    await ecrit('proprietaire', 't-elec', { ...ELEC, s: 700, pay: [] });
    await rpc('artisan', 't-elec', null, [{ id: 'p1', n: 'Dépense', m: 50, d: '', p: 1, pd: '' }]);
    const d = await b.doc('tasks', 't-elec');
    expect([d!.s, d!.pay.map((x: any) => x.m)]).toEqual([750, [700, 50]]);
  });
  it('la fonction est réservée à l\'artisan de la maison', async () => {
    for (const r of ['proprietaire', 'maitre_oeuvre', 'lecteur', '10000000-0000-4000-8000-0000000000ff'] as const)
      await expect(rpc(r, 't-elec', 'done'), r).rejects.toThrow(/droits insuffisants/);
  });
  it('mêmes règles dans l\'application et dans la base', async () => {
    const sales = [ELEC, PEINT, { ...ELEC, dv: 'x' }, { ...ELEC, dv: undefined, pay: undefined }, { ...ELEC, mb: '' }, CONTENU.tasks[0]].map((d) => JSON.parse(JSON.stringify(d)));
    for (const d of sales) for (const qui of [THIERRY, PAUL]) {
      const [r] = await b.sql('select public.tache_artisan($1::text::jsonb, $2) as d', [JSON.stringify(d), qui]);
      expect(r.d).toEqual(masquer('tasks', d, qui));
    }
    const maison = { id: 'house', name: 'x', env: 1, marge: 2, devis: [1], aides: [1], qty: { a: 1 }, arts: [{ id: 'x', n: 'Élec Exemple', tel: '1' }], ranger: [] };
    expect((await b.sql('select public.fiche_artisan($1::text::jsonb) as d', [JSON.stringify(maison)]))[0].d).toEqual(masquer('meta', maison, THIERRY));
    for (const depart of [ELEC, { ...ELEC, s: 700, pay: [] }, { ...ELEC, s: 700, pay: undefined }].map((d) => JSON.parse(JSON.stringify(d)))) {
      const vue = masquer('tasks', depart, THIERRY) as any;
      const apres = { ...vue, st: 'doing', pay: [...(vue.pay ?? []).map((x: any) => (x.id === 'p-solde' ? { ...x, p: 1, pd: '2026-12-23' } : x)), { id: 'n', n: 'Neuf', m: 12.3, d: '', p: 1, pd: '' }] };
      const e = ecart(vue, apres);
      await ecrit('proprietaire', 't-elec', depart);
      await rpc('artisan', 't-elec', e.etat, e.paiements);
      expect(await b.doc('tasks', 't-elec')).toEqual(poser(depart, e, THIERRY));
      expect(poser(depart, e, PAUL)).toBeNull();
    }
  });
});

describe('Q43 : le maître d\'œuvre', () => {
  it('change les dates et les liens, et c\'est en base', async () => {
    await ecrit('maitre_oeuvre', 't-elec', { ...ELEC, d: '2027-01-11', w: 6, dep: ['t-demol'], st: 'doing' });
    expect(await b.doc('tasks', 't-elec')).toEqual({ ...ELEC, d: '2027-01-11', w: 6, dep: ['t-demol'], st: 'doing' });
  });
  it('ne change ni budget, ni paiement, ni devis, ni la personne à qui la tâche est confiée', async () => {
    await ecrit('maitre_oeuvre', 't-elec', { ...ELEC, d: '2027-01-11', b: 1, s: 5000, mb: PAUL, dv: [], pay: ELEC.pay.map((p) => ({ ...p, p: true })) });
    expect(await b.doc('tasks', 't-elec')).toEqual({ ...ELEC, d: '2027-01-11' });
  });
  it('crée une tâche sans montant, la supprime, mais pas une tâche chiffrée', async () => {
    await ecrit('maitre_oeuvre', 't-neuve', { id: 't-neuve', t: 'Réception', d: '2027-05-01', w: 1, b: 900, s: 100, pay: [{ id: 'x', m: 100, p: 1 }], mb: PAUL });
    expect(await b.doc('tasks', 't-neuve')).toEqual({ id: 't-neuve', t: 'Réception', d: '2027-05-01', w: 1, b: 0, s: 0 });
    await ecrit('maitre_oeuvre', 't-neuve', null);
    expect(await b.doc('tasks', 't-neuve')).toBeNull();
    await expect(ecrit('maitre_oeuvre', 't-elec', null)).rejects.toThrow(/chiffrée/);
  });
  it('ne touche ni au plan, ni à la fiche, ni au partage', async () => {
    await expect(b.ecrire('maitre_oeuvre', 'rooms', 'r-sejour', { id: 'r-sejour' })).rejects.toThrow(/row-level security/);
    await expect(b.ecrire('maitre_oeuvre', 'meta', 'house', { id: 'house', env: 1 })).rejects.toThrow(/row-level security/);
    await expect(en('maitre_oeuvre', "insert into public.invites (house_id, role, created_by) values ($1, 'lecteur', $2)", [MAISON.id, COMPTES.maitre_oeuvre.id])).rejects.toThrow(/row-level security/);
    await en('maitre_oeuvre', "update public.members set role = 'proprietaire' where user_id = $1", [COMPTES.maitre_oeuvre.id]).catch(() => {});
    expect((await b.sql('select role from public.members where user_id = $1', [COMPTES.maitre_oeuvre.id]))[0].role).toBe('maitre_oeuvre');
  });
  it('s\'invite par lien et par e-mail comme les autres rôles', async () => {
    await en('proprietaire', "insert into public.invites (house_id, role, created_by) values ($1, 'maitre_oeuvre', $2)", [MAISON.id, COMPTES.proprietaire.id]);
    await b.sql("insert into public.pending_members (house_id, email, role, invited_by) values ($1, 'chantier@exemple.fr', 'maitre_oeuvre', $2)", [MAISON.id, COMPTES.coproprietaire.id]);
    const id = await b.creerCompte('chantier@exemple.fr');
    expect((await b.sql('select role from public.members where user_id = $1', [id]))[0].role).toBe('maitre_oeuvre');
  });
});

describe('exécution de la migration', () => {
  const M = readFileSync('supabase/migrations/0011_roles_et_montants.sql', 'utf8'), R = readFileSync('supabase/retour-arriere/0011_retour.sql', 'utf8');
  it('sur une maison existante, relancée, annulée, puis relancée', async () => {
    const c = await BaseSimulee.creer({ jusqua: '0010' });
    try {
      const lire = (q: string, uid = THIERRY) => c.db.transaction(async (tx) => {
        await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: uid })]);
        await tx.exec('set local role authenticated');
        return (await tx.query<any>(q)).rows;
      });
      const lues = () => lire("select id from public.docs where coll = 'tasks'").then((r) => r.length);
      const avant = await c.sql('select house_id, coll, id, data, updated_at from public.docs order by 2, 3');
      expect(await lues()).toBe(3);
      for (let i = 0; i < 2; i++) {
        await c.db.exec(M);
        expect(await lues()).toBe(0);
        expect((await lire("select data->'b' as b from public.docs_artisan where coll = 'tasks' order by id")).map((x) => x.b)).toEqual([null, 5000, null]);
      }
      await c.sql("insert into public.members (house_id, user_id, role, email) values ($1, $2, 'maitre_oeuvre', 'nadia@exemple.fr')", [MAISON.id, COMPTES.maitre_oeuvre.id]);
      for (let i = 0; i < 2; i++) await c.db.exec(R);
      expect(await lues()).toBe(3);
      expect((await c.sql('select role from public.members where user_id = $1', [COMPTES.maitre_oeuvre.id]))[0].role).toBe('lecteur');
      expect((await lire('select * from public.house_summaries()'))[0]).not.toHaveProperty('own_amounts');
      await c.ecrire('artisan', 'tasks', 't-elec', { ...CONTENU.tasks[1], st: 'doing' }); // la règle de 0008 vaut à nouveau
      await expect(c.ecrire('artisan', 'tasks', 't-elec', { ...CONTENU.tasks[1], b: 1 })).rejects.toThrow(/avancement et les dépenses/);
      await c.ecrire('proprietaire', 'tasks', 't-elec', CONTENU.tasks[1]);
      expect((await c.sql('select house_id, coll, id, data from public.docs order by 2, 3'))).toEqual(avant.map(({ updated_at: _, ...x }) => x));
      await c.db.exec(M);
      expect(await lues()).toBe(0);
    } finally { await c.fermer(); }
  }, 60_000);
  it('sans 0009 et 0010, elle s\'arrête avec un message clair et ne change rien', async () => {
    const c = await BaseSimulee.creer({ jusqua: '0008' });
    try { await expect(c.db.exec(M)).rejects.toThrow(/0009 puis 0010/); } finally { await c.fermer(); }
  }, 60_000);
});
