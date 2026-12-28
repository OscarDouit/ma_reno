// Toit qui suit la maison (demande d'Oscar, 2026-12-25) : un faîtage, une pente, chaque pan s'arrête au mur qu'il couvre.
import { beforeEach, describe, expect, it } from 'vitest';
import { C, S } from '../src/app/state';
import { inPoly2, panAt, roofArea, roofGeom, roofIso, roofZ, winMove, winPos, autoSecs } from '../src/app/roof';
import { basPan, coupe } from '../src/app/toit-contour';
import { polyArea } from '../src/app/geom';
import { elevation } from '../src/app/elev';

const room = (id: string, x: number, y: number, w: number, d: number, more = {}) => ((C.rooms as any)[id] = { id, lvl: 'l0', n: id, type: 'autre', x, y, w, d, ...more });
beforeEach(() => {
  for (const k of ['levels', 'rooms', 'openings', 'walls', 'items'] as const) (C as any)[k] = {};
  (C as any).meta = null; (S as any).phase = 'existant';
  (C.levels as any).l0 = { id: 'l0', n: 'RDC', o: 0, h: 2.5, ext: .3, int: .1, ground: true };
  // 12 m de long ; à droite, la maison avance de 2 m vers le bas du plan
  room('a', 0, 0, 7, 6); room('b', 7, 0, 5, 8);
});
const t = Math.tan(35 * Math.PI / 180);
const pose = (more = {}) => { const [m] = autoSecs() as any[]; (C as any).meta = { roof: { secs: [{ ...m, dir: 'x', pente: 35, deb: .4, suit: '1', rid: (3 - m.y0) / (m.y1 - m.y0), ...more }] } }; return roofGeom() as any; };
const aire = (G: any) => G.pans.reduce((s: number, p: any) => s + polyArea(p.P), 0);

