// @ts-nocheck
/* Supprimer un mur ou tirer son bout ne fait apparaître aucun autre mur, et ne change ni les autres murs ni les mesures des pièces.
   Le dessin est relu dans le SVG avant et après, sur des plans tirés au hasard (toujours les mêmes). */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { C, S } from '../src/app/state';
import { V } from '../src/app/vars';
import { fitNet, murVu, netArea, netPts, nuSuit, rang, wallModel } from '../src/app/thick';
import { contourCote, delWall, sideKey, sideNow, sidesOf, wDragEnd, wDragMove, wDragStart, wallsOf } from '../src/app/walls';
import { autoRooms } from '../src/app/rooms';
import { inPoly } from '../src/app/geom';
import '../src/app/cotes-mur';
import { dessin } from './dessin-des-murs';

// la page, réduite à ce que touchent la barre d'annulation et le message
const html = [...readFileSync('index.html', 'utf8').matchAll(/ id="([\w-]+)"/g)].map(m => `<div id="${m[1]}"></div>`).join('');
const COLS = ['rooms', 'walls', 'openings', 'items', 'elec', 'plomb'];
vi.mock('../src/app/panels', async (o) => ({ ...(await o()), renderAll: () => {} })); // rien à redessiner ici
beforeEach(() => { document.body.innerHTML = html; for (const k of [...COLS, 'levels', 'tasks', 'guides']) C[k] = {}; C.levels.l = { id: 'l', n: 'RDC', o: 0, h: 2.5, ext: .6, int: .1 }; S.lvl = 'l'; S.tool = 'select'; S.phase = 'existant'; S.selW = null; S.v = { k: 'home' }; S.multi = null; V.wc = V.drag = null });
const piece = (id, x, y, w, d) => { const rk = rang('l'); C.rooms[id] = fitNet(w, d, (a, b) => ({ id, lvl: 'l', n: id, type: 'autre', rk, dr: 1, x, y, w: a, d: b })) };
const mur = (id, a, b, t, cal) => { C.walls[id] = { id, lvl: 'l', a, b, k: 'porteur', t, cal, ph: 'garde' } };
const dedans = (Q, x, y, e = 0) => Q.some(q => { if (!e) return inPoly(q, x, y); return [[e, e], [e, -e], [-e, e], [-e, -e], [0, 0]].some(([a, b]) => inPoly(q, x + a, y + b)) });
/** Points dessinés dans A et absents de B, à 6 mm près. */
function enTrop(A, B) {
  const out = []; for (const q of A) { const X = q.map(p => p[0]), Y = q.map(p => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
    for (let x = x0 + .011; x < x1; x += .047) for (let y = y0 + .011; y < y1; y += .047) if (inPoly(q, x, y) && !dedans(B, x, y) && !dedans(B, x, y, .006)) out.push([+x.toFixed(2), +y.toFixed(2)]) }
  return out;
}
const boite = L => `${L.length} points de ${Math.min(...L.map(p => p[0]))},${Math.min(...L.map(p => p[1]))} à ${Math.max(...L.map(p => p[0]))},${Math.max(...L.map(p => p[1]))}`;
/** Rectangle élargi de k : les angles que ce mur partage avec ses voisins. */
const large = (q, k) => { const m = [0, 1].map(i => q.reduce((a, p) => a + p[i], 0) / 4), l = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), u = [(q[1][0] - q[0][0]) / l, (q[1][1] - q[0][1]) / l]; return q.map(p => { const s = Math.sign((p[0] - m[0]) * u[0] + (p[1] - m[1]) * u[1]) * k; return [p[0] + u[0] * s, p[1] + u[1] * s] }) };
const surfaces = () => Object.fromEntries(Object.values(C.rooms).map(r => [r.id, Math.round(netArea(r) * 100) / 100]));

