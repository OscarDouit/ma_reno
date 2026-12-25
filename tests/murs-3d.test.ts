// @ts-nocheck
// Les murs de la 3D sont ceux du plan, d'un seul tenant : aucun ne traverse son voisin, aucune surface en double (retour d'Oscar du 25/12).
import { beforeEach, describe, expect, it } from 'vitest';
import { C, S } from '../src/app/state';
import { inPoly, polyArea, segDist } from '../src/app/geom';
import { corps } from '../src/app/walls';
import { volume } from '../src/app/murs-3d';

const H = 2.5;
const vide = () => { for (const k of ['rooms', 'walls', 'openings', 'items', 'levels']) C[k] = {}; C.levels.l = { id: 'l', n: 'RDC', o: 0, h: H, ext: .6, int: .1 }; S.lvl = 'l'; S.phase = 'projet' };
const P = (id, x, y, w, d, o = {}) => { C.rooms[id] = { id, lvl: 'l', n: id, type: 'chambre', x, y, w, d, rk: Object.keys(C.rooms).length + 1, dr: 1, ...o } };
const W = (id, a, b, t, cal, k = 'porteur') => { C.walls[id] = { id, lvl: 'l', a, b, k, t, ...(cal == null ? {} : { cal }), ph: 'garde' } };
const O = (id, kind, dir, x, y, w, h, sill = 0) => { C.openings[id] = { id, lvl: 'l', kind, dir, x, y, w, h, sill, ph: 'garde' } };
/** Longère : murs tracés épais qui rejoignent les façades, un mur en biais, un décroché. */
const longere = () => {
  vide(); P('a', 0, 0, 5.6, 6.4); P('b', -2.4, 0, 2.4, 6.4); P('g', -6, 0, 3.6, 6.4); P('e', 5.6, 1.5, 6.2, 4.9); P('f', 5.6, -2, 6.2, 3.5);
  W('i1', [0, -.6], [0, 7], .6, 1); W('i2', [5.6, -2.6], [5.6, 7], .8, -1); W('i3', [-2.4, -.6], [-2.4, 7], .3); W('i4', [5.6, 1.5], [12.4, 1.5], .5, 1);
  W('g1', [-6, 7], [-6, -.6], .6, -1); W('bi', [-6, 2], [-4.2, -.6], .5, 1);
  O('f1', 'fenetre', 'h', 2.8, 6.4, 1.1, 1.5, .9); O('p1', 'entree', 'h', -1.2, 6.4, .95, 2.1); O('q1', 'passage', 'v', 5.6, 3, 1.2, 2.04); O('q2', 'porte', 'v', 0, 4, .9, 2.04);
};
const dans = (Q, x, y) => Q.some(q => inPoly(q, x, y));
const long = f => Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
/** Volume enfermé, compté par les dessus et dessous, puis par les côtés : les deux ne sont égaux que si l'ensemble est fermé et sans doublon. */
const contenu = ({ T }) => T.reduce((s, t) => s + polyArea(t.q) * t.z * (t.up ? 1 : -1), 0);
const autour = ({ V }) => V.reduce((s, f) => s + (f.a[0] * (f.b[1] - f.a[1]) - f.a[1] * (f.b[0] - f.a[0])) / 2 * (f.z1 - f.z0), 0);

