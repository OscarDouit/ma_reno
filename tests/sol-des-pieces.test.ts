// @ts-nocheck
/* Le sol d'une pièce s'arrête aux murs dessinés, même quand ses murs sont tracés sur des lignes différentes : ni bout pris dans un mur, ni mur ajouté derrière un autre.
   Sa largeur, sa profondeur, ses coins et « Agrandir en rectangle » partent de ce sol. */
import { beforeEach, describe, expect, it } from 'vitest';
import { C, S, isPoly, roomsOf } from '../src/app/state';
import { V } from '../src/app/vars';
import { netArea, netDims, netPts, solDroit } from '../src/app/thick';
import { autoRooms } from '../src/app/rooms';
import { inPoly } from '../src/app/geom';
import { base } from '../src/app/forme';
import { coinsLibres, couperCoin, couperLibre, enRectangle } from '../src/app/coins';
import { etirer } from '../src/app/etirer';
import { avec } from '../src/app/releve-placer';
import { dans, dessin } from './dessin-des-murs';

const L3 = v => Math.round(v * 1000) / 1000;
const mur = (id, a, b, t, cal) => { C.walls[id] = { id, lvl: 'l', a: a.map(L3), b: b.map(L3), k: 'porteur', t, cal, ph: 'garde' } };
beforeEach(() => { for (const k of ['rooms', 'walls', 'openings', 'items', 'elec', 'plomb', 'levels', 'tasks', 'guides']) C[k] = {}; C.levels.l = { id: 'l', n: 'RDC', o: 0, h: 2.5, ext: .6, int: .1 }; S.lvl = 'l'; S.tool = 'wall'; S.phase = 'existant'; V.wc = V.drag = null });
/** Points du sol qui se trouvent dans un mur dessiné. */
const dansMur = r => { const N = netPts(r), Q = dessin(), X = N.map(p => p[0]), Y = N.map(p => p[1]); let n = 0; for (let x = Math.min(...X) + .013; x < Math.max(...X); x += .04) for (let y = Math.min(...Y) + .013; y < Math.max(...Y); y += .04) if (inPoly(N, x, y) && dans(Q, [x, y], .006)) n++; return n };
const noir = () => dessin().map(q => q.map(p => p.map(v => v.toFixed(2)).join()).sort().join(' ')).sort();
const boite = P => [Math.min(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[0])), Math.max(...P.map(p => p[1]))].map(L3);

const alea = g => () => { g = (g * 1103515245 + 12345) % 2147483648; return g / 2147483648 };
/** Murs autour d'un vide de 3 × 5,8 m : chaque côté en un ou deux murs, chacun avec son épaisseur et sa ligne n'importe où dedans. */
function murs(g) {
  const R = alea(g * 7919 + 17), de = L => L[Math.floor(R() * L.length)], P = [[0, 0], [3, 0], [3, 5.8], [0, 5.8]], no = [[0, -1], [1, 0], [0, 1], [-1, 0]]; let k = 0;
  P.forEach((p, i) => { const q = P[(i + 1) % 4], m = no[i], f = R() < .5 ? de([.25, .4, .6]) : 0, T = f ? [p, [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f], q] : [p, q];
    for (let j = 0; j + 1 < T.length; j++) { const t = de([.1, .3, .6]), o = de([0, t / 2, t, 0]), a = T[j], b = T[j + 1], u = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])], ea = j ? 0 : de([0, .3]), eb = j + 2 < T.length ? 0 : de([0, .3]), s = -u[1] * m[0] + u[0] * m[1];
      mur('m' + k++, [a[0] + m[0] * o - u[0] * ea, a[1] + m[1] * o - u[1] * ea], [b[0] + m[0] * o + u[0] * eb, b[1] + m[1] * o + u[1] * eb], t, (t / 2 - o) * s / (t / 2)) } });
}
it('300 plans au hasard : le sol est le vide entre les murs, et créer la pièce n\'ajoute aucun mur', () => {
  const F = [];
  for (let g = 0; g < 300; g++) {
    C.rooms = {}; C.walls = {}; murs(g); const avant = dessin(), n = autoRooms('l'), r = roomsOf('l')[0], N = r && netPts(r); if (n !== 1) { F.push(`${g} : ${n} pièces`); continue }
    if (N.length !== 4 || boite(N) + '' !== '0,0,3,5.8' || dansMur(r)) F.push(`${g} : ${JSON.stringify(N)}`);
    const plus = dessin().filter(q => { const c = [0, 1].map(i => q.reduce((a, p) => a + p[i], 0) / 4), k = [c, ...q.map(p => [(p[0] + c[0]) / 2, (p[1] + c[1]) / 2])]; return k.some(p => !avant.some(z => inPoly(z, p[0], p[1])) && !(p[0] < .01 || p[0] > 2.99) !== !(p[1] < .01 || p[1] > 5.79)) }); if (plus.length) F.push(`${g} : mur ajouté ${JSON.stringify(plus[0])}`);
  }
  expect(F.slice(0, 6)).toEqual([]);
}, 60000);

