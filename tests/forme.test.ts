// Pièce logée dans une autre et coins coupés (audit passe 6, T5).
import { beforeEach, describe, expect, it } from 'vitest';
import { C, S } from '../src/app/state';
import { base, cutCorner, lodge, lodgedSide, moveLodged, without } from '../src/app/forme';
import { netArea, netDims } from '../src/app/thick';
import { moveSide } from '../src/app/walls';

const R = (id: string) => (C.rooms as any)[id];
const add = (id: string, x: number, y: number, w: number, d: number, o = {}) => ((C.rooms as any)[id] = { id, lvl: 'l1', n: id, type: 'autre', x, y, w, d, rk: Object.keys(C.rooms).length + 1, ...o });
const put = (L: any[]) => { for (const q of L) (C.rooms as any)[q.id] = q; };
beforeEach(() => {
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items'] as const) (C as any)[k] = {};
  (C.levels as any).l1 = { id: 'l1', n: 'RDC', o: 0, h: 2.5, ext: .3, int: .1 }; S.lvl = 'l1';
  add('s', 0, 0, 5, 4);
});
const loge = (id: string, x: number, y: number, w: number, d: number) => { const z: any = lodge({ id, lvl: 'l1', n: id, type: 'autre', x, y, w, d, rk: 9 }); if (z) put([z.r, z.host]); return z; };

describe('pièce logée', () => {
  it('dans un angle : la grande pièce la contourne, garde ses mesures, et perd la place prise', () => {
    const s = netArea(R('s')); expect(loge('p', 4.05, .1, .9, 1.5)).toBeTruthy();
    expect(R('p')).toMatchObject({ x: 4.05, y: 0, w: .95, d: 1.6, dans: 's' });
    expect(netDims(R('s'))).toEqual({ w: 5, d: 4 }); expect(s - netArea(R('s'))).toBeCloseTo(.95 * 1.6, 6);
    expect(base(R('s'))).toMatchObject({ x: 0, y: 0, w: 5, d: 4, coins: {} }); expect(netDims(R('p'))).toEqual({ w: .85, d: 1.5 });
  });
  it('contre un seul mur, puis deux pièces logées ; au milieu, elle n\'est pas logée', () => {
    expect(loge('p', 2, 0, 1, 1)).toBeTruthy(); expect(loge('q', 0, 3, 1, 1)).toBeTruthy(); expect(base(R('s'))!.N).toHaveLength(2);
    expect(loge('m', 2, 2, .8, .8)).toBeNull(); expect(loge('h', 4, 1, 3, 1)).toBeNull();
  });
  it('sa mesure change : le mur avec la grande pièce bouge, pas la maison', () => {
    loge('p', 4, 0, 1, 1.5); const m = lodgedSide(R('p'), 'w', 1.2)!, z: any = moveSide(m.v as any, m.off); expect(z.err).toBeUndefined(); put(z.rooms);
    expect(netDims(R('p')).w).toBeCloseTo(1.2, 6); expect(R('p').x + R('p').w).toBeCloseTo(5, 6); expect(netDims(R('s'))).toEqual({ w: 5, d: 4 });
    const n = lodgedSide(R('p'), 'd', 1)!; put((moveSide(n.v as any, n.off) as any).rooms); expect(netDims(R('p')).d).toBeCloseTo(1, 6); expect(base(R('s'))).toBeTruthy();
  });
  it('déplacée d\'un angle à l\'autre : elle garde ses mesures ; déplacer la grande l\'emmène', () => {
    loge('p', 4, 0, 1, 1.5); const n = netDims(R('p'));
    put(moveLodged(R('p'), { ...R('p'), x: 1.5, y: 2.45 })!.rooms); expect(netDims(R('p')).w).toBeCloseTo(n.w, 6); expect(netDims(R('p')).d).toBeCloseTo(n.d, 6);
    expect(base(R('s'))).toBeTruthy(); const p = R('p');
    put(moveLodged(R('s'), { ...R('s'), x: 10, y: 1 })!.rooms); expect(R('p')).toMatchObject({ x: p.x + 10, y: p.y + 1 }); expect(base(R('s'))).toMatchObject({ x: 10, y: 1, w: 5, d: 4 });
  });
  it('retirée : la grande pièce retrouve son rectangle', () => { loge('p', 4, 0, 1, 1.5); expect(without(R('p'))).toMatchObject({ x: 0, y: 0, w: 5, d: 4, poly: null }); });
});
describe('coin coupé', () => {
  it('se coupe, se relit, se remet droit', () => {
    for (const k of ['nw', 'ne', 'se', 'sw']) {
      const q: any = cutCorner(R('s'), k, 1, .5); expect(q.poly).toHaveLength(5); expect(base(q)).toMatchObject({ w: 5, d: 4, coins: { [k]: [1, .5] } });
      expect(cutCorner(q, k, 0, 0)).toMatchObject({ w: 5, d: 4, poly: null });
    }
  });
});
describe('mesure tapée sur une pièce qui en loge une autre', () => {
  it('la largeur change : le placard suit son mur, le coin coupé reste, la voisine se décale', async () => {
    const { push } = await import('../src/app/push'); const go = (r: any, k: string, v: number) => { try { push(r, k, v); } catch { /* pas de page à redessiner ici */ } };
    loge('p', 4, 0, 1, 1.5); put([{ ...cutCorner(R('s'), 'sw', 1, 1)! }]); add('v', 5, 0, 2, 4);
    const n = netDims(R('p')), v = netDims(R('v'));
    (C.openings as any).o = { id: 'o', lvl: 'l1', kind: 'porte', dir: 'h', x: 4.5, y: 1.5, w: .7 };
    go(R('s'), 'w', 5.4); expect(netDims(R('s'))).toEqual({ w: 5.4, d: 4 }); expect(netDims(R('p'))).toEqual(n); expect(netDims(R('v'))).toEqual(v);
    expect(base(R('s'))!.coins).toEqual({ sw: [1, 1] }); expect(R('p').x).toBeCloseTo(4.4, 6); expect((C.openings as any).o.x).toBeCloseTo(4.9, 6);
    go(R('p'), 'w', 1); expect(netDims(R('p')).w).toBeCloseTo(1, 6); expect(netDims(R('s')).w).toBeCloseTo(5.4, 6);
    // la voisine de gauche pousse l'ensemble
    add('g', -2, 0, 2, 4); go(R('g'), 'w', 2.5); expect(netDims(R('p')).w).toBeCloseTo(1, 6); expect(base(R('s'))!.N).toHaveLength(1);
  });
});
