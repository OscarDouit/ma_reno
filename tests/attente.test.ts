// Copie de l'appareil d'une maison en ligne (Q2, Q9) : elle ne contient que ce que la base a confirmé.
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import * as idb from '../src/platform/idb';
import { houseDb } from '../src/platform/supabase';

const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

/** Faux client : lecture et écriture au choix du test. */
function client(o: { lire?: () => Promise<any>; ecrire?: () => Promise<any>; session?: any }) {
  const q: any = { select: () => q, eq: () => q, order: () => q, range: () => (o.lire ?? (() => Promise.resolve({ data: [], error: null })))(), upsert: () => (o.ecrire ?? (() => Promise.resolve({ error: null })))() };
  const ch: any = { on: () => ch, subscribe: () => ch };
  return { from: () => q, channel: () => ch, removeChannel: () => {}, ...('session' in o ? { auth: { getSession: () => Promise.resolve({ data: { session: o.session }, error: null }) } } : {}) } as any;
}
const suivre = (db: ReturnType<typeof houseDb>) => {
  const vu: any[] = [];
  db.collection('tasks').onSnapshot((s) => vu.push(Object.fromEntries(s.docs.map((d) => [d.id, d.data()]))));
  return vu;
};

describe('copie de l\'appareil', () => {
  it('un envoi raté n\'y entre pas', async () => {
    const db = houseDb('m1', client({ lire: () => Promise.resolve({ data: [{ id: 't', data: { b: 1 } }], error: null }), ecrire: () => Promise.reject(new TypeError('Failed to fetch')) }));
    suivre(db);
    await tick();
    await expect(db.doc('tasks/t').set({ b: 2 })).rejects.toMatchObject({ code: 'unavailable' });
    expect(await idb.get('docs', 'cache/m1/tasks')).toEqual({ t: { b: 1 } });
  });
  it('une lecture commencée avant un envoi ne l\'efface pas', async () => {
    let finir!: (v: any) => void;
    const db = houseDb('m2', client({ lire: () => new Promise((r) => (finir = r)) }));
    const vu = suivre(db);
    await tick();
    await db.doc('tasks/t').set({ b: 2 });
    finir({ data: [{ id: 't', data: { b: 1 } }, { id: 'u', data: { b: 5 } }], error: null });
    await tick();
    expect(vu.at(-1)).toEqual({ t: { b: 2 }, u: { b: 5 } });
    expect(await idb.get('docs', 'cache/m2/tasks')).toEqual({ t: { b: 2 }, u: { b: 5 } });
  });
  it('sans session, ni lecture vide ni refus : la copie reste et l\'envoi attend une reconnexion', async () => {
    await idb.put('docs', 'cache/m3/tasks', { t: { b: 1 } });
    const db = houseDb('m3', client({ session: null }));
    const vu = suivre(db);
    await tick();
    expect(vu).toEqual([{ t: { b: 1 } }]);
    await expect(db.doc('tasks/t').set({ b: 2 })).rejects.toMatchObject({ code: 'session_expired' });
    expect(await idb.get('docs', 'cache/m3/tasks')).toEqual({ t: { b: 1 } });
  });
});
