// Murs de pièce : glisser un côté, appuis de poutre en façade.
import { beforeEach, describe, expect, it } from 'vitest';
import { C, S } from '../src/app/state';
import { moveSide, sideAt, wSnap } from '../src/app/walls';
import { beamRule } from '../src/app/rules';

const room = (id: string, x: number, y: number, w: number, d: number) => ((C.rooms as any)[id] = { id, lvl: 'l1', n: id, type: 'autre', x, y, w, d });
beforeEach(() => {
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items'] as const) (C as any)[k] = {};
  (C.levels as any).l1 = { id: 'l1', n: 'RDC', o: 0 };
  room('a', 0, 0, 5, 4.5); room('b', 5, 0, 4, 3.5); room('c', 5, 3.5, 2, 4);
});

describe('glisser un mur de pièce', () => {
  it('élargit une pièce et rétrécit la voisine, avec décroché si le côté est partiel', () => {
    const v = sideAt('l1', { x: 5, y: 1 }, .01)!;
    expect(v.out).toBe(0);
    const m = moveSide(v, -.5) as any;
    expect(m.err).toBeUndefined();
    const b = m.rooms.find((r: any) => r.id === 'b'), a = m.rooms.find((r: any) => r.id === 'a');
    expect([b.x, b.w]).toEqual([5.5, 3.5]);
    expect(a.poly.length).toBe(6);
    expect(m.rooms.find((r: any) => r.id === 'c')).toBeDefined();
  });
  it('refuse une pièce écrasée', () => {
    const v = sideAt('l1', { x: 5, y: 1 }, .01)!;
    expect((moveSide(v, -4) as any).err).toBeTruthy();
  });
});

describe('poutre en façade', () => {
  it('appuyée dans toute l\'épaisseur de la façade', () => {
    // façade ouest : de x = -0,30 à 0 ; appui dans la moitié extérieure
    expect(beamRule({ lvl: 'l1', a: [-.25, 2], b: [5, 2] })).toBeNull();
    expect(beamRule({ lvl: 'l1', a: [-.15, 2], b: [5, 2] })).toBeNull();
    expect(beamRule({ lvl: 'l1', a: [1, 2], b: [3, 2] })).toBeTruthy();
  });
  it('logée dans la façade', () => {
    expect(beamRule({ lvl: 'l1', a: [-.25, 1], b: [-.25, 3] })).toBeNull();
  });
});

describe('accroche des poutres', () => {
  it('s\'accroche au milieu de l\'épaisseur d\'une façade', () => {
    (S as any).lvl = 'l1';
    const q = wSnap({ x: -.11, y: 2 }, .01, null, false, null, true);
    expect(q.x).toBeCloseTo(-.15, 3);
    expect(beamRule({ lvl: 'l1', a: [q.x, q.y], b: [5, q.y] })).toBeNull();
    // et au milieu de sa longueur
    const m = wSnap({ x: -.13, y: 2.3 }, .01, null, false, null, true);
    expect([m.x, m.y]).toEqual([-.15, 2.25]);
  });
  it('le tracé des murs garde l\'accroche au bord des pièces', () => {
    (S as any).lvl = 'l1';
    expect(wSnap({ x: -.05, y: 2 }, .01, null, false).x).toBe(0);
  });
});

describe('poutre qui traverse une façade', () => {
  it('s\'arrête sur l\'axe du mur', () => {
    (S as any).lvl = 'l1';
    const q = wSnap({ x: -.7, y: 2.03 }, .01, [3, 2], false, null, true);
    expect([q.x, q.y]).toEqual([-.15, 2]);
    const r = wSnap({ x: -.25, y: 1 }, .01, null, false, null, true);
    expect(r.x).toBeCloseTo(-.15, 3);
  });
});