describe('murs de la 3D', () => {
  beforeEach(longere);
  it('chaque face borde un mur du plan : plein derrière, vide devant', () => {
    const { V } = volume('l', H), E = corps('l').flatMap(o => o.i?.qs || [o.q]); expect(V.length).toBeGreaterThan(20);
    for (const f of V.filter(f => f.z0 === 0 && f.z1 === H && long(f) > .02)) { const l = long(f), m = [(f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2], n = [(f.b[1] - f.a[1]) / l, (f.a[0] - f.b[0]) / l]; expect(dans(E, m[0] + n[0] * .004, m[1] + n[1] * .004), JSON.stringify(f)).toBe(false); expect(dans(E, m[0] - n[0] * .004, m[1] - n[1] * .004), JSON.stringify(f)).toBe(true) }
  });
  it('dessus et côtés enferment le même volume : ni trou, ni face en double', () => {
    const v = volume('l', H, { seul: true }); expect(contenu(v)).toBeGreaterThan(20); expect(Math.abs(contenu(v) - autour(v))).toBeLessThan(.02);
  });
  it('les façades sont continues dehors, dans leur finition, sans mur intérieur au travers', () => {
    const { V } = volume('l', H), haut = V.filter(f => Math.abs(f.a[1] - 7) < .01 && Math.abs(f.b[1] - 7) < .01 && f.z1 === H);
    expect(haut.every(f => f.fac)).toBe(true); expect(haut.reduce((s, f) => s + long(f), 0)).toBeCloseTo(12.4 + 6.6, 1);
    // le mur tracé à gauche, sans façade calculée, porte la même finition
    const g = V.filter(f => Math.abs(f.a[0] + 6.6) < .01 && Math.abs(f.b[0] + 6.6) < .01); expect(g.length).toBeGreaterThan(0); expect(g.every(f => f.fac)).toBe(true);
  });
  it('aucune finition de façade à l\'intérieur, ni dans un vide fermé', () => {
    for (const f of volume('l', H).V) if (f.fac) { const m = [(f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2]; expect(m[0] > -5.9 && m[0] < 11.7 && m[1] > .1 && m[1] < 6.3, JSON.stringify(f)).toBe(false) }
  });
  it('portes et fenêtres percent toute l\'épaisseur, avec leur allège et leur linteau', () => {
    const { V, S: seuils } = volume('l', H), face = (y, x) => V.filter(f => Math.abs(f.a[1] - y) < .01 && Math.abs(f.b[1] - y) < .01 && Math.min(f.a[0], f.b[0]) < x && Math.max(f.a[0], f.b[0]) > x).map(f => [f.z0, f.z1]);
    for (const y of [6.4, 7]) { expect(face(y, 2.8)).toEqual([[0, .9], [2.4, H]]); expect(face(y, -1.2)).toEqual([[2.1, H]]) }
    expect(seuils.some(q => inPoly(q, 5.6 + .1, 3)) || seuils.some(q => inPoly(q, 5.6 - .1, 3))).toBe(true);
  });
  it('touche chaque face à la pièce qu\'elle borde', () => {
    const f = volume('l', H).V.find(f => segDist([2.8, 0], f.a, f.b) < .01); expect(f.rid).toBe('a');
  });
  it('maison d\'avant, sans rang : murs intérieurs centrés, façades autour', () => {
    vide(); P('x', 0, 0, 4, 3, { rk: undefined, dr: undefined }); P('y', 4, 0, 3, 3, { rk: undefined, dr: undefined });
    const v = volume('l', H, { seul: true }), t = v.V.filter(f => f.fac).reduce((s, f) => s + long(f), 0); expect(t).toBeCloseTo(2 * (8.2 + 4.2), 2); expect(contenu(v)).toBeCloseTo(autour(v), 2);
  });
  it('partie haute seule, au-dessus de la coupe', () => {
    const { V, T } = volume('l', H, { h0: 1.05, seul: true }); expect(Math.min(...V.map(f => f.z0), ...T.map(t => t.z))).toBeCloseTo(1.05, 3);
  });
  it('reste fermé sur des plans au hasard', () => {
    let g = 7; const R = () => (g = g * 16807 % 2147483647) / 2147483647, un = L => L[Math.floor(R() * L.length)], cm = v => Math.round(v * 100) / 100;
    for (let i = 0; i < 150; i++) {
      vide(); C.levels.l.ext = un([.2, .3, .6]); const X = [0], Y = [0]; for (let k = 0; k < 3; k++) { X.push(cm(X[k] + 2 + R() * 4)); Y.push(cm(Y[k] + 2 + R() * 4)) }
      for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) if (R() > .2) P(`r${x}${y}`, X[x], Y[y], cm(X[x + 1] - X[x]), cm(Y[y + 1] - Y[y]), R() < .8 ? {} : { rk: undefined, dr: undefined });
      for (let k = 0; k < 5; k++) { const v = R() < .5, c = un(v ? X : Y), a = un(v ? Y : X), b = un(v ? Y : X); if (b > a) W('w' + k, v ? [c, a] : [a, c], v ? [c, b] : [b, c], un([.07, .2, .4, .6]), un([null, -1, 0, 1, .33]), un(['porteur', 'cloison'])) }
      for (let k = 0; k < 6; k++) { const h = R() < .5; O('o' + k, 'fenetre', h ? 'h' : 'v', h ? cm(R() * X[3]) : un(X), h ? un(Y) : cm(R() * Y[3]), .9, 1.5, un([0, .9])) }
      const v = volume('l', H, { seul: true }); expect(Math.abs(contenu(v) - autour(v)), 'plan ' + i).toBeLessThan(.1);
    }
  });
});
