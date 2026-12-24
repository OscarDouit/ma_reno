// @ts-nocheck
/* Accroches du tracé des murs, vérifiées contre le dessin lui-même : chaque face, chaque centre et chaque angle qu'on voit se prend au départ comme à l'arrivée,
   quelle que soit la façon dont l'épaisseur du mur a changé. La référence est lue dans le SVG du plan, pas dans le code des accroches. */
import { beforeEach, describe, expect, it } from 'vitest';
import { C, S } from '../src/app/state';
import { V } from '../src/app/vars';
import { bodySvg, fitNet, netArea, netDims, netPts, rang, solSvg } from '../src/app/thick';
import { ecartsDe } from '../src/app/releve';
import { epaissir, reponses } from '../src/app/releve-placer';
import { measure } from '../src/app/qty';
import { autoRooms } from '../src/app/rooms';
import { sideWall, wallsSvg, wSnap } from '../src/app/walls';
import { inPoly, segDist } from '../src/app/geom';

const COLS = ['rooms', 'walls', 'openings', 'items', 'elec', 'plomb'];
const ecrire = P => { for (const k of COLS) for (const o of P[k] || []) C[k][o.id] = o };
const piece = (id, x, y, w, d) => { const rk = rang('l'); C.rooms[id] = fitNet(w, d, (a, b) => ({ id, lvl: 'l', n: id, type: 'autre', rk, dr: 1, x, y, w: a, d: b })); return C.rooms[id] };
const mur = (id, a, b, cal, t, k = 'porteur') => { C.walls[id] = { id, lvl: 'l', a, b, k, t, ...(cal == null ? {} : { cal }), ph: 'garde' } };
const cote = (a, b, t, k = 'porteur') => { const w = sideWall({ lvl: 'l', a, b }, k, t); C.walls[w.id] = w; return w };
beforeEach(() => { for (const k of [...COLS, 'levels', 'tasks', 'guides']) C[k] = {}; C.levels.l = { id: 'l', n: 'RDC', o: 0, h: 2.5, ext: .3, int: .1 }; S.lvl = 'l'; S.tool = 'wall'; S.wallKind = 'porteur'; S.phase = 'projet'; V.wc = null });