describe('toit qui suit la maison', () => {
  it('un toit déjà posé ou déduit de la maison garde son rectangle', () => {
    const G = roofGeom() as any; expect(G.suit).toBe(false); expect(G.pans.map((p: any) => p.P.length)).toEqual([4, 4]);
    expect(G.box.x1 - G.box.x0).toBeCloseTo(12.6 + .9); expect(aire(G)).toBeCloseTo(13.5 * 9.5);
  });
  it('couvre la maison et son débord, jamais le vide', () => {
    const G = pose(); expect(G.suit).toBe(true); expect(G.pans.length).toBe(2);
    expect(roofZ(G, 3, 7.5)).toBeNull(); expect(roofZ(G, 9, 7.5)).not.toBeNull(); expect(roofZ(G, 3, 6.6)).not.toBeNull();
    // 13,4 × 9,4 m débords compris, moins le vide de 7 × 2 m
    expect(aire(G)).toBeCloseTo(13.4 * 9.4 - 7 * 2, 2);
    expect(roofArea(G)).toBeCloseTo((13.4 * 9.4 - 14) * Math.sqrt(1 + t * t), 2);
  });
  it('une pente et un faîtage pour les deux pans, chaque bas de toit à sa hauteur', () => {
    const G = pose(); expect(G.pans.map((p: any) => p.t.toFixed(6))).toEqual([t, t].map((x) => x.toFixed(6)));
    // murs de 2,50 m au plus loin du faîtage (8,30 m), le reste monte avec la pente
    expect(G.ridge).toBeCloseTo(2.5 + .22 + 5.3 * t);
    expect(roofZ(G, 9, 8.3)).toBeCloseTo(2.72); expect(roofZ(G, 3, 6.3)).toBeCloseTo(2.72 + 2 * t); expect(roofZ(G, 3, -.3)).toBeCloseTo(2.72 + 2 * t);
    const bas = basPan(G.pans.find((p: any) => p.li === 1)).map(([p]: any) => p[2]).sort();
    expect(bas.length).toBe(2); expect(bas[1] - bas[0]).toBeCloseTo(2 * t);
    // les murs montent jusqu'au toit, sans le dépasser
    for (const f of G.faces.filter((f: any) => f.k === 'wall')) for (const p of f.P) expect(p[2]).toBeLessThanOrEqual(G.ridge - .22 - Math.abs(p[1] - 3) * t + 1e-6);
  });
  it('dans l\'autre sens aussi, et avec une forme en U dont le vide coupe un pan en deux', () => {
    room('c', -5, 0, 5, 8); const G = pose({}); const n = G.pans.length; expect(n).toBe(2);
    for (const k of ['a', 'b', 'c']) delete (C.rooms as any)[k];
    room('a', 0, 0, 4, 9); room('b', 4, 0, 3, 3); room('c', 7, 0, 4, 9);
    const [m] = autoSecs() as any[]; (C as any).meta = { roof: { secs: [{ ...m, dir: 'x', pente: 30, deb: .4, suit: '1', rid: .5 }] } };
    const U = roofGeom() as any; expect(U.pans.map((p: any) => p.li).sort()).toEqual([0, 1, 3]);
    expect(roofZ(U, 5.5, 6)).toBeNull(); expect(roofZ(U, 2, 6)).toBeCloseTo(roofZ(U, 9, 6)!);
    (C as any).meta.roof.secs[0].dir = 'y'; const V = roofGeom() as any; expect(V.along).toBe(false); expect(roofZ(V, 5.5, 6)).toBeNull(); expect(roofZ(V, 5.5, 1)).not.toBeNull();
  });
  it('une fenêtre de toit se cote depuis le bas de toit juste au-dessous d\'elle', () => {
    const G = pose(), pn = panAt(G, 3, 5)! as any, c = Math.cos(Math.atan(t)); expect(pn.li).toBe(1);
    const w: any = { r: 'main', pan: 1, u: pn.e0[0] - 3, v: (pn.e0[1] - 5) / c, sz: '78x98' }, P = winPos(G, w)! as any;
    expect(P.eave).toBeCloseTo((6.7 - 5) / c - .49); expect(P.ridge).toBeCloseTo(2 / c - .49);
    const m = winMove(G, w, 'eave', .3)!; expect(winPos(G, { ...w, ...m })!.eave).toBeCloseTo(.3, 2);
  });
  it('la limite des 1,80 m sous le toit ne sort pas de la maison', () => {
    (C.levels as any).l1 = { id: 'l1', n: 'Combles', o: 1, h: 2.5, ext: .3, int: .1 };
    (C.rooms as any).k = { id: 'k', lvl: 'l1', n: 'k', type: 'combles', x: 0, y: 0, w: 12, d: 8, lo: 0 };
    const G = pose(), L = roofIso((C.rooms as any).k, [[0, 0], [12, 0], [12, 8], [0, 8]], 1.8) as any; expect(L.length).toBeGreaterThan(1);
    for (const [a, b] of L) expect(G.pans.some((p: any) => inPoly2([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], p.P))).toBe(true);
  });
  it('un toit posé plus bas que le haut des murs les arrête, en façade comme sous le toit', () => {
    const G = pose({ zb: 1.5 }), dessous = (y: number) => G.ridge - .22 - Math.abs(y - 3) * t;
    expect(G.eave).toBeLessThan(1.5); for (const f of G.faces.filter((f: any) => f.k === 'wall')) for (const p of f.P) expect(p[2]).toBeLessThanOrEqual(Math.max(2.5, dessous(p[1])) + 1e-6);
    // façade de droite : aucun point du dessin au-dessus du toit (abscisse = -y du plan, ordonnée = -hauteur)
    const pts = [...(elevation('e', .06) as any).svg.matchAll(/d="M([^"]+)Z"/g)].flatMap((m: any) => m[1].split('L').map((p: string) => p.split(' ').map(Number)));
    expect(pts.length).toBeGreaterThan(20); for (const [h, y] of pts) expect(-y).toBeLessThanOrEqual(dessous(-h) + .22 + 1e-6);
  });
  it('coupe un contour en plusieurs morceaux', () => {
    const U = [[0, 0], [10, 0], [10, 6], [7, 6], [7, 2], [3, 2], [3, 6], [0, 6]];
    expect(coupe(U, 1, 4, 1).map(polyArea)).toEqual([6, 6]); expect(coupe(U, 1, 4, -1).map(polyArea)).toEqual([32]);
    expect(coupe(U, 1, 2, 1).map(polyArea)).toEqual([12, 12]); expect(coupe(U, 1, 2, -1).map(polyArea)).toEqual([20]);
  });
  it('maisons au hasard : aire du toit = contour de la maison, faces fermées', () => {
    let g = 7; const al = () => (g = (g * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < 80; n++) {
      (C as any).rooms = {}; let x = 0; const N = 2 + Math.floor(al() * 4);
      for (let i = 0; i < N; i++) { const w = 2 + Math.round(al() * 300) / 100, y = -Math.round(al() * 150) / 100, d = 5 + Math.round(al() * 400) / 100; room('r' + i, x, y, w, d); x += w; }
      const G = pose({ deb: 0, rid: .5 }), R = Object.values(C.rooms) as any[]; expect(G.suit, 'n' + n).toBe(true);
      for (const r of R) for (const [fx, fy] of [[.1, .1], [.5, .5], [.9, .9], [.1, .9], [.9, .1]]) expect(roofZ(G, r.x + r.w * fx, r.y + r.d * fy), `n${n} ${r.id}`).not.toBeNull();
      const sol = R.reduce((s, r) => s + r.w * r.d, 0); expect(aire(G)).toBeGreaterThan(sol); expect(aire(G)).toBeLessThan(sol + .75 * R.reduce((s, r) => s + r.w + r.d, 0));
      const H = pose({ deb: .5, rid: .5 }); expect(aire(H)).toBeGreaterThan(aire(G) + 5);
      expect(Math.max(...H.pans.flatMap((p: any) => p.P.map((q: any) => q[2])))).toBeCloseTo(H.ridge, 6);
    }
  });
});
