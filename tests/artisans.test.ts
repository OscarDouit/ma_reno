// Les artisans, leurs devis et ce qu'on leur doit (src/app/artisans.ts).
import { beforeEach, describe, expect, it } from 'vitest';
import { C } from '../src/app/state';
import { aConfier, artisansDe, avecDevis, devisAccepte, devisDe, devisPour, idArtisan, montant, sansDevis } from '../src/app/artisans';

const T = (id: string, o: object = {}) => ({ id, t: id, lot: 'elec', rooms: [], d: '2027-01-04', w: 2, b: 0, s: 0, st: 'todo', a: '', ...o }) as any;
const noms = (L: any[], arts: any[] = []) => artisansDe(L, arts).map((a: any) => a.n);
const de = (L: any[], n: string, arts: any[] = []) => artisansDe(L, arts).find((a: any) => a.id === idArtisan(n)) as any;
beforeEach(() => { (C as any).tasks = {}; (C as any).meta = null; });

describe('un devis compte chez l\'artisan qui l\'a fait', () => {
  const t = T('t', { a: 'Élec Moreau', dv: [{ id: 'd1', a: 'Volt Express', m: 900 }] });
  it('pas chez celui à qui la tâche est confiée', () => {
    expect(de([t], 'Volt Express')).toMatchObject({ accepter: 1, attendre: 0, cours: 0, venir: 0 });
    expect(de([t], 'Élec Moreau')).toMatchObject({ accepter: 0, attendre: 1, venir: 1 });
    expect(devisPour(t, 'Élec Moreau').n).toBe('Devis à recevoir');
  });
  it('un artisan qui n\'a qu\'un devis est dans la liste, sans que la tâche soit la sienne', () => {
    const a = de([T('t', { a: 'à choisir', dv: [{ id: 'd1', a: 'Parquets Leroy', m: 6950 }] })], 'Parquets Leroy');
    expect(a.T).toEqual([]); expect(a.V).toHaveLength(1); expect(a.lots).toEqual(['elec']);
  });
  it('devis écarté : plus rien à accepter', () => {
    const p = T('t', { a: 'A', dv: [{ id: '1', a: 'A', m: 10, ok: 1 }, { id: '2', a: 'B', m: 20 }] });
    expect(de([p], 'A')).toMatchObject({ acceptes: 1, accepter: 0 }); expect(de([p], 'B')).toMatchObject({ acceptes: 0, accepter: 0, attendre: 0 });
    expect(devisPour(p, 'B').n).toMatch(/^Devis écarté/);
  });
});

describe('la liste', () => {
  it('ni « Nous-mêmes », ni « à choisir », ni un nom vide', () => {
    expect(noms([T('1', { a: 'Nous-mêmes + benne' }), T('2', { a: 'à choisir' }), T('3'), T('4', { a: ' Élec  Moreau' }), T('5', { a: 'élec moreau' })])).toEqual(['Élec  Moreau']);
    expect(aConfier([T('1', { a: 'Nous-mêmes' }), T('2', { a: 'à choisir' }), T('3'), T('4', { st: 'done' })]).map((t: any) => t.id)).toEqual(['2', '3']);
  });
  it('un artisan noté à la main apparaît sans tâche, avec son téléphone', () => {
    expect(de([], 'Toits Martin', [{ id: 'x', n: 'Toits Martin', lot: 'toit', tel: '01' }])).toMatchObject({ tel: '01', lots: ['toit'], fini: false });
  });
  it('à payer maintenant : seulement ce dont la date est passée ; le reste à part', () => {
    const pay = [{ id: 'a', m: 300, d: '2020-01-01', p: 1 }, { id: 'b', m: 400, d: '2020-02-01', p: 0 }, { id: 'c', m: 300, d: '2999-01-01', p: 0 }];
    expect(de([T('t', { a: 'A', b: 1000, pay })], 'A')).toMatchObject({ paye: 300, reste: 700, du: 400 });
  });
  it('devis accepté sans échéancier : le reste vient du devis, moins le déjà payé', () => {
    expect(de([T('t', { a: 'A', b: 1000, s: 200, dv: [{ id: '1', a: 'A', m: 1000, ok: 1 }] })], 'A')).toMatchObject({ paye: 200, reste: 800, du: 0 });
  });
});

describe('noter et accepter un devis', () => {
  it('noté : le budget et l\'artisan ne bougent pas ; « Nous-mêmes » laisse la place', () => {
    const n = avecDevis(T('t', { a: 'Moreau', b: 500 }), { a: ' Volt ', m: 900 }); expect(n).toMatchObject({ a: 'Moreau', b: 500 }); expect(n.dv[0]).toMatchObject({ a: 'Volt', m: 900, ok: 0 });
    expect(avecDevis(T('t', { a: 'Nous-mêmes' }), { a: 'Volt', m: 900 }).a).toBe('');
  });
  it('accepté : artisan, budget et trois paiements ; le déjà payé est gardé', () => {
    const n = devisAccepte(T('t', { a: 'à choisir', s: 100, dv: [{ id: '1', a: 'A', m: 1000 }, { id: '2', a: 'B', m: 1100 }] }), '1');
    expect(n).toMatchObject({ a: 'A', b: 1000, s: 100 }); expect(n.pay).toHaveLength(4); expect(n.pay.reduce((s: number, x: any) => s + x.m, 0)).toBe(1000);
    expect(devisDe(n).e).toBe('ok'); expect(sansDevis([n])).toEqual([]);
  });
  it('des paiements existent déjà : ils ne sont pas refaits', () => {
    const pay = [{ id: 'p', n: 'Acompte', m: 50, d: '2027-01-01', p: 0 }];
    expect(devisAccepte(T('t', { pay, dv: [{ id: '1', a: 'A', m: 1000 }] }), '1').pay).toEqual(pay);
  });
  it('montant écrit à la main', () => { expect(montant('1 250,50 €')).toBe(1250.5); expect(montant('abc')).toBeNaN(); });
});