/** Rectangles noirs du plan, tels que dessinés : [coins]. */
function dessin() {
  const u = 1e-7, out = [], N = s => s.split(/[ ,L]+/).map(Number);
  const bandes = [...bodySvg('l', u).matchAll(/<path d="(M[^"]+Z)"/g)].flatMap(m => m[1].split('Z').filter(Boolean).map(p => N(p.slice(1))));
  for (const n of bandes) out.push([0, 2, 4, 6].map(i => [n[i], n[i + 1]]));
  const traits = s => { for (const m of s.matchAll(/<line x1="([^"]+)" y1="([^"]+)" x2="([^"]+)" y2="([^"]+)" stroke="#16171b" stroke-width="([^"]+)"( stroke-linecap="square")?/g)) {
    const [x1, y1, x2, y2, t] = m.slice(1, 6).map(Number), l = Math.hypot(x2 - x1, y2 - y1), v = [(x2 - x1) / l, (y2 - y1) / l], e = m[6] ? t / 2 : 0, h = t / 2;
    out.push([[x1, y1, -1, 1], [x2, y2, 1, 1], [x2, y2, 1, -1], [x1, y1, -1, -1]].map(([x, y, s, c]) => [x + v[0] * e * s - v[1] * h * c, y + v[1] * e * s + v[0] * h * c])) } };
  traits(bodySvg('l', u)); traits(wallsSvg('l', u, true).split('</g>')[0]);
  return out.filter(q => Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) > .02 && Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1]) > .02);
}
const dans = (Q, p, m = .002) => Q.some(q => inPoly(q, p[0], p[1]) && q.every((a, i) => segDist(p, a, q[(i + 1) % 4]) > m));
/** Essaie toutes les faces, tous les centres et tous les angles du dessin ; renvoie ce qui rate. */
function rates(u) {
  const Q = dessin(), F = [], P = 4 * u, pris = (p, from = null) => { V.wc = from && { a: from, s: from, cote: 0 }; V.whov = null; const h = wSnap({ x: p[0], y: p[1] }, u, from, false); V.wc = null; return h };
  const dire = (quoi, p, h) => F.push(`${quoi} ${p.map(v => v.toFixed(3))} → ${h.x},${h.y} ${h.n || h.k}`);
  const sommets = Q.flat().filter((p, i, T) => T.findIndex(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < .003) === i && !dans(Q, p));
  // un angle du dessin : la frontière y tourne (parmi quatre quarts autour, un ou trois sont pleins)
  const plein = p => Q.some(q => inPoly(q, p[0], p[1])), angles = sommets.filter(([x, y]) => { const n = [[1, 1], [1, -1], [-1, 1], [-1, -1]].filter(([a, b]) => plein([x + a * .004, y + b * .004])).length; return n === 1 || n === 3 });
  for (const [x, y] of angles) for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const h = pris([x + a * P * .7, y + b * P * .7]); if (Math.hypot(h.x - x, h.y - y) > .0025 && !angles.some(q => Math.hypot(h.x - q[0], h.y - q[1]) < .0025 && Math.hypot(x - q[0], y - q[1]) < 2 * P)) dire('angle', [x, y], h);
  }
  // arrivée en biais sur un angle, depuis un côté dégagé
  for (const [x, y] of angles) for (const [a, b] of [[1.3, .9], [1.3, -.9], [-1.3, .9], [-1.3, -.9]]) {
    if ([.02, .1, .2, .4, .6, .8, 1].some(k => plein([x + a * k, y + b * k]))) continue; const l = Math.hypot(a, b), from = [x + a, y + b].map(v => Math.round(v * 1000) / 1000);
    const h = pris([x + a / l * P, y + b / l * P], from); if (Math.hypot(h.x - x, h.y - y) > .0025 && !angles.some(q => Math.hypot(h.x - q[0], h.y - q[1]) < .0025 && Math.hypot(x - q[0], y - q[1]) < 2 * P)) dire('arrivée angle', [x, y], h);
  }
  for (const q of Q) for (const [a, b, c, d] of [[q[0], q[1], q[2], q[3]], [q[3], q[2], q[1], q[0]]]) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), v = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], o = (a[0] - d[0]) * -v[1] + (a[1] - d[1]) * v[0], T = Math.abs(o), n = [-v[1] * Math.sign(o), v[0] * Math.sign(o)]; if (T > l) continue;
    for (const k of [.3, .55, .8]) {
      const m = [a[0] + v[0] * l * k, a[1] + v[1] * l * k], at = o => [m[0] + n[0] * o, m[1] + n[1] * o], loin = p => [...angles, ...sommets].every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 40 * u) && Q.every(z => z === q || !z.some((p1, i) => segDist(p, p1, z[(i + 1) % 4]) < 20 * u && Math.abs((z[(i + 1) % 4][0] - p1[0]) * v[1] - (z[(i + 1) % 4][1] - p1[1]) * v[0]) > .01));
      if (!loin(m) || plein(at(.004)) || T < 15 * u) continue;
      const sur = (h, o) => Math.abs((h.x - m[0]) * n[0] + (h.y - m[1]) * n[1] - o) < .0025;
      for (const [o, but, quoi] of [[P, 0, 'face'], [-Math.min(P, T / 5), 0, 'face'], [-T / 2, -T / 2, 'centre']]) { const h = pris(at(o)); if (!sur(h, but) && !(h.k === 'pt' && Math.hypot(h.x - at(o)[0], h.y - at(o)[1]) < 12 * u)) dire(quoi, at(but), h) }
      // arrivée, tout droit, depuis dehors
      const from = at(Math.max(1, 60 * u)); if (!loin(at(-T)) || plein(from) || plein(at(-T - .01)) || Q.some(z => z !== q && [.2, .4, .6, .8].some(k => inPoly(z, ...at(Math.max(1, 60 * u) * k))))) continue;
      for (const [o, but, quoi] of [[P, 0, 'arrivée face'], [-T / 2, -T / 2, 'arrivée centre'], [-T + P / 2, -T, 'arrivée autre face']]) { const h = pris(at(o), from.map(v => Math.round(v * 1000) / 1000)); if (!sur(h, but)) dire(quoi, at(but), h) }
    }
  }
  return { F, n: angles.length };
}
const maison = () => { piece('sejour', 0, 0, 5, 7); piece('chambre', 5, 0, 3, 3); piece('cuisine', 5, C.rooms.chambre.d, 3, 3.61) };
const cotes = (id) => { const r = C.rooms[id]; return [[[r.x, r.y], [r.x + r.w, r.y]], [[r.x + r.w, r.y], [r.x + r.w, r.y + r.d]], [[r.x + r.w, r.y + r.d], [r.x, r.y + r.d]], [[r.x, r.y + r.d], [r.x, r.y]]] };

