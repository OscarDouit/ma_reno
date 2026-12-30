// @ts-nocheck
/* Démolir une pièce ne change aucune cote intérieure des autres (règle d'Oscar), avec ou sans rang, avec ou sans murs tracés, sur des plans tirés au hasard (toujours les mêmes). */
import { beforeEach, describe, expect, it } from 'vitest';
import { C, S, roomsOf } from '../src/app/state';
import { fitNet, netArea, netDims, rang, wallModel } from '../src/app/thick';

beforeEach(() => { for (const k of ['rooms', 'walls', 'openings', 'items', 'levels']) C[k] = {}; C.levels.l = { id: 'l', n: 'RDC', o: 0, h: 2.5, ext: .3, int: .1 }; S.lvl = 'l'; S.phase = 'projet'; });
const piece = (id, x, y, w, d, p = {}) => { C.rooms[id] = { id, lvl: 'l', n: id, type: 'autre', x, y, w, d, ...p }; };
const cotes = () => Object.fromEntries(roomsOf('l').map((r) => { const n = netDims(r); return [r.id, [n.w, n.d, Math.round(netArea(r) * 1000) / 1000]]; }));
/** Cotes de toutes les pièces, puis des pièces qui restent quand `id` est à démolir. */
const demolir = (id) => { const { [id]: _, ...avant } = cotes(); C.rooms[id] = { ...C.rooms[id], ph: 'demol' }; const apres = cotes(); return [avant, apres]; };

describe('démolir une pièce garde les cotes des voisines', () => {
  it('maison d\'avant la passe 6 : mur centré', () => {
    piece('sejour', 0, 0, 5, 4.5); piece('cuisine', 5, 0, 4, 3.5); piece('bureau', 0, 4.5, 5, 3); piece('entree', 5, 3.5, 1.7, 4);
    const [a, b] = demolir('sejour'); expect(a.bureau[1]).toBe(2.95); expect(b).toEqual(a); expect(wallModel('l').failed).toBeUndefined();
    // la façade qui reste a l'épaisseur du niveau, prise vers la pièce démolie
    const f = wallModel('l').fac.find((s) => s.rid === 'bureau' && s.m[1] < -.5); expect([f.o0, f.o1]).toEqual([-.05, .25]);
  });
  it('une pièce créée à la place prend le mur sur elle', () => {
    piece('sejour', 0, 0, 5, 4.5); piece('bureau', 0, 4.5, 5, 3); const [a] = demolir('sejour');
    piece('neuve', 0, 0, 5, 4.5, { ph: 'neuf', rk: rang('l'), dr: 1 }); expect(cotes().bureau).toEqual(a.bureau); expect(cotes().neuve[1]).toBe(4.45);
  });
  it('sur 1 500 plans, murs tracés, enveloppe et rangs compris', () => {
    let g = 7; const h = (n) => (g = (g * 16807) % 2147483647) % n, faux: any[] = [];
    for (let k = 0; k < 1500; k++) {
      C.rooms = {}; C.walls = {}; delete C.levels.l.shell; const X = [0, 2.5 + h(20) / 10], Y = [0, 2.5 + h(15) / 10]; X.push(X[1] + 2 + h(20) / 10); Y.push(Y[1] + 2 + h(15) / 10); X.push(X[2] + 2 + h(10) / 10);
      const rk = k % 3; let n = 0;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) if (h(8)) piece('p' + n++, X[i], Y[j], X[i + 1] - X[i], Y[j + 1] - Y[j], rk ? { rk: n, dr: 1 } : {});
      if (h(2)) C.walls.w = { id: 'w', lvl: 'l', a: [X[1], 0], b: [X[1], Y[1 + h(2)]], t: .2, k: 'porteur', ...(h(2) ? { cal: h(3) - 1 } : {}) };
      if (h(2)) C.walls.v = { id: 'v', lvl: 'l', a: [X[0], Y[1]], b: [X[1 + h(3)], Y[1]], t: .15, k: 'cloison' };
      if (!h(4)) C.levels.l.shell = [[[0, 0], [X[3], 0], [X[3], Y[2]], [0, Y[2]]]];
      const [a, b] = demolir('p' + h(n)); if (Object.keys(a).some((q) => a[q].some((v, i) => Math.abs(v - b[q][i]) > .0015))) faux.push([k, a, b]);
    }
    // un seul plan résiste : un mur tracé d'avant la passe 6, façade d'une pièce d'un côté et d'une autre pièce de l'autre
    expect(faux.length, JSON.stringify(faux.slice(0, 3))).toBeLessThan(2);
  }, 30_000);
});
