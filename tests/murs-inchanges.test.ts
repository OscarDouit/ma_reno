// @ts-nocheck
/* Tracer un mur n'ajoute que ce mur : quand il ferme un espace et crée une pièce, aucun autre mur ne s'allonge, ne bouge ni ne disparaît.
   Le dessin est relu dans le SVG avant et après, sur des plans tirés au hasard (toujours les mêmes). */
import { beforeEach, describe, expect, it } from 'vitest';
import { C, S } from '../src/app/state';
import { V } from '../src/app/vars';
import { fitNet, rang } from '../src/app/thick';
import { autoRooms } from '../src/app/rooms';
import { inPoly } from '../src/app/geom';
import { dessin } from './dessin-des-murs';

const COLS = ['rooms', 'walls', 'openings', 'items', 'elec', 'plomb'];
const piece = (id, x, y, w, d) => { const rk = rang('l'); C.rooms[id] = fitNet(w, d, (a, b) => ({ id, lvl: 'l', n: id, type: 'autre', rk, dr: 1, x, y, w: a, d: b })) };
const mur = (id, a, b, t, cal) => { C.walls[id] = { id, lvl: 'l', a, b, k: 'porteur', t, cal, ph: 'garde' } };
beforeEach(() => { for (const k of [...COLS, 'levels', 'tasks', 'guides']) C[k] = {}; C.levels.l = { id: 'l', n: 'RDC', o: 0, h: 2.5, ext: .3, int: .1 }; S.lvl = 'l'; S.tool = 'wall'; S.wallKind = 'porteur'; S.phase = 'projet'; V.wc = null });

const dedans = (Q, x, y, e = 0) => Q.some(q => { if (!e) return inPoly(q, x, y); return [[e, e], [e, -e], [-e, e], [-e, -e], [0, 0]].some(([a, b]) => inPoly(q, x + a, y + b)) });
/** Points dessinés dans A et absents de B, à 6 mm près. */
function enTrop(A, B) {
  const out = []; for (const q of A) { const X = q.map(p => p[0]), Y = q.map(p => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
    for (let x = x0 + .011; x < x1; x += .047) for (let y = y0 + .011; y < y1; y += .047) if (inPoly(q, x, y) && !dedans(B, x, y) && !dedans(B, x, y, .006)) out.push([+x.toFixed(2), +y.toFixed(2)]) }
  return out;
}
/** Bande d'un mur, allongée de `x` à chaque bout. */
const bande = (w, x) => { const l = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), v = [(w.b[0] - w.a[0]) / l, (w.b[1] - w.a[1]) / l], n = [-v[1], v[0]], c = w.cal * w.t / 2; return [[-x, c + w.t / 2], [l + x, c + w.t / 2], [l + x, c - w.t / 2], [-x, c - w.t / 2]].map(([a, b]) => [w.a[0] + v[0] * a + n[0] * b, w.a[1] + v[1] * a + n[1] * b]) };
const boite = L => L.length ? `de ${Math.min(...L.map(p => p[0]))},${Math.min(...L.map(p => p[1]))} à ${Math.max(...L.map(p => p[0]))},${Math.max(...L.map(p => p[1]))}` : '';
/** Pose un mur comme le tracé, puis ferme les pièces ; renvoie ce qui a changé ailleurs. */
function tracer(id, a, b, t, cal) {
  const avant = dessin(), F = []; mur(id, a, b, t, cal); const pose = dessin(), w = C.walls[id];
  const autres = [...avant, ...Object.values(C.walls).filter(o => o.id !== id).map(o => bande(o, .9))]; // à l'angle, les deux bandes se croisent
  const hors = enTrop(pose, [...avant, bande(w, 0)]).filter(([x, y]) => !(dedans([bande(w, .9)], x, y, .02) && dedans(autres, x, y, .02))); if (hors.length > 1) F.push('au tracé, en trop ' + boite(hors));
  const n = autoRooms('l'), apres = dessin(), plus = enTrop(apres, pose), moins = enTrop(pose, apres);
  if (plus.length > 1) F.push('pièce créée, en trop ' + boite(plus)); if (moins.length > 1) F.push('pièce créée, en moins ' + boite(moins));
  return { F, n };
}
const doc = () => JSON.stringify([C.rooms, C.walls].map(o => Object.values(o).map(({ id, x, y, w, d, poly, a, b, t, cal, col }) => ({ id, x, y, w, d, poly: poly || undefined, a, b, t, cal, col }))));

