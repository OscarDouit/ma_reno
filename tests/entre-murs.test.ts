// Marges et « Centrer » d'une ouverture sur n'importe quel mur, cotes pendant un déplacement (demande d'Oscar, 24 décembre).
import { beforeEach, describe, expect, it } from 'vitest';
import { C } from '../src/app/state';
import { opGeo, setDist } from '../src/app/openings';
import { autour, autourDuGeste } from '../src/app/entre-murs';

const mur = (id: string, a: number[], b: number[], t = .6, plus = {}) => ((C.walls as any)[id] = { id, lvl: 'l1', k: 'porteur', a, b, t, ph: 'garde', ...plus });
const porte = (x: number, y: number, dir = 'h', w = .83) => ({ id: 'o1', lvl: 'l1', kind: 'porte', dir, x, y, w, h: 2.04, side: 1, ph: 'garde' });
const piece = (id: string, x: number, y: number, w: number, d: number) => ((C.rooms as any)[id] = { id, lvl: 'l1', n: id, type: 'autre', x, y, w, d });
beforeEach(() => { for (const k of ['levels', 'rooms', 'openings', 'walls', 'items'] as const) (C as any)[k] = {}; (C.levels as any).l1 = { id: 'l1', n: 'RDC', o: 0, h: 2.5, ext: .3, int: .1 }; });

describe('mur tracé seul', () => {
  // deux murs montants de 60 cm, axes à 0 et 3 m : 2,40 m de libre entre eux ; le mur du bas continue bien plus loin
  const plan = () => { mur('g', [0, 0], [0, 5]); mur('m', [3, 0], [3, 5]); mur('bas', [0, 5], [10, 5]); };
  it('les marges se comptent entre les deux murs voisins, pas sur tout le mur', () => {
    plan(); const g = opGeo(porte(1.2, 5), null)!;
    expect([g.a0, g.a1]).toEqual([.3, 2.7]); expect(g.dL).toBeCloseTo(.485, 3); expect(g.dR).toBeCloseTo(1.085, 3); expect(g.r).toBeNull();
  });
  it('centrer et caler contre un mur', () => {
    plan(); const o = porte(1.2, 5), g = opGeo(o, null)!;
    expect(setDist(o, g, 'l', (g.a1 - g.a0 - g.w) / 2).x).toBeCloseTo(1.5, 3);
    const r = opGeo(setDist(o, g, 'r', 0), null)!; expect(r.dR).toBeCloseTo(0, 3); expect(r.dL).toBeCloseTo(1.57, 3);
  });
  it('plus loin sur le même mur : du mur voisin au bout du mur ; de l\'autre côté, rien ne l\'arrête', () => {
    plan(); const g = opGeo(porte(6, 5), null)!;
    expect(g.a0).toBeCloseTo(3.3, 3); expect(g.a1).toBeCloseTo(10.3, 1); expect([g.m0, g.m1]).toEqual([true, false]);
    const z = opGeo(porte(6, 5), g.other.id)!; expect(z.n).toBe(-g.n); expect(z.a0).toBeLessThan(0);
  });
  it.each(['h', 'v'])('même résultat dans les deux sens du plan (%s)', (d) => {
    const P = (x: number, y: number) => d === 'h' ? [x, y] : [y, x];
    mur('g', P(0, 0), P(0, 5), .2); mur('m', P(4, 0), P(4, 5), .4); mur('bas', P(0, 5), P(4, 5), .1);
    const [x, y] = P(2, 5), g = opGeo(porte(x, y, d), null)!; expect([g.a0, g.a1]).toEqual([.1, 3.8]);
  });
  it('un mur dont le côté est choisi au tracé (épaisseur dehors), un mur isolé, et hors de tout mur', () => {
    mur('g', [0, 0], [0, 5]); mur('m', [3, 0], [3, 5]); mur('bas', [0, 5], [3, 5], .6, { cal: 1 });
    expect([opGeo(porte(1.5, 5), null)!.a0, opGeo(porte(1.5, 5), null)!.a1]).toEqual([0, 3]);
    mur('seul', [20, 0], [24, 0], .1); const s = opGeo(porte(22, 0), null)!; expect(s.a1 - s.a0).toBeCloseTo(4.1, 1); expect(s.m0 || s.m1).toBe(false);
    expect(opGeo(porte(22, 9), null)).toBeNull();
  });
});

it('côté de pièce : mêmes marges qu\'avant, sauf si un mur tracé bute contre lui', () => {
  piece('sejour', 0, 0, 6, 4); const g = opGeo(porte(2, 0), null)!; expect([g.a0, g.a1]).toEqual([0, 6]); expect(g.r.id).toBe('sejour');
  mur('c', [4, 0], [4, 2], .2); const k = opGeo(porte(2, 0), null)!; expect([k.a0, k.a1]).toEqual([0, 3.9]);
});

describe('cotes pendant un déplacement', () => {
  beforeEach(() => { piece('sejour', 0, 0, 6, 4); });
  it('un poteau : ses quatre distances', () => {
    const q = autourDuGeste({ mode: 'imove', moved: true, r: { kind: 'poteau', lvl: 'l1', x: 2, y: 1, c: .2 } }, 'l1');
    expect(q.map((z) => +(z.a1 - z.a0).toFixed(3))).toEqual([1.9, 3.9, .9, 2.9]);
  });
  it('un équipement au mur : le long de ce mur seulement ; rien avant de bouger', () => {
    const d = { mode: 'dmove', moved: true, r: { x: 2, y: 0, wd: 'n' } }; const q = autourDuGeste(d, 'l1');
    expect(q.map((z) => +(z.a1 - z.a0).toFixed(3))).toEqual([2, 4]); expect(autourDuGeste({ ...d, moved: false }, 'l1')).toEqual([]);
  });
  it('un mur tracé : jusqu\'aux murs en face, sans se compter lui-même', () => {
    const w = mur('w', [2, 1], [2, 3], .2), q = autourDuGeste({ mode: 'wmove', id: 'w', moved: true, ws: { w: { ...w, a: [3, 1], b: [3, 3] } } }, 'l1').filter((z) => z.dir === 'h');
    expect(q.map((z) => +(z.a1 - z.a0).toFixed(3))).toEqual([2.9, 2.9]);
  });
  it('collé à un mur : pas de cote dans son épaisseur', () => { expect(autour('l1', { x0: 0, y0: 1, x1: 1, y1: 2 }, 'h').map((z) => +(z.a1 - z.a0).toFixed(3))).toEqual([0, 5]); });
});

it('gauche et droite sont celles de l\'écran, haut et bas sur un mur vertical, sur les quatre murs d\'une pièce', () => {
  piece('sejour', 0, 0, 6, 4);
  for (const [x, y, dir, L] of [[2, 0, 'h', 6], [2, 4, 'h', 6], [0, 2, 'v', 4], [6, 2, 'v', 4]] as const) {
    const o = porte(x, y, dir), g = opGeo(o, null)!, k = dir === 'h' ? 'x' : 'y';
    expect(g.dL).toBeCloseTo(2 - .415, 3); expect(g.dR).toBeCloseTo(L - 2 - .415, 3);
    expect(setDist(o, g, 'l', 0)[k]).toBeCloseTo(.415, 3); expect(setDist(o, g, 'r', 0)[k]).toBeCloseTo(L - .415, 3);
  }
});
