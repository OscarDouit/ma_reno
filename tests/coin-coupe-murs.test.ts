// @ts-nocheck
/* Couper un coin entre des murs tracés : les deux murs s'arrêtent sur le biais, dedans comme dehors ; l'ancien angle disparaît et les cotes ne changent pas. */
import { beforeEach, describe, expect, it } from 'vitest';
import { C, S, roomsOf } from '../src/app/state';
import { V } from '../src/app/vars';
import { netArea, netDims, netPts } from '../src/app/thick';
import { autoRooms } from '../src/app/rooms';
import { inPoly } from '../src/app/geom';
import { coinsLibres, couperCoin } from '../src/app/coins';
import { dessin } from './dessin-des-murs';

const L3 = v => Math.round(v * 1000) / 1000;
const mur = (id, a, b, t, cal, ph = 'garde') => { C.walls[id] = { id, lvl: 'l', a: a.map(L3), b: b.map(L3), k: 'porteur', t, cal, ph } };
beforeEach(() => { for (const k of ['rooms', 'walls', 'openings', 'items', 'elec', 'plomb', 'levels', 'tasks', 'guides']) C[k] = {}; C.levels.l = { id: 'l', n: 'RDC', o: 0, h: 2.5, ext: .6, int: .1 }; S.lvl = 'l'; S.tool = 'wall'; S.phase = 'existant'; V.wc = V.drag = null });
const poser = P => { for (const id of P.del) delete C.walls[id]; for (const w of P.walls) C.walls[w.id] = w; for (const r of P.rooms) C.rooms[r.id] = r };
const boite = P => [Math.min(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[0])), Math.max(...P.map(p => p[1]))].map(L3);
const noirs = (F, m) => { const Q = dessin().map(q => ({ q, b: boite(q) })); return F.map(p => Q.some(({ q, b }) => p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3] && inPoly(q, p[0], p[1]))) };
const G = []; for (let x = -1.013; x < 4.1; x += .05) for (let y = -1.013; y < 6.9; y += .05) G.push([x, y]);

