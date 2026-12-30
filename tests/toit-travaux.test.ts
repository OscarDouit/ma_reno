// Le toit suit les travaux (tests du 30 décembre 2026) : pièce démolie, pièce créée, et rien ne change avant travaux ni sur un toit déjà réglé.
import { beforeEach, describe, expect, it } from 'vitest';
import { C, S } from '../src/app/state';
import { autoSecs, roofGeom, roofSecs, roofZ, winCorners } from '../src/app/roof';

const room = (id: string, lvl: string, x: number, y: number, w: number, d: number, more = {}) => ((C.rooms as any)[id] = { id, lvl, n: id, type: 'autre', x, y, w, d, ...more });
const dans = (ph: string, f: () => any) => { const o = (S as any).phase; (S as any).phase = ph; try { return f(); } finally { (S as any).phase = o; } };
const main = (ph: string) => dans(ph, () => (roofSecs() as any[]).find((s) => s.id === 'main'));
const cotes = (s: any) => [s.x0, s.x1, s.y0, s.y1].map((v: number) => Math.round(v * 100) / 100);
const z = (ph: string, x: number, y: number) => dans(ph, () => roofZ(roofGeom(), x, y));
beforeEach(() => {
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items'] as const) (C as any)[k] = {};
  (C as any).meta = null; (S as any).phase = 'existant';
  (C.levels as any).l0 = { id: 'l0', n: 'RDC', o: 0, h: 2.5, ext: .3, int: .1, ground: true };
});

describe('pièce démolie', () => {
  it('le toit s\'arrête à la maison qui reste, avant travaux il ne change pas', () => {
    room('a', 'l0', 0, 0, 5, 4); room('b', 'l0', 5, 0, 4, 4); const avant = cotes(main('existant')); expect(main('projet').autre).toBeUndefined();
    (C.rooms as any).b.ph = 'demol';
    expect(cotes(main('existant'))).toEqual(avant); expect(z('existant', 7.5, 2)).not.toBeNull();
    expect(z('projet', 7.5, 2)).toBeNull(); expect(z('projet', 2, 2)).not.toBeNull(); expect(main('projet').x1).toBeCloseTo(5.3, 1);
    expect(main('projet').dir).toBe('x'); // le faîtage ne tourne pas
  });
  it('un angle démoli ne reste pas couvert', () => {
    room('a', 'l0', 0, 0, 5, 4); room('b', 'l0', 5, 0, 5, 4); room('c', 'l0', 0, 4, 5, 4); room('d', 'l0', 5, 4, 5, 4, { ph: 'demol' });
    expect(z('existant', 8, 7)).not.toBeNull(); expect(main('existant').suit || '').toBe('');
    expect(z('projet', 8, 7)).toBeNull(); expect(z('projet', 2, 7)).not.toBeNull(); expect(z('projet', 8, 2)).not.toBeNull();
  });
  it('une fenêtre de toit reste à sa place sur la maison', () => {
    room('a', 'l0', 0, 0, 5, 6); room('b', 'l0', 5, 0, 5, 6); const w = { id: 'w', r: 'main', pan: 0, u: 8, v: 2, sz: '78x98', ph: 'garde' };
    const c = (ph: string) => dans(ph, () => (winCorners(roofGeom(), w) as any).map((p: number[]) => p.map((v) => Math.round(v * 1000) / 1000)));
    const p0 = c('existant'); (C.rooms as any).a.ph = 'demol'; expect(c('projet')).toEqual(p0);
  });
  it('un toit corrigé après travaux laisse celui d\'avant intact', () => {
    room('a', 'l0', 0, 0, 5, 4); room('b', 'l0', 5, 0, 4, 4, { ph: 'demol' }); const avant = cotes(main('existant'));
    const L = dans('projet', () => (roofSecs() as any[]).map((s) => ({ ...s, x1: s.x1 + 1 }))); (C as any).meta = { roof: { secs: L } };
    expect(cotes(main('existant'))).toEqual(avant); expect(main('projet').x1).toBeCloseTo(6.3, 1);
  });
});

describe('pièce créée', () => {
  it('contre une maison de plain-pied, elle a son propre toit et celui de la maison ne change pas', () => {
    room('a', 'l0', 0, 0, 8, 6); const avant = cotes(main('existant')); room('n', 'l0', 2, 6, 3, 3, { ph: 'neuf' });
    expect(main('projet').autre).toBeUndefined(); expect(cotes(main('projet'))).toEqual(avant); expect(z('existant', 3.5, 8)).toBeNull();
    expect(z('projet', 3.5, 8)).toBeCloseTo(2.8, 1); expect(z('projet', 7, 8)).toBeNull();
  });
  it('au rez-de-chaussée d\'une maison à étage et combles, son toit est posé sur ses murs', () => {
    for (const [l, n, o] of [['l1', 'Étage', 1], ['l2', 'Combles', 2]] as const) (C.levels as any)[l] = { id: l, n, o, h: 2.5, ext: .3, int: .1 };
    room('a', 'l0', 0, 0, 9, 7.5); room('b', 'l1', 0, 0, 9, 7.5); room('c', 'l2', 1, 1, 7, 5.5, { type: 'combles', plaf: '2y', lo: .8 }); room('n', 'l0', 6.75, 7.5, 2.25, 2.4, { ph: 'neuf' });
    const G = dans('projet', () => roofGeom()) as any, p = (r: string) => G.parts.find((q: any) => q.r === r).G; expect(p('n').zb).toBeCloseTo(2.5); expect(p('main').zb).toBeCloseTo(6.2);
  });
});

it('un toit déjà enregistré garde ses mesures, avant comme après travaux', () => {
  room('a', 'l0', 0, 0, 5, 4); room('b', 'l0', 5, 0, 4, 4); const L = (autoSecs() as any[]).map((s) => ({ ...s, x1: s.x1 + .5, pente: 35 })); (C as any).meta = { roof: { secs: L } };
  (C.rooms as any).b.ph = 'demol'; room('n', 'l0', 0, 4, 3, 3, { ph: 'neuf' });
  expect(dans('existant', roofSecs)).toEqual(L); expect(dans('projet', roofSecs)).toEqual(L);
});
