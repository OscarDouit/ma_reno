// Outil Mètre : les repères deviennent des points d'accroche.
import { beforeEach, describe, expect, it } from 'vitest';
import { C, S } from '../src/app/state';
import { guideCuts, guideSnap, guideXY } from '../src/app/guides';
import { wSnap } from '../src/app/walls';

beforeEach(() => {
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items'] as const) (C as any)[k] = {};
  (C.levels as any).l1 = { id: 'l1', n: 'RDC', o: 0, guides: [{ id: 'g1', k: 'l', p: [1.2, 0], u: [0, 1] }, { id: 'g2', k: 'l', p: [0, 2], u: [1, 0] }, { id: 'g3', k: 'p', p: [3, 3] }] };
  (C.rooms as any).a = { id: 'a', lvl: 'l1', n: 'a', type: 'autre', x: 0, y: 0, w: 5, d: 4 };
  (S as any).lvl = 'l1';
});

describe('repères', () => {
  it('croisements entre repères et avec les murs', () => {
    const P = guideSnap('l1').pts.map(p => p.join(','));
    expect(P).toContain('1.2,2');   // deux repères
    expect(P).toContain('1.2,0');   // repère × bord de pièce
    expect(P).toContain('5,2');
    expect(P).toContain('3,3');     // point de repère
  });
  it('un mur s\'accroche au croisement', () => {
    const q = wSnap({ x: 1.23, y: 1.97 }, .01, null, false);
    expect([q.x, q.y]).toEqual([1.2, 2]);
  });
  it('ouvertures et pièces : positions le long d\'un mur, axes droits', () => {
    expect(guideCuts('l1', 'h', 0)).toContain(1.2);
    expect(guideXY('l1')).toEqual({ xs: [1.2, 3], ys: [2, 3] });
  });
});

describe('accroches du Mètre', () => {
  it('face intérieure, axe et face extérieure de la façade', async () => {
    const { mSnap } = await import('../src/app/guides');
    (C.levels as any).l1.guides = [];
    expect(mSnap({ x: -.29, y: 2.03 }, .005, null, false)).toMatchObject({ x: -.3, k: 'on' });
    expect(mSnap({ x: -.16, y: 2.03 }, .005, null, false)).toMatchObject({ x: -.15, k: 'on' });
    expect(mSnap({ x: .01, y: 2.03 }, .005, null, false)).toMatchObject({ x: 0, k: 'on' });
  });
  it('tableaux d\'une ouverture', async () => {
    const { mSnap } = await import('../src/app/guides');
    (C.levels as any).l1.guides = [];
    (C.openings as any).o1 = { id: 'o1', lvl: 'l1', kind: 'porte', dir: 'h', x: 2, y: 4, w: .9 };
    const q = mSnap({ x: 1.56, y: 4.06 }, .005, null, false);
    expect(q.x).toBeCloseTo(1.55, 3);
  });
});

describe('sélection par cadre', () => {
  it('fenêtre (vers la droite) : dedans ; capture (vers la gauche) : touché', async () => {
    const { boxPick } = await import('../src/app/select');
    (C.rooms as any).b = { id: 'b', lvl: 'l1', n: 'b', type: 'autre', x: 5, y: 0, w: 3, d: 4 };
    (C.levels as any).l1.dims = [{ id: 'd1', a: [0, 5], b: [5, 5], o: 0 }];
    const W = boxPick('l1', { x: -1, y: -1 }, { x: 5.5, y: 6 });
    expect(W.rooms).toEqual(['a']); expect(W.dims).toEqual(['d1']); expect(W.guides.sort()).toEqual(['g1', 'g2', 'g3']); // les repères infinis sont pris dès qu'ils croisent le cadre
    const X = boxPick('l1', { x: 5.5, y: 1 }, { x: 4.5, y: 2 });
    expect(X.rooms.sort()).toEqual(['a', 'b']); expect(X.guides).toContain('g2');
  });
});