const alea = g => () => { g = (g * 1103515245 + 12345) % 2147483648; return g / 2147483648 };
/** Murs autour d'un vide de 3 × 5,8 m : chaque côté en un ou deux murs, chacun avec son épaisseur et sa ligne n'importe où dedans. */
function murs(R, T0) {
  const de = L => L[Math.floor(R() * L.length)], P = [[0, 0], [3, 0], [3, 5.8], [0, 5.8]], no = [[0, -1], [1, 0], [0, 1], [-1, 0]]; let k = 0;
  P.forEach((p, i) => { const q = P[(i + 1) % 4], m = no[i], f = R() < .4 ? de([.25, .4, .6]) : 0, T = f ? [p, [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f], q] : [p, q];
    for (let j = 0; j + 1 < T.length; j++) { const t = T0 || de([.1, .3, .6]), o = de([0, t / 2, t, 0]), a = T[j], b = T[j + 1], u = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])], ea = j ? 0 : de([0, .3]), eb = j + 2 < T.length ? 0 : de([0, .3]), s = -u[1] * m[0] + u[0] * m[1];
      mur('m' + k++, [a[0] + m[0] * o - u[0] * ea, a[1] + m[1] * o - u[1] * ea], [b[0] + m[0] * o + u[0] * eb, b[1] + m[1] * o + u[1] * eb], t, (t / 2 - o) * s / (t / 2)) } });
}
/** Défauts du dessin autour du coin o coupé de a et b : mur au-delà du biais, trou dans le biais, autre changement. */
function defauts(o, a, b, avant, T) {
  const s = [o.k[1] === 'w' ? 1 : -1, o.k[0] === 'n' ? 1 : -1], l = Math.hypot(a, b), n = noirs(G), D = { reste: [], trou: [], ailleurs: [] };
  G.forEach((p, i) => { const x = (p[0] - o.X[0]) * s[0], y = (p[1] - o.X[1]) * s[1], e = (a * b - b * x - a * y) / l; // e : distance derrière la face intérieure du biais
    if ((x > 2.95 || y > 5.75)) return;
    if (x > a + 1.4 || y > b + 1.4 || x < -.6 || y < -.6) { if (x < -.6 || y < -.6 ? n[i] && !avant[i] : n[i] !== avant[i]) D.ailleurs.push(p); return }
    if (e > T + .03 && n[i] && x < a && y < b) D.reste.push(p);
    if (e > .02 && e < T - .02 && x > .01 && y > .01 && !n[i]) D.trou.push(p);
    if (e < -.02 && x > .01 && y > .01 && n[i]) D.trou.push(p);
    if (e < -.02 && (x < 0 || y < 0) && n[i] !== avant[i] && x > -.6 && y > -.6) D.ailleurs.push(p) });
  return Object.entries(D).filter(([k, L]) => L.length > (k === 'ailleurs' ? 60 : k === 'reste' ? 3 : 1)) // ailleurs : au plus 15 dm², un bout de façade derrière un biais bien plus épais que son voisin
    .map(([k, L]) => `${k} ${L.length} : ${L[0].map(L3)}`);
}
for (const T of [.6, 0]) it(`200 plans au hasard, ${T ? 'murs de 60' : 'épaisseurs mélangées'} : le biais remplace l'angle, puis le coin remis droit retrouve ses murs`, () => {
  const F = [];
  for (let g = 0; g < 200; g++) {
    C.rooms = {}; C.walls = {}; const R = alea(g * 7919 + 17); murs(R, T); if (autoRooms('l') !== 1) { F.push(g + ' : pas de pièce'); continue }
    const r = roomsOf('l')[0], avant = noirs(G), L = coinsLibres(r), o = L[g % 4], a = [.5, 1, 1.2, 2][Math.floor(R() * 4)], b = [.5, 1, 2.5, 1.7][Math.floor(R() * 4)], P = couperCoin(r, o.k, a, b) || couperCoin(r, o.id, a, b);
    if (!P) { F.push(`${g} : refusé`); continue } if (P.garde.length) F.push(`${g} : ${P.garde}`); poser(P);
    const q = roomsOf('l')[0], N = netPts(q); if (Math.abs(netArea(q) - 17.4 + a * b / 2) > .02 || JSON.stringify(netDims(q)) !== '{"w":3,"d":5.8}' || N.length !== 5) F.push(`${g} : sol ${JSON.stringify(N)}`);
    const d = defauts(o, a, b, avant, .6); if (d.length) F.push(`${g} ${o.k} ${a}x${b} : ${d}`);
    // autres mesures, puis coin droit
    const c = coinsLibres(q).find(x => x.P), P2 = c && couperCoin(q, c.id, .7, .8) || c && couperCoin(q, c.k, .7, .8); if (!P2) { F.push(`${g} : non modifiable`); continue } poser(P2); const d2 = defauts(o, .7, .8, avant, .6); if (d2.length) F.push(`${g} ${o.k} modifié : ${d2}`);
    const q2 = roomsOf('l')[0], c2 = coinsLibres(q2).find(x => x.P), P3 = c2 && (couperCoin(q2, c2.id, 0, 0) || couperCoin(q2, c2.k, 0, 0)); if (!P3) { F.push(`${g} : non redressable`); continue } poser(P3);
    const n = noirs(G), z = G.filter((p, i) => n[i] !== avant[i]), // un bout de mur d'une autre épaisseur, entièrement enlevé, revient à celle de son voisin ; un bout qui dépassait de l'angle ne revient pas
      z0 = z.filter(p => { const x = Math.max(-p[0], p[0] - 3), y = Math.max(-p[1], p[1] - 5.8), h = T ? .6 : .1; return x < h && y < h && (!n[G.indexOf(p)] || x < 0 && y < 0) }); if (Math.abs(netArea(roomsOf('l')[0]) - 17.4) > .02 || z0.length > 3) F.push(`${g} ${o.k} redressé : ${netArea(roomsOf('l')[0])} ${z0.length} ${z0[0]}`);
  }
  expect(F.slice(0, 6)).toEqual([]);
}, 120000);

