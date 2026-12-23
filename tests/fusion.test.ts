// Fusion à trois (Q2, Q4) : mes changements posés sur ceux de l'autre.
import { describe, expect, it } from 'vitest';
import { fusion, same } from '../src/app/fusion';

const T = { id: 't', t: 'Peinture', b: 800, a: '', s: 0, pay: [{ id: 'p1', n: 'Acompte', m: 100, p: false }] };

describe('fusion', () => {
  it('garde les deux changements quand les champs diffèrent', () => {
    expect(fusion('tasks', T, { ...T, b: 950 }, { ...T, a: 'Lambert' })).toEqual({ data: { ...T, b: 950, a: 'Lambert' }, conflits: [] });
  });
  it('signale le même champ changé des deux côtés, et suit le choix', () => {
    const r = fusion('tasks', T, { ...T, b: 950 }, { ...T, b: 700 });
    expect(r.data.b).toBe(950);
    expect(r.conflits).toEqual([{ champ: 'b', mien: 950, autre: 700 }]);
    expect(fusion('tasks', T, { ...T, b: 950 }, { ...T, b: 700 }, 'autre').data.b).toBe(700);
  });
  it('même changement des deux côtés : pas de conflit', () => {
    expect(fusion('tasks', T, { ...T, b: 950 }, { ...T, b: 950 }).conflits).toEqual([]);
  });
  it('champ retiré ou ajouté', () => {
    const { a: _, ...sans } = T;
    expect('a' in fusion('tasks', T, sans, { ...T, b: 1 }).data).toBe(false);
    expect(fusion('tasks', sans, { ...sans, a: 'x' }, { ...sans, b: 1 }).data).toMatchObject({ a: 'x', b: 1 });
  });
  it('deux dépenses notées en même temps s\'ajoutent, et le payé suit', () => {
    const dep = (id: string, m: number) => ({ id, n: id, m, p: true });
    const r = fusion('tasks', T, { ...T, pay: [...T.pay, dep('p2', 37.5)], s: 37.5 }, { ...T, pay: [...T.pay, dep('p3', 20)], s: 20 });
    expect(r.data.pay.map((p: any) => p.id)).toEqual(['p1', 'p3', 'p2']);
    expect(r.data.s).toBe(57.5);
    expect(r.conflits).toEqual([]);
  });
  it('un paiement que j\'ai retiré reste retiré, celui de l\'autre reste', () => {
    const r = fusion('tasks', T, { ...T, pay: [] }, { ...T, pay: [...T.pay, { id: 'p9', n: 'Solde', m: 5, p: false }] });
    expect(r.data.pay.map((p: any) => p.id)).toEqual(['p9']);
  });
  it('la forme d\'une pièce ne se panache pas', () => {
    const R = { id: 'r', n: 'Séjour', x: 0, y: 0, w: 5, d: 4 };
    const r = fusion('rooms', R, { ...R, x: 1 }, { ...R, w: 6, n: 'Salon' });
    expect(r.data).toEqual({ ...R, x: 1, n: 'Salon' });
    expect(r.conflits.map((c) => c.champ)).toEqual(['x']);
    expect(fusion('rooms', R, { ...R, x: 1 }, { ...R, poly: [[0, 0]] }, 'autre').data).toEqual({ ...R, poly: [[0, 0]] });
  });
  it('compare le contenu, pas l\'ordre des clés', () => {
    expect(same({ a: 1, b: [{ c: 2, d: 3 }] }, { b: [{ d: 3, c: 2 }], a: 1 })).toBe(true);
    expect(same({ a: 1, b: undefined }, { a: 1 })).toBe(true);
    expect(same({ a: null }, { a: 0 })).toBe(false);
  });
});
