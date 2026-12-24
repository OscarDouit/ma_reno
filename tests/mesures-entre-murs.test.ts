// La mesure tapée est celle entre les murs, et une pièce la garde quand on lui colle une voisine (audit passe 6, T2).
import { beforeEach, describe, expect, it } from 'vitest';
import { C, S } from '../src/app/state';
import { fitNet, keepDims, netArea, netDims, netPts, netSide, opBand, rang, wallModel, freeShift } from '../src/app/thick';
import { pushNet } from '../src/app/push';
import { checkAll } from '../src/app/rules';
import { axSides } from '../src/app/state';
import { inPoly } from '../src/app/geom';

const put = (id: string, x: number, y: number, w: number, d: number, rk?: number) => ((C.rooms as any)[id] = { id, lvl: 'l1', n: id, type: 'autre', x, y, w, d, ...(rk ? { rk } : {}) });
/** Pièce posée à (x, y) avec w et d entre ses murs. */
const add = (id: string, x: number, y: number, w: number, d: number) => { const rk = rang('l1'), r = fitNet(w, d, (a: number, b: number) => ({ id, lvl: 'l1', n: id, type: 'autre', rk, x, y, w: a, d: b })); (C.rooms as any)[id] = r; return r; };
const R = (id: string) => (C.rooms as any)[id];
beforeEach(() => {
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items'] as const) (C as any)[k] = {};
  (C.levels as any).l1 = { id: 'l1', n: 'RDC', o: 0, h: 2.5, ext: .3, int: .1 }; S.lvl = 'l1';
});

