// Épaisseur réelle des murs : façades vers l'extérieur, murs intérieurs centrés, surfaces nettes.
import { beforeEach, describe, expect, it } from 'vitest';
import { C } from '../src/app/state';
import { netArea, netPts, opBand, wallModel, wallShift } from '../src/app/thick';

const room = (id: string, x: number, y: number, w: number, d: number, type = 'autre') => ((C.rooms as any)[id] = { id, lvl: 'l1', n: id, type, x, y, w, d });
beforeEach(() => {
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items'] as const) (C as any)[k] = {};
  (C.levels as any).l1 = { id: 'l1', n: 'RDC', o: 0, h: 2.5, ext: .3, int: .1 };
});

describe('épaisseur des murs', () => {
  it("pièce seule : le bord est la face intérieure, la façade part vers l'extérieur", () => {
    room('a', 0, 0, 4, 3);
    expect(netArea(C.rooms.a)).toBeCloseTo(12, 6);
    const o = wallModel('l1').outer, xs = o.map(p => p[0]), ys = o.map(p => p[1]);
    expect(Math.min(...xs)).toBeCloseTo(-.3, 6); expect(Math.max(...xs)).toBeCloseTo(4.3, 6);
    expect(Math.min(...ys)).toBeCloseTo(-.3, 6); expect(Math.max(...ys)).toBeCloseTo(3.3, 6);
  });
  it('deux pièces voisines : le mur commun est centré et retire une demi-épaisseur de chaque côté', () => {
    room('a', 0, 0, 4, 3); room('b', 4, 0, 2, 3);
    expect(netArea(C.rooms.a)).toBeCloseTo(3.95 * 3, 6);
    expect(netArea(C.rooms.b)).toBeCloseTo(1.95 * 3, 6);
    const xs = netPts(C.rooms.b).map(p => p[0]);
    expect(Math.min(...xs)).toBeCloseTo(4.05, 6);
    expect(wallModel('l1').inner).toHaveLength(1);
  });
  it('un mur tracé sur le côté commun impose son épaisseur', () => {
    room('a', 0, 0, 4, 3); room('b', 4, 0, 2, 3);
    (C.walls as any).w = { id: 'w', lvl: 'l1', k: 'porteur', t: .2, a: [4, 0], b: [4, 3] };
    expect(netArea(C.rooms.a)).toBeCloseTo(3.9 * 3, 6);
    expect(wallModel('l1').inner).toHaveLength(0);
  });
  it("un mur tracé en bord de maison part vers l'extérieur avec son épaisseur", () => {
    room('a', 0, 0, 4, 3);
    (C.walls as any).w = { id: 'w', lvl: 'l1', k: 'porteur', t: .5, a: [0, 0], b: [4, 0] };
    expect(netArea(C.rooms.a)).toBeCloseTo(12, 6);
    const ys = wallModel('l1').outer.map(p => p[1]);
    expect(Math.min(...ys)).toBeCloseTo(-.5, 6);
    expect(wallShift(C.walls.w)![1]).toBeCloseTo(-.25, 6);
  });
  it("une terrasse ne compte pas comme pièce : le mur qui la borde est une façade", () => {
    room('a', 0, 0, 4, 3); room('t', 0, 3, 4, 2, 'exterieur');
    expect(netArea(C.rooms.a)).toBeCloseTo(12, 6);
    const ys = wallModel('l1').outer.map(p => p[1]);
    expect(Math.max(...ys)).toBeCloseTo(3.3, 6);
  });
  it("une fenêtre en façade se place au milieu de l'épaisseur", () => {
    room('a', 0, 0, 4, 3);
    const b = opBand({ id: 'o', lvl: 'l1', dir: 'h', x: 2, y: 0, w: 1 } as any)!;
    expect(b.T).toBeCloseTo(.3, 6); expect(b.o.y).toBeCloseTo(-.15, 6);
    expect(opBand({ id: 'p', lvl: 'l1', dir: 'v', x: 4, y: 1.5, w: .8 } as any)!.o.x).toBeCloseTo(4.15, 6);
  });
});