const CAS = {
  'maison sans mur tracé': maison,
  'écart placé dans la façade': () => { maison(); ecrire(reponses(ecartsDe('l')[0]).find(r => r.k === 'facade').P) },
  'écart placé dans le mur commun': () => { maison(); ecrire(reponses(ecartsDe('l')[0]).find(r => r.k === 'derriere').P) },
  'écart placé dans la façade opposée': () => { maison(); ecrire(reponses(ecartsDe('l')[0]).find(r => r.k === 'opposee').P) },
  'façade épaissie au menu': () => { maison(); cote(...cotes('sejour')[2], .5) },
  'tous les murs d\'une pièce': () => { maison(); for (const [a, b] of cotes('cuisine')) cote(a, b, .42) },
  'mur commun épaissi': () => { maison(); const s = cotes('chambre')[2]; ecrire(epaissir({ k: 'side', lvl: 'l', a: s[0], b: s[1], out: 0, t: .1, rids: ['chambre', 'cuisine'] }, .35).P) },
  'façades du niveau épaissies': () => { maison(); C.levels.l.ext = .55 },
  'pièce qui dépasse de sa voisine': () => { piece('a', 0, 0, 4, 3); piece('b', C.rooms.a.x + C.rooms.a.w, 0, 3, 5) },
  'pièce qui dépasse, façade épaissie': () => { piece('a', 0, 0, 4, 3); const b = piece('b', C.rooms.a.x + C.rooms.a.w, 0, 3, 5); cote([b.x, 3.0], [b.x, b.y + b.d], .5); cote(...cotes('b')[2], .45) },
  'mur seul, face intérieure': () => mur('m', [0, 0], [5, 0], -1, .4),
  'mur seul, centré': () => mur('m', [0, 0], [5, 0], 0, .4),
  'mur seul, d\'avant': () => mur('m', [0, 0], [5, 0], null, .4),
  'mur seul épaissi, autre côté': () => { mur('m', [0, 0], [5, 0], -1, .4); C.walls.m = { ...C.walls.m, t: .62, cal: 1 } },
  'angle de deux épaisseurs': () => { mur('m', [0, 0], [5, 0], -1, .4); mur('n', [5, 0], [5, 4], -1, .6) },
  'trois murs sur une façade épaissie': () => { piece('a', 0, 0, 5, 3); cote([0, 0], [5, 0], .5); mur('g', [.4, -.5], [.4, -3], -1, .3); mur('h', [.4, -3], [4, -3], -1, .3); mur('d', [4, -3], [4, -.5], -1, .3) },
  'les mêmes, pièce fermée': () => { CAS['trois murs sur une façade épaissie'](); autoRooms('l') },
  'mur au bout d\'un mur plus épais': () => { piece('a', 0, 0, 5, 3); cote([0, 3], [5, 3], .36); mur('g', [-.3, 3], [-2.5, 3], -1, .3) },
};
describe.each([[.004], [.01], [.018]])('un pixel = %s m', u => {
  it.each(Object.keys(CAS))('%s', nom => {
    CAS[nom](); let r = rates(u); expect(r.n).toBeGreaterThan(3); expect([...new Set(r.F)]).toEqual([]);
    // après « Annuler », puis après réouverture (documents relus) : le dessin et les accroches vont toujours ensemble
    const doc = JSON.stringify(Object.fromEntries(COLS.map(k => [k, C[k]]))); for (const w of Object.values(C.walls)) C.walls[w.id] = { ...w, t: w.t + .13 };
    expect([...new Set(rates(u).F)], 'épaissi').toEqual([]); Object.assign(C, JSON.parse(doc)); expect([...new Set(rates(u).F)], 'annulé').toEqual([]);
  });
});

/* Le sol d'une pièce (cadre, survol, mesures, surface, budget) s'arrête aux murs dessinés : aucun mur n'est compté dedans, et rien ne manque entre le sol et le mur. */
describe('sol des pièces', () => {
  it.each(Object.keys(CAS).filter(n => /pièce|maison|façade|mur commun/.test(n)))('%s', nom => {
    CAS[nom](); const Q = dessin(), rs = Object.values(C.rooms), F = []; expect(rs.length).toBeGreaterThan(0);
    for (const r of rs) {
      const P = netPts(r), X = P.map(p => p[0]), Y = P.map(p => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), A = netArea(r), m = measure(r), d = netDims(r);
      for (let x = x0 + .013; x < x1; x += .04) for (let y = y0 + .013; y < y1; y += .04) if (inPoly(P, x, y) && dans(Q, [x, y], .006)) F.push(`${r.id} : mur dans le sol en ${x.toFixed(2)},${y.toFixed(2)}`);
      expect(m.sol, 'budget').toBeCloseTo(A, 6); expect(d.w).toBeCloseTo(x1 - x0, 2); expect(d.d).toBeCloseTo(y1 - y0, 2);
      const svg = solSvg(r, ''), pts = /points="([^"]+)"/.exec(svg), n = k => +new RegExp(` ${k}="([^"]+)"`).exec(svg)[1];
      const D = pts ? pts[1].split(' ').map(p => p.split(',').map(Number)) : [[n('x'), n('y')], [n('x') + n('width'), n('y')], [n('x') + n('width'), n('y') + n('height')], [n('x'), n('y') + n('height')]];
      const aire = Math.abs(D.reduce((a, p, i) => { const q = D[(i + 1) % D.length]; return a + p[0] * q[1] - q[0] * p[1] }, 0)) / 2; expect(aire, 'cadre').toBeCloseTo(A, 1);
    }
    expect(F.slice(0, 5)).toEqual([]);
  });
  it('la façade reprise par une pièce créée ne se compte pas deux fois au budget', () => {
    CAS['les mêmes, pièce fermée'](); const r = Object.values(C.rooms).find(r => r.id !== 'a'), m = measure(r), d = netDims(r);
    expect(r).toBeTruthy(); expect(m.mext / m.H).toBeLessThan(d.w + 2 * d.d + .1); expect(m.mext / m.H).toBeGreaterThan(d.w + 2 * d.d - .9);
  });
});
