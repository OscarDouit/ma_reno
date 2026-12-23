// Règle Supabase du rôle Artisan (supabase/migrations/0008_artisan.sql, audit UX passe 3, P8),
// exécutée dans un vrai PostgreSQL embarqué (PGlite) : l'artisan ne change que l'avancement et les dépenses.
import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

const H = '00000000-0000-0000-0000-000000000001';
const T = { id: 't1', t: 'Électricité', b: 5000, st: 'doing', s: 0, pay: [{ id: 'p1', n: 'Acompte', m: 1500, d: '2026-12-01', p: false }] };
let db: PGlite;
const as = (role: string) => db.query('update public.who set role = $1', [role]);
const up = (d: any) => db.query(
  `insert into public.docs (house_id, coll, id, data, deleted) values ($1, 'tasks', 't1', $2, $3)
   on conflict (house_id, coll, id) do update set data = excluded.data, deleted = excluded.deleted`, [H, d, !d]);

describe('rôle Artisan côté serveur', () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`create table public.docs (house_id uuid not null, coll text not null, id text not null, data jsonb, deleted boolean not null default false, primary key (house_id, coll, id));
      create table public.who (role text); insert into public.who values ('proprietaire');
      create function public.my_role(h uuid) returns text language sql stable as $$ select role from public.who $$;`);
    await db.exec(readFileSync('supabase/migrations/0008_artisan.sql', 'utf8'));
    await up(T);
    await as('artisan');
  }, 60_000);

  const paid = { ...T, st: 'done', s: 48.9, pay: [...T.pay, { id: 'p2', n: 'Ticket', m: 48.9, d: '2026-12-23', p: true, pd: '2026-12-23' }] };
  const solde = { ...paid, s: 1528.9, pay: [{ ...T.pay[0], p: true, pd: '2026-12-23', m: 1480 }, paid.pay[1]] };

  it('accepte le statut, une dépense payée et le solde d\'un paiement prévu', async () => {
    await expect(up({ ...T, st: 'done' })).resolves.toBeTruthy();
    await expect(up(paid)).resolves.toBeTruthy();
    await expect(up(solde)).resolves.toBeTruthy();
  });
  it('refuse budget, dates, suppression et paiements prévus', async () => {
    await expect(up({ ...solde, b: 9000 })).rejects.toThrow(/avancement et les dépenses/);
    await expect(up({ ...solde, d: '2027-01-01' })).rejects.toThrow();
    await expect(up({ ...solde, pay: [solde.pay[0]] })).rejects.toThrow(/supprimer un paiement/);
    await expect(up({ ...solde, pay: [{ ...solde.pay[0], p: false }, solde.pay[1]] })).rejects.toThrow(/marquer payé/);
    await expect(up({ ...solde, pay: [...solde.pay, { id: 'p3', n: 'Solde', m: 3000, d: '2027-02-01', p: false }] })).rejects.toThrow(/prévoir un paiement/);
    await expect(up(null)).rejects.toThrow(/créer ni supprimer/);
    await expect(db.query(`insert into public.docs (house_id, coll, id, data) values ($1, 'tasks', 't9', '{}')`, [H])).rejects.toThrow(/créer ni supprimer/);
  });
  it('ne gêne pas le propriétaire', async () => {
    await as('proprietaire');
    await expect(up({ ...solde, b: 9000 })).resolves.toBeTruthy();
    await as('artisan');
  });
});