it('le plan d\'Oscar : couloir fermé par un petit mur, murs de 30 et 60', () => {
  for (const ext of [.3, .6]) for (const sens of [1, -1]) for (const bas of [1, -1]) for (const vert of [0, 1, 2, 3]) {
    if (ext === .6 && !vert) continue; // les deux façades se traverseraient déjà avant le tracé
    C.rooms = {}; C.walls = {}; C.levels.l.ext = ext;
    C.rooms.rose = { id: 'rose', lvl: 'l', n: 'rose', type: 'autre', rk: 1, dr: 1, x: .3, y: 0, w: 2.5, d: 4 }; mur('pt', [.3, 0], [2.8, 0], .52, -1);
    if (vert) mur('v', [vert % 2 ? .3 : 0, 4], [vert % 2 ? .3 : 0, 0], .3, vert % 2 ? -1 : 1);
    C.rooms.bas = { id: 'bas', lvl: 'l', n: 'bas', type: 'autre', rk: 2, dr: 1, x: -4.2, y: 1.18, w: vert === 3 ? 4.5 : 4.2, d: 2.8 }; mur('bg', [-4.2, 3.98], [-4.2, 1.18], .6, -1);
    if (bas === 1) mur('bh', [-4.2, 1.18], [vert === 3 ? .3 : 0, 1.18], .3, -1); else mur('bh', [-4.8, .88], [0, .88], .3, 1);
    if (sens === 1) mur('haut', [-4.8, -.52], [0, -.52], .6, 1); else mur('haut', [-4.8, .08], [0, .08], .6, -1);
    const r = tracer('petit', [-4.8, .08], [-4.8, .88], .3, -1); expect.soft(r.F, `${ext} ${sens} ${bas} ${vert} ${doc()}`).toEqual([]);
  }
});

describe('plans au hasard', () => {
  const alea = g => () => { g = (g * 1103515245 + 12345) % 2147483648; return g / 2147483648 };
  it.each(Array.from({ length: 150 }, (_, i) => i))('plan %i', g => {
    const R = alea(g * 7919 + 17), de = L => L[Math.floor(R() * L.length)], T = () => de([.07, .2, .3, .5, .6]), e = de([.2, .3, .6]); C.levels.l.ext = e;
    piece('a', 0, 0, 4, 3); if (R() < .6) piece('b', 4, de([0, 0, -1, 1]), 3, de([3, 4])); const haut = C.rooms.b?.y < 0; // la voisine monte plus haut : le mur arrive sur sa façade
    const t1 = T(), t2 = T(), t3 = T(), cote = de([-1, 1]), x0 = de([.3, 0, -e]), x1 = de([haut ? 4.1 - e : 3.4, 4, 2.5]), y = -e - de([1, 1.6]);
    // trois murs contre la façade du haut, chacun avec son épaisseur et son côté ; départ et arrivée sur la face, dedans, ou derrière
    const pied = () => de([-e, -e, -e / 2, 0]), F = [], etape = (...a) => { const r = tracer(...a); F.push(...r.F.map(f => a[0] + ' : ' + f)); return r.n };
    const o = R() < .5 ? ['m1', 'm2', 'm3'] : ['m3', 'm2', 'm1'], M = { m1: [[x0, pied()], [x0, y], t1, cote], m2: [[x0, y], [x1, y], t2, R() < .7 ? cote : -cote], m3: [[x1, y], [x1, pied()], t3, cote] }; let n = 0;
    for (const k of o) n += etape(k, ...M[k]);
    expect(F, doc()).toEqual([]);
  });
});