/** Fait `f`, puis compare : `zone` est la seule place où le dessin peut changer. */
function compare(nom, zones, f, F) {
  const A = dessin(), s = surfaces(); f(); const B = dessin(), plus = enTrop(B, A).filter(p => !dedans(zones, ...p, .01)), moins = enTrop(A, B).filter(p => !dedans(zones, ...p, .01));
  if (plus.length > 1) F.push(`${nom} : apparu, ${boite(plus)}`); if (moins.length > 1) F.push(`${nom} : disparu, ${boite(moins)}`);
  for (const k in s) if (C.rooms[k] && Math.abs(surfaces()[k] - s[k]) > .011) F.push(`${nom} : ${k} passe de ${s[k]} à ${surfaces()[k]} m²`);
  return { A, B };
}
/** Le dessin pendant le geste, avec les murs où il les a mis. */
const dessinDe = ws => { const W = C.walls; C.walls = { ...W, ...ws }; try { return dessin() } finally { C.walls = W } };
let vu; const tirer = (id, end, dx, dy) => { const w = C.walls[id], m = murVu(w), p = end === 'a' ? m.fa : m.fb; const d = V.drag = wDragStart(id, end, { x: p[0], y: p[1] }); wDragMove(d, { x: p[0] + dx, y: p[1] + dy }, .005, false); vu = { failed: wallModel('l', undefined, wallsOf('l').map(w => d.ws[w.id] || w)).failed, noir: dessinDe(d.ws) }; V.drag = null; wDragEnd(d) };

/** L'angle de la buanderie d'Oscar : un mur de 60 épaissi autour de sa ligne, un mur de 30 au-dessus, la pièce posée sur leurs lignes. */
const buanderie = () => { mur('v', [0, .3], [0, 4], .6, 0); mur('h', [0, 0], [3.3, 0], .3, 1); mur('d', [3.3, -2], [3.3, 4], .6, -1); mur('b', [0, 4], [3.3, 4], .3, -1); C.rooms.b = { id: 'b', lvl: 'l', n: 'Buanderie', type: 'autre', rk: 1, dr: 1, col: 1, x: 0, y: 0, w: 3.3, d: 4 } };

describe('la buanderie', () => {
  it('supprimer le mur du haut : il disparaît seul, avec sa porte, et « Annuler » n\'a que lui à remettre', () => {
    buanderie(); C.openings.p = { id: 'p', lvl: 'l', dir: 'h', x: 2.5, y: 0, w: .9, h: 2, kind: 'porte', ph: 'garde' }; C.openings.q = { id: 'q', lvl: 'l', dir: 'v', x: 3.3, y: 2, w: .9, h: 2, kind: 'porte', ph: 'garde' };
    const F = [], z = large(murVu(C.walls.h).q, .32), avant = JSON.stringify([C.walls.v, C.walls.d, C.walls.b]); compare('h', [z], () => delWall('h'), F); expect(F).toEqual([]);
    expect(C.walls.h).toBeUndefined(); expect(C.openings.p).toBeUndefined(); expect(C.openings.q).toBeTruthy(); expect(JSON.stringify([C.walls.v, C.walls.d, C.walls.b])).toBe(avant); expect(Object.keys(C.walls)).toHaveLength(3);
    expect(C.rooms.b.n).toBe('Buanderie'); expect(enTrop([[[.5, -.7], [2.5, -.7], [2.5, .35], [.5, .35]]], dessin()).length).toBeGreaterThan(800); // la place est vide
  });
  it('tirer le bout du mur du haut vers la droite : aucun mur n\'apparaît dans l\'angle', () => {
    buanderie(); const F = []; compare('h', [large(murVu(C.walls.h).q, .32)], () => tirer('h', 'a', .3, 0), F); expect(F).toEqual([]); expect(vu.failed).toBeFalsy(); expect(enTrop(vu.noir, dessin())).toEqual([]); expect(enTrop(dessin(), vu.noir)).toEqual([]); expect(C.walls.h.a[0]).toBeGreaterThan(.1);
  });
  it('après travaux, un mur existant enlevé est à démolir : le passage est ouvert', () => {
    buanderie(); S.phase = 'projet'; const F = []; compare('h', [large(murVu(C.walls.h).q, .32)], () => delWall('h'), F); expect(F).toEqual([]); expect(C.walls.h.ph).toBe('demol'); S.phase = 'existant';
  });
});

