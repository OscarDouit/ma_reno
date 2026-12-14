// Synchronisation en ligne : cache, temps réel, suppressions, refus de droits.
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { houseDb } from '../src/platform/supabase';

const H = '11111111-1111-1111-1111-111111111111';
const tick = () => new Promise((r) => setTimeout(r, 15));

/** Faux client Supabase : une table docs en mémoire, un canal temps réel pilotable. */
function fake(opts: { deny?: (row: any) => boolean } = {}) {
  const rows = new Map<string, any>();
  const k = (r: any) => `${r.house_id}|${r.coll}|${r.id}`;
  let realtime: ((p: any) => void) | null = null;
  const upserts: any[] = [];
  const client: any = {
    from(table: string) {
      if (table === 'houses') return { update: () => ({ eq: () => Promise.resolve({ error: null }) }) };
      const f: Record<string, any> = {};
      const q: any = {
        select: () => q,
        eq: (c: string, v: any) => ((f[c] = v), q),
        order: () => q,
        range: (a: number, b: number) =>
          Promise.resolve({
            data: [...rows.values()]
              .filter((r) => Object.entries(f).every(([c, v]) => r[c] === v))
              .slice(a, b + 1)
              .map((r) => ({ id: r.id, data: r.data })),
            error: null,
          }),
        upsert: (r: any) => {
          upserts.push(r);
          if (opts.deny?.(r)) return Promise.resolve({ error: { code: '42501', message: 'new row violates row-level security policy' } });
          rows.set(k(r), { ...r });
          return Promise.resolve({ error: null });
        },
      };
      return q;
    },
    channel: () => {
      const ch: any = {
        on: (_e: string, _f: any, cb: any) => ((realtime = cb), ch),
        subscribe: (cb: any) => (cb('SUBSCRIBED'), ch),
      };
      return ch;
    },
    removeChannel: () => {},
  };
  const remote = (r: any) => {
    rows.set(k(r), r);
    realtime?.({ new: r });
  };
  return { client, rows, upserts, remote, put: (r: any) => rows.set(k(r), r) };
}

function collect(db: ReturnType<typeof houseDb>, coll: string) {
  const seen: { ids: string[]; cache: boolean }[] = [];
  db.collection(coll).onSnapshot((s) => seen.push({ ids: s.docs.map((d) => d.id).sort(), cache: s.metadata.fromCache }));
  return seen;
}

describe('maison en ligne', () => {
  it('charge la collection depuis le serveur, sans les éléments supprimés', async () => {
    const f = fake();
    f.put({ house_id: H, coll: 'rooms', id: 'r1', data: { n: 'Séjour' }, deleted: false });
    f.put({ house_id: H, coll: 'rooms', id: 'r2', data: null, deleted: true });
    f.put({ house_id: 'autre', coll: 'rooms', id: 'r3', data: { n: 'Ailleurs' }, deleted: false });
    const seen = collect(houseDb(H, f.client), 'rooms');
    await tick(); await tick();
    expect(seen.at(-1)).toEqual({ ids: ['r1'], cache: false });
  });

  it('écrit, supprime (suppression douce) et ignore son propre écho', async () => {
    const f = fake();
    const db = houseDb(H, f.client);
    const seen = collect(db, 'rooms');
    await tick();
    await db.doc('rooms/r1').set({ n: 'Cuisine' });
    expect(f.upserts.at(-1)).toMatchObject({ house_id: H, coll: 'rooms', id: 'r1', deleted: false });
    const n = seen.length;
    f.remote({ ...f.upserts.at(-1) }); // écho de notre écriture
    await tick();
    expect(seen.length).toBe(n);
    await db.doc('rooms/r1').delete();
    expect(f.upserts.at(-1)).toMatchObject({ id: 'r1', deleted: true, data: null });
  });

  it("reçoit les modifications d'un autre appareil", async () => {
    const f = fake();
    const db = houseDb(H, f.client);
    const seen = collect(db, 'tasks');
    await tick();
    f.remote({ house_id: H, coll: 'tasks', id: 't1', data: { n: 'Plâtre' }, deleted: false, client: 'autre' });
    await tick();
    expect(seen.at(-1)!.ids).toEqual(['t1']);
    f.remote({ house_id: H, coll: 'tasks', id: 't1', data: null, deleted: true, client: 'autre' });
    await tick();
    expect(seen.at(-1)!.ids).toEqual([]);
  });

  it('suit un document unique (meta/house)', async () => {
    const f = fake();
    f.put({ house_id: H, coll: 'meta', id: 'house', data: { name: 'Maison A' }, deleted: false });
    const got: any[] = [];
    houseDb(H, f.client).doc('meta/house').onSnapshot((s) => got.push(s.exists && s.data()));
    await tick(); await tick();
    expect(got.at(-1)).toEqual({ name: 'Maison A' });
  });

  it('écriture refusée : erreur de droits et retour à l’état du serveur', async () => {
    const f = fake({ deny: (r) => r.coll === 'rooms' });
    f.put({ house_id: H, coll: 'rooms', id: 'r1', data: { n: 'Séjour' }, deleted: false });
    const db = houseDb(H, f.client);
    const seen = collect(db, 'rooms');
    await tick(); await tick();
    await expect(db.doc('rooms/r9').set({ n: 'Pirate' })).rejects.toMatchObject({ code: 'invalid_argument' });
    await tick(); await tick();
    expect(seen.at(-1)!.ids).toEqual(['r1']);
  });

  it("garde une copie sur l'appareil pour l'ouverture suivante", async () => {
    const f = fake();
    f.put({ house_id: H, coll: 'levels', id: 'l1', data: { n: 'RDC' }, deleted: false });
    collect(houseDb(H, f.client), 'levels');
    await new Promise((r) => setTimeout(r, 30));
    const offline: any = fake().client;
    offline.from = () => { const q: any = { select: () => q, eq: () => q, order: () => q, range: () => Promise.reject(new TypeError('Failed to fetch')) }; return q; };
    const seen = collect(houseDb(H, offline), 'levels');
    await new Promise((r) => setTimeout(r, 30));
    expect(seen[0]).toEqual({ ids: ['l1'], cache: true });
  });
});