describe('mesures entre les murs', () => {
  it('voisine plus longue que la première (relevé de Camille) : la mesure tapée règne sur toute la pièce, sans perte de surface', () => {
    add('s', 0, 0, 5.17, 6.47);
    // entrée de 1,80 × 6,64 collée à gauche, alignée en bas : elle dépasse le séjour de 17 cm en haut
    const rk = rang('l1'); (C.rooms as any).e = fitNet(1.8, 6.64, (a: number, b: number) => ({ id: 'e', lvl: 'l1', n: 'e', type: 'autre', rk, x: -a, y: 6.47 - b, w: a, d: b }));
    expect(netDims(R('e'))).toEqual({ w: 1.8, d: 6.64 });
    expect(netArea(R('e'))).toBeGreaterThan(1.8 * 6.64 - .02);
    expect(netDims(R('s'))).toEqual({ w: 5.17, d: 6.47 });
  });
  it('la première pièce garde sa mesure et sa surface quand on dessine la voisine', () => {
    add('a', 0, 0, 4.21, 5.45); const s = netArea(R('a'));
    add('b', 4.21, 0, 3, 5.45); add('c', 0, 5.45, 4.21, 2);
    expect(netDims(R('a'))).toEqual({ w: 4.21, d: 5.45 }); expect(netArea(R('a'))).toBeCloseTo(s, 6);
    expect(netDims(R('b'))).toEqual({ w: 3, d: 5.45 }); expect(netDims(R('c'))).toEqual({ w: 4.21, d: 2 });
    expect(R('b').w).toBeCloseTo(3.1, 6);
  });
  it('quatre pièces en croix : aucun vide et aucun recouvrement entre les murs et les pièces', () => {
    add('a', 0, 0, 4, 3); add('b', 4, 0, 3, 3); add('c', 0, 3, 4, 3); add('d', 4, 3, 3, 3);
    const m = wallModel('l1') as any, nets = ['a', 'b', 'c', 'd'].map(i => netPts(R(i)));
    for (let x = .013; x < 7.1; x += .037) for (let y = .017; y < 6.1; y += .041) {
      const inNet = nets.filter(P => inPoly(P, x, y)).length, inWall = m.inner.some((s: any) => s.qs.some((q: any) => inPoly(q, x, y)));
      expect(inNet + (inWall ? 1 : 0), `${x} ${y}`).toBe(1);
    }
  });
  it('maison dessinée avant : murs centrés, surfaces inchangées, y compris quand on ajoute une pièce', () => {
    put('a', 0, 0, 4, 3); put('b', 4, 0, 3, 3);
    expect(netDims(R('a')).w).toBeCloseTo(3.95, 6); expect(netDims(R('b')).w).toBeCloseTo(2.95, 6);
    expect((wallModel('l1') as any).inner[0].sh).toBeUndefined();
    const s = [netArea(R('a')), netArea(R('b'))]; add('c', 7, 0, 2, 3);
    expect([netArea(R('a')), netArea(R('b'))]).toEqual(s); expect(netDims(R('c')).w).toBe(2);
  });
  it('mur tracé sur le côté commun : son épaisseur se prend sur la pièce la plus récente, et il se dessine à sa place', () => {
    add('a', 0, 0, 4, 3); add('b', 4, 0, 3, 3);
    (C.walls as any).w = { id: 'w', lvl: 'l1', k: 'porteur', t: .2, a: [4, 0], b: [4, 3] };
    expect(netDims(R('a')).w).toBe(4); expect(netDims(R('b')).w).toBeCloseTo(2.9, 6);
    expect(freeShift((C.walls as any).w)![0]).toBeCloseTo(.1, 6);
  });
  it('mesure tapée ensuite : la valeur demandée est celle entre les murs, les voisines gardent la leur', () => {
    add('a', 0, 0, 4, 3); add('b', 4, 0, 3, 3); add('c', 7.1, 0, 2, 3);
    for (const q of pushNet(R('b'), 'w', 3.33).rooms) (C.rooms as any)[q.id] = q;
    expect(['a', 'b', 'c'].map(i => netDims(R(i)).w)).toEqual([4, 3.33, 2]);
    put('a', 0, 10, 4, 3); put('b', 4, 10, 3, 3); delete (C.rooms as any).c;
    for (const q of pushNet(R('a'), 'w', 4.1).rooms) (C.rooms as any)[q.id] = q;
    expect(netDims(R('a')).w).toBeCloseTo(4.1, 6); expect(netDims(R('b')).w).toBeCloseTo(2.95, 6);
  });
  it('porte sur le mur commun : au milieu du mur dessiné ; distances comptées depuis la face des murs', () => {
    add('a', 0, 0, 4, 3); add('b', 4, 0, 3, 3);
    const B = opBand({ lvl: 'l1', dir: 'v', x: 4, y: 1.5, w: .8 }) as any;
    expect(B.o.x).toBeCloseTo(4.05, 6); expect(B.T).toBe(.1);
    const n = axSides(R('b')).find((s: any) => s.dir === 'h' && s.line === 0)!; expect(netSide(R('b'), n).a0).toBeCloseTo(4.1, 6);
  });
  it('pièce déplacée contre une autre : les deux gardent leurs mesures', () => {
    add('a', 0, 0, 4, 3); add('b', 6, 0, 3, 3);
    for (const [r0, x] of [['b', 4], ['a', 2]] as const) {
      put('a', 0, 0, 4, 3, 1); put('b', 6, 0, 3, 3, 2);
      const z: any = keepDims(R(r0), { ...R(r0), x }); (C.rooms as any)[r0] = z;
      expect([netDims(R('a')).w, netDims(R('b')).w], r0).toEqual([4, 3]);
    }
  });
  it('mesures qui ne tombent pas juste : écart signalé, sauf si c\'est voulu ou dans une ancienne maison', () => {
    add('a', 0, 0, 4, 3); add('b', 0, 3, 4.05, 3);
    const E = checkAll().filter((c: any) => c.ec); expect(E).toHaveLength(1); expect(E[0].msg).toContain('5 cm');
    R('b').ecok = ['a']; expect(checkAll()).toHaveLength(0);
    put('a', 0, 0, 4, 3); put('b', 0, 3, 4.05, 3); expect(checkAll()).toHaveLength(0);
  });
  it('voisine supprimée : la pièce qui reste garde sa mesure, sa porte suit le mur', async () => {
    const { delRoom } = await import('../src/app/rooms');
    add('a', 0, 0, 4, 3); add('b', 4, 0, 3, 3); add('c', R('b').x + R('b').w, 0, 2, 3);
    (C.openings as any).o = { id: 'o', lvl: 'l1', kind: 'porte', dir: 'v', x: 4, y: 1.5, w: .8 };
    (C.openings as any).f = { id: 'f', lvl: 'l1', kind: 'fenetre', dir: 'h', x: 5.5, y: 0, w: 1 };
    try { delRoom('a') } catch { /* pas de page à redessiner ici */ } expect(R('a')).toBeUndefined();
    expect(netDims(R('b'))).toEqual({ w: 3, d: 3 }); expect(netDims(R('c')).w).toBe(2);
    expect((C.openings as any).f.x).toBe(5.5);
  });
});