it('un côté ouvert suit sa pièce ; il est oublié s\'il n\'existe plus après une réunion', () => {
  piece('a', 0, 0, 4, 3); delWall(null, sideNow(sideKey(sidesOf('l').find(s => s.a[1] === 0 && s.b[1] === 0)), 'l').side);
  const haut = () => wallModel('l').fac.filter(f => f.m[1] < -.9).length; expect(haut()).toBe(0); expect(wallModel('l').fac).toHaveLength(3);
  C.rooms.a = { ...C.rooms.a, x: 2, y: 5, w: 6, d: 4 }; expect(haut()).toBe(0); expect(wallModel('l').fac).toHaveLength(3);
  const r = C.rooms.a, plus = nuSuit([r], { ...r, y: 2, d: 7 }); expect(plus.nu).toBeUndefined(); expect(nuSuit([r], { ...r, w: 9 }).nu).toHaveLength(1);
});

const alea = g => () => { g = (g * 1103515245 + 12345) % 2147483648; return g / 2147483648 };
it.each(Array.from({ length: 200 }, (_, i) => i))('plan au hasard %i', g => {
  const R = alea(g * 7919 + 17), de = L => L[Math.floor(R() * L.length)], T = () => de([.07, .2, .3, .5, .6]), F = []; C.levels.l.ext = de([.2, .3, .6]);
  if (R() < .6) { // des murs tracés, chacun avec son épaisseur, qui ferment une pièce
    const c = de([1, -1]), w = de([3, 4]), d = de([2.5, 3.6]), P = [[0, 0], [w, 0], [w, d], [0, d]]; P.forEach((p, i) => mur('m' + i, p, P[(i + 1) % 4], T(), R() < .8 ? c : de([0, .4, -.4]) )); autoRooms('l'); if (R() < .4) piece('z', w, 0, 3, d);
  } else { piece('a', 0, 0, 4, 3); if (R() < .7) piece('b', 4, 0, 3, de([3, 4])); if (R() < .6) mur('m0', [0, 0], [de([4, 2]), 0], T(), -1) }
  for (let i = 0; i < 2; i++) {
  const W = wallsOf('l'), w = W.length && R() < .8 ? de(W) : null;
  if (w && R() < .4) { const e = de(['a', 'b']), l = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), k = (e === 'a' ? 1 : -1) * de([.4, .9]), x = (w.b[0] - w.a[0]) / l * k, y = (w.b[1] - w.a[1]) / l * k;
    const seul = !W.some(o => o !== w && [o.a, o.b].some(q => Math.hypot(q[0] - w[e][0], q[1] - w[e][1]) < .003)); if (seul) compare(`${w.id} tiré`, [large(murVu(w).q, .62)], () => tirer(w.id, e, x, y), F); if (vu.failed || seul && (enTrop(vu.noir, dessin()).length > 1 || enTrop(dessin(), vu.noir).length > 1)) F.push('le geste ne montre pas le résultat') }
  else { const s = w ? null : de(sidesOf('l').map(s => sideNow(sideKey(s), 'l')?.side).filter(Boolean)); if (w || s) compare(w ? w.id : 'côté ' + sideKey(s), [large(w ? murVu(w).q : contourCote(s, 'l'), .62)], () => delWall(w?.id, s), F) }
  }
  expect(F, JSON.stringify(Object.values(C.walls).map(w => [w.id, w.a, w.b, w.t, w.cal]))).toEqual([]);
});
