// Terrain : géométrie du plan de masse (sans réseau).
import { beforeEach, describe, expect, it } from 'vitest';
import { C } from '../src/app/state';
import { houseOnSite, limitDims, mainAngle, proj, segSeg, selEdges, unionArea } from '../src/app/site';
import { setLimitDist } from '../src/app/site-fiche';

const sq = (x: number, y: number, w: number, h: number) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const flat = (P: number[][]) => P.flat();
beforeEach(() => {
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items'] as const) (C as any)[k] = {};
  (C.levels as any).l0 = { id: 'l0', n: 'RDC', o: 0, h: 2.5, ext: .3, int: .1, ground: true };
  (C as any).meta = null;
});

describe('terrain', () => {
  it('projection locale : 1° de latitude ≈ 111 km, y vers le sud', () => {
    const p = proj(2, 48); const [x, y] = p(2, 48.001);
    expect(x).toBeCloseTo(0, 6); expect(y).toBeCloseTo(-111.3, 0);
  });
  it('surface d\'une union de polygones qui se recouvrent', () => {
    expect(unionArea([sq(0, 0, 4, 3), sq(2, 0, 4, 3)])).toBeCloseTo(18, 0);
  });
  it('distance entre segments et orientation principale', () => {
    expect(segSeg([0, 0], [4, 0], [1, 3], [3, 3]).d).toBeCloseTo(3, 6);
    expect(mainAngle([[[0, 0], [10, 10], [9, 11], [-1, 1]]])).toBeCloseTo(45, 6);
  });
  it('contour de deux parcelles voisines : le côté commun disparaît', () => {
    const s: any = { sel: ['a', 'b'], data: { parcels: [{ id: 'a', r: [flat(sq(0, 0, 10, 10))] }, { id: 'b', r: [flat(sq(10, 0, 10, 10))] }] } };
    expect(selEdges(s).length).toBe(6);
  });
  it('maison placée au centre du terrain : 4 distances aux limites', () => {
    (C.rooms as any).a = { id: 'a', lvl: 'l0', n: 'a', type: 'autre', x: 0, y: 0, w: 6, d: 4 };
    const s: any = { sel: ['p'], dx: 10, dy: 10, data: { parcels: [{ id: 'p', r: [flat(sq(0, 0, 20, 20))] }], bati: [], roads: [] } };
    (C as any).meta = { id: 'house', site: s, print: { north: 0 } };
    const H = houseOnSite(s).P; expect(H.length).toBeGreaterThan(0);
    const d = limitDims(s).map(x => Math.round(x.d * 100) / 100).sort((a, b) => a - b);
    // 6,6 × 4,6 hors tout (façades 0,30) centré en (10, 10)
    expect(d).toEqual([7.7, 7.7, 6.7, 6.7].sort((a, b) => a - b));
  });
  it('cotes aux limites : la deuxième cote garde la première', () => {
    (C.rooms as any).a = { id: 'a', lvl: 'l0', n: 'a', type: 'autre', x: 0, y: 0, w: 6, d: 4 };
    const s: any = { sel: ['p'], dx: 10, dy: 10, data: { parcels: [{ id: 'p', r: [flat(sq(0, 0, 20, 20))] }], bati: [], roads: [] } };
    (C as any).meta = { id: 'house', site: s, print: { north: 0 } };
    const L = limitDims(s), a = L[0], b = L.find(x => Math.abs((x.p[0] - x.q[0]) * (a.p[0] - a.q[0]) + (x.p[1] - x.q[1]) * (a.p[1] - a.q[1])) < 1e-6)!;
    const s1 = { ...s, ...setLimitDist(s, a.k, 3) }; (C as any).meta.site = s1;
    const s2 = { ...s1, ...setLimitDist(s1, b.k, 2) };
    const d = limitDims(s2);
    expect(d.find(x => x.k === a.k)!.d).toBeCloseTo(3, 3); expect(d.find(x => x.k === b.k)!.d).toBeCloseTo(2, 3);
  });
});
