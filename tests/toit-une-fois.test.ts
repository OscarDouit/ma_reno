// Q21 (audit passe 4) : le toit mémorisé est vérifié une fois par calcul, pas une fois par point mesuré.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { C, S } from '../src/app/state';
import { houseSurf, hsp, lowH, roofCeilArea, roofOut, roomSurf } from '../src/app/surfaces';
import { roofGeomC, roofOnce } from '../src/app/roof';

const room = (id: string, lvl: string, x: number, y: number, w: number, d: number, more = {}) => ((C.rooms as any)[id] = { id, lvl, n: id, type: 'autre', x, y, w, d, ...more });
beforeEach(() => {
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items'] as const) (C as any)[k] = {};
  (C as any).meta = null; (S as any).phase = 'existant';
  (C.levels as any).l0 = { id: 'l0', n: 'RDC', o: 0, h: 2.5, ext: .3, int: .1, ground: true };
  (C.levels as any).l1 = { id: 'l1', n: 'Combles', o: 1, h: 2.5, ext: .3, int: .1 };
  room('a', 'l0', 0, 0, 8, 6); room('k', 'l1', 0, 0, 8, 6, { type: 'combles', cmb: 'amg' });
});
/** Nombre de vérifications du toit (la maquette transformée en texte) pendant un calcul. */
function verifs(fn: () => unknown) {
  const vrai = JSON.stringify; let n = 0;
  const spy = vi.spyOn(JSON, 'stringify').mockImplementation(((v: any, ...a: any[]) => { if (Array.isArray(v) && v[1] === C.levels) n++; return (vrai as any)(v, ...a); }) as any);
  try { fn(); } finally { spy.mockRestore(); }
  return n;
}

describe('toit vérifié une fois par calcul', () => {
  it('surfaces de la maison et de la pièce sous le toit', () => {
    expect(verifs(() => houseSurf())).toBe(1);
    expect(verifs(() => roomSurf(C.rooms.k))).toBe(1);
    expect(verifs(() => roofCeilArea(C.rooms.k))).toBe(1);
    expect(verifs(() => roofOut(C.rooms.k))).toBe(1);
    expect(verifs(() => hsp(C.rooms.k))).toBeLessThanOrEqual(2);
    expect(verifs(() => lowH(C.rooms.k))).toBeLessThanOrEqual(2);
  });
  it('une modification entre deux calculs est toujours prise en compte', () => {
    const h = hsp(C.rooms.k), s = houseSurf().hab;
    (C as any).meta = { roof: { pente: 20 } };
    expect(hsp(C.rooms.k)).toBeLessThan(h); expect(houseSurf().hab).toBeLessThan(s);
    (C as any).meta = null;
    expect(hsp(C.rooms.k)).toBeCloseTo(h, 9);
  });
  it("le contour libre d'une pièce compte aussi", () => {
    const x1 = roofGeomC().box.x1;
    // même boîte englobante, contour différent : l'ancienne vérification ne voyait rien
    const top = room('a', 'l0', 0, 0, 8, 6, { poly: [[0, 0], [8, 0], [8, 6], [0, 6]] }), G = roofGeomC();
    expect(G.box.x1).toBeCloseTo(x1, 6);
    top.poly = [[0, 0], [4, 0], [4, 6], [0, 6]];
    expect(roofGeomC()).not.toBe(G);
  });
  it("changer d'état (existant, projet) pendant un calcul est pris en compte, et une erreur ne fige rien", () => {
    const pan = (id: string, x0: number, x1: number, ph: string) => ({ id, x0, x1, y0: 0, y1: 6, type: '2p', dir: 'auto', pente: 40, deb: 0, mat: 'ardoise', ph });
    (C as any).meta = { roof: { secs: [pan('m', 0, 8, 'garde'), pan('n', 8, 12, 'neuf')] } };
    roofOnce(() => {
      const e = roofGeomC(); (S as any).phase = 'projet'; const p = roofGeomC();
      expect(p.box.x1).toBeGreaterThan(e.box.x1);
      (S as any).phase = 'existant'; expect(roofGeomC().box.x1).toBeCloseTo(e.box.x1, 6);
    });
    expect(() => roofOnce(() => { roofGeomC(); throw new Error('x'); })).toThrow();
    const a = roofGeomC(); (C as any).meta = { roof: { pente: 10 } }; expect(roofGeomC()).not.toBe(a);
  });
});