/** Le cas d'Oscar : 3 × 5,8 m entre des murs de 60 tracés par leur face extérieure ou intérieure. */
const piece = () => { mur('g', [-.6, 5.8], [-.6, 0], .6, 1); mur('h', [-.6, 0], [3.6, 0], .6, -1); mur('b', [3.6, 5.8], [-.6, 5.8], .6, -1); mur('d', [3, 0], [3, 7], .6, -1); expect(autoRooms('l')).toBe(1); return roomsOf('l')[0] };
const nw = r => coinsLibres(r).find(o => o.k === 'nw').id, noir = (x, y) => noirs([[x, y]])[0];
describe('la pièce de 300 × 580, coin de 120 × 250', () => {
  it('l\'angle disparaît, les cotes restent, le coin droit retrouve exactement ses murs', () => {
    const r = piece(), W = JSON.stringify(C.walls), avant = noirs(G); expect(noir(-.3, -.3)).toBe(true);
    const P = couperCoin(r, nw(r), 1.2, 2.5); poser(P); const q = roomsOf('l')[0];
    expect([noir(-.3, -.3), noir(-.3, .5), noir(.2, -.3), noir(-.3, 3), noir(2, -.3), noir(.3, 1.4)]).toEqual([false, false, false, true, true, true]);
    expect(defauts({ k: 'nw', X: [0, 0] }, 1.2, 2.5, avant, .6)).toEqual([]); expect(netDims(q)).toEqual({ w: 3, d: 5.8 }); expect(netArea(q)).toBeCloseTo(15.9, 2);
    poser(couperCoin(q, nw(q), 0, 0)); expect(JSON.stringify(C.walls)).toBe(W); expect(noirs(G)).toEqual(avant); expect(roomsOf('l')[0].angles).toBeUndefined();
  });
  it('un coin déjà coupé, avec son ancien angle : le même geste l\'enlève', () => {
    const r = piece(), P = couperCoin(r, nw(r), 1.2, 2.5); C.rooms[r.id] = { ...P.rooms[0], angles: undefined }; expect(noir(-.3, .5)).toBe(true);
    const q = roomsOf('l')[0], Z = couperCoin(q, nw(q), 1.2, 2.5); expect(Z.walls.map(w => w.id).sort()).toEqual(['g', 'h']); poser(Z); expect([noir(-.3, -.3), noir(-.3, .5)]).toEqual([false, false]);
    const z = roomsOf('l')[0], N = couperCoin(z, nw(z), 1.2, 2.5); expect(N.walls.length + N.del.length).toBe(0);
  });
  it('un mur qui sert à une autre pièce, ou qui porte une fenêtre, reste en place', () => {
    const r = piece(); C.rooms.v = { id: 'v', lvl: 'l', n: 'Cellier', type: 'autre', rk: 9, dr: 1, x: -2.6, y: 0, w: 2, d: 3 };
    const P = couperCoin(r, nw(r), 1.2, 2.5); expect(P.walls.map(w => w.id)).toEqual(['h']); expect(P.garde[0]).toContain('Cellier'); delete C.rooms.v;
    C.openings.f = { id: 'f', lvl: 'l', kind: 'fenetre', dir: 'v', x: -.3, y: 1.2, w: .8, h: 1, sill: 1 }; const Q = couperCoin(r, nw(r), 1.2, 2.5); expect(Q.walls.map(w => w.id)).toEqual(['h']); expect(Q.garde[0]).toContain('fenêtre');
  });
  it('un mur qui continue plus loin reste en place', () => { const r = piece(); C.walls.h = { ...C.walls.h, a: [-4, 0] }; const P = couperCoin(r, nw(r), 1.2, 2.5); expect(P.walls.map(w => w.id)).toEqual(['g']); expect(P.garde).toHaveLength(1) });
  it('après travaux : le bout existant passe à démolir, et revient si le coin est remis droit', () => {
    const r = piece(), W = JSON.stringify(C.walls); S.phase = 'projet'; poser(couperCoin(r, nw(r), 1.2, 2.5)); expect(Object.values(C.walls).filter(w => w.ph === 'demol')).toHaveLength(2); expect(noir(-.3, .5)).toBe(false);
    const q = roomsOf('l')[0]; poser(couperCoin(q, nw(q), 0, 0)); expect(JSON.stringify(C.walls)).toBe(W);
  });
});