/** Le cas d'Oscar : pièce de 3 × 5,8 m déjà enregistrée, mur de gauche tracé par sa face extérieure ; à droite, deux murs dont les lignes sont à 50 cm l'une de l'autre, et le contour qui saute de l'une à l'autre. */
const piece9 = (saut = 1.25) => {
  mur('g', [-.6, 5.8], [-.6, 0], .6, 1); mur('h', [-.6, 0], [3.6, 0], .6, -1); mur('b', [3.6, 5.8], [-.6, 5.8], .6, -1); mur('d1', [3.5, 0], [3.5, saut], .6, (.1 - .3) / -.3 * 1); mur('d2', [3, saut], [3, 7], .6, -1);
  C.rooms.p = { id: 'p', lvl: 'l', n: 'Pièce 9', type: 'autre', rk: 1, dr: 1, col: 1, x: -.6, y: 0, w: 4.1, d: 5.8, poly: [[0, 0], [4.1, 0], [4.1, saut], [3.6, saut], [3.6, 5.8], [0, 5.8]] }; return C.rooms.p;
};
describe('la pièce déjà enregistrée avec un bout dans le mur', () => {
  it('son sol est un rectangle de 300 × 580, son menu a une largeur et une profondeur', () => {
    const r = piece9(); expect(boite(netPts(r))).toEqual([0, 0, 3, 5.8]); expect(netPts(r)).toHaveLength(4); expect(netArea(r)).toBeCloseTo(17.4, 2); expect(solDroit(r)).toBe(true); expect(base(r)).toBeNull(); expect(dansMur(r)).toBe(0);
  });
  it('un mur en travers, sous la porte : même sol', () => { const r = piece9(); mur('t', [3, 1.1], [6, 1.1], .6, 0); expect(boite(netPts(r))).toEqual([0, 0, 3, 5.8]); expect(netArea(r)).toBeCloseTo(17.4, 2) });
  it('chaque coin se coupe, se change et se remet droit, sans toucher aux murs', () => {
    const r = piece9(), W = JSON.stringify(C.walls), L = coinsLibres(r); expect(L.map(o => o.k)).toEqual(['nw', 'ne', 'se', 'sw']);
    for (const o of L) {
      const q = couperLibre(r, o, 1, .5); expect(q, o.k).toBeTruthy(); C.rooms.p = q; expect(netArea(q)).toBeCloseTo(17.4 - .25, 2); expect(solDroit(q)).toBe(true); expect(netDims(q)).toEqual({ w: 3, d: 5.8 });
      const c = coinsLibres(q).find(x => x.P); expect(c).toMatchObject({ k: o.k, c: [1, .5] });
      const z = couperLibre(q, c, .8, .6); C.rooms.p = z; expect(netArea(z)).toBeCloseTo(17.4 - .24, 2);
      C.rooms.p = q; const d = couperLibre(q, c, 0, 0); C.rooms.p = d; expect(boite(netPts(d))).toEqual([0, 0, 3, 5.8]); expect(netArea(d)).toBeCloseTo(17.4, 2); C.rooms.p = r;
    }
    expect(JSON.stringify(C.walls)).toBe(W); expect(couperCoin(r, L[0].id, 4, 1)).toBeNull();
  });
  it('sa largeur et sa profondeur se changent, les autres cotes restent', () => {
    const r = piece9(); for (const [a, b, k, v] of [[[0, 2.9], [3, 2.9], 'w', 3.2], [[1.5, 0], [1.5, 5.8], 'd', 6], [[0, 2.9], [3, 2.9], 'w', 2.8]]) {
      const E = etirer({ id: '_', a, b, o: 0 }, v, 'l'), x = E.choix?.find(x => !x.autres.length); expect(x, k + v + (E.err || '')).toBeTruthy();
      avec(x.P, () => { expect(netDims(C.rooms.p)).toEqual({ w: 3, d: 5.8, [k]: v }); expect(solDroit(C.rooms.p)).toBe(true); expect(dansMur(C.rooms.p)).toBe(0) });
    }
  });
});

describe('forme libre', () => {
  const enL = () => { C.rooms.l = { id: 'l', lvl: 'l', n: 'Salon', type: 'sejour', rk: 1, dr: 1, x: 0, y: 0, w: 5, d: 4, poly: [[0, 0], [3, 0], [3, 2], [5, 2], [5, 4], [0, 4]] }; return C.rooms.l };
  it('tous les coins saillants d\'un L se coupent, jamais son creux', () => {
    const r = enL(), L = coinsLibres(r); expect(solDroit(r)).toBe(false); expect(L).toHaveLength(5); expect(new Set(L.map(o => o.id)).size).toBe(5);
    for (const o of L) { const q = couperLibre(r, o, .5, .5); expect(q, o.id).toBeTruthy(); C.rooms.l = q; expect(netArea(q)).toBeCloseTo(16 - .125, 2); const c = coinsLibres(q).find(x => x.P); C.rooms.l = couperLibre(q, c, 0, 0); expect(netArea(C.rooms.l)).toBeCloseTo(16, 2); C.rooms.l = r }
  });
  it('« Agrandir en rectangle » : possible dans un creux vide, refusé si un mur ou une pièce l\'occupe', () => {
    const r = enL(), x = enRectangle(r); expect(x).toMatchObject({ w: 5, d: 4 }); expect(x.a).toBeCloseTo(20, 2); expect(isPoly(x.q)).toBe(false);
    C.rooms.v = { id: 'v', lvl: 'l', n: 'WC', type: 'wc', rk: 2, dr: 1, x: 3, y: 0, w: 2, d: 2 }; expect(enRectangle(r).err).toBeTruthy(); delete C.rooms.v;
    mur('m', [3, 1], [5, 1], .2, 0); expect(enRectangle(r).err).toBeTruthy(); delete C.walls.m;
    mur('m', [3, 2], [5, 2], .6, 1); expect(enRectangle(r).err).toBeTruthy();
  });
});
it('une cloison qui avance dans la pièce ne change pas son sol', () => { C.rooms.a = { id: 'a', lvl: 'l', n: 'a', type: 'autre', rk: 1, dr: 1, x: 0, y: 0, w: 5, d: 4 }; mur('c', [2, 0], [2, 1.5], .1, 0); expect(netPts(C.rooms.a)).toHaveLength(4); expect(netArea(C.rooms.a)).toBeCloseTo(20, 3) });
