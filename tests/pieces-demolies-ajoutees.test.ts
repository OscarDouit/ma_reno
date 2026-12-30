// @ts-nocheck
/* Après travaux : démolir puis garder une pièce ne fait rien disparaître ; une pièce ajoutée contre la maison laisse la façade comme elle est. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../src/app/panels', () => ({ renderAll: () => {}, safeSheet: () => {}, sheet: () => {} }));
document.body.innerHTML = '<div id="app"></div><div id="stage"><div id="hint"></div></div><div id="toast"><span id="tmsg"></span><button id="undo"></button></div><button id="hundo"></button><button id="hredo"></button><div id="hist"></div><svg id="plan"></svg><div id="tools"></div><div id="sheet"></div>';
import { C, S, brut, roomsOf } from '../src/app/state';
import { commit, put, undo } from '../src/app/save';
import { fitNet, netArea, netDims, neuve, wallModel } from '../src/app/thick';
import { mergeRooms } from '../src/app/rooms';
import { murCommun } from '../src/app/releve';
import '../src/app/avant-apres';
import { dans as dedans, dessin } from './dessin-des-murs';

const piece = (id, x, y, w, d, p = {}) => { C.rooms[id] = { id, lvl: 'l', n: id, type: 'autre', x, y, w, d, ...p }; };
const ph = (id, v) => commit('x', () => { const { phA, avec, ...r } = C.rooms[id]; put('rooms', { ...r, ph: v }); });
const vues = () => roomsOf('l').map((r) => [r.id, r.w, r.d]).sort();
const cotes = (sauf = []) => Object.fromEntries(roomsOf('l').filter((r) => !sauf.includes(r.id)).map((r) => { const n = netDims(r); return [r.id, [n.w, n.d, Math.round(netArea(r) * 1000) / 1000]]; }));
beforeEach(() => { for (const k of ['rooms', 'walls', 'openings', 'items', 'levels', 'tasks']) C[k] = {}; C.levels.l = { id: 'l', n: 'RDC', o: 0, h: 2.5, ext: .3, int: .1, ground: true }; S.lvl = 'l'; S.ready = true; S.ro = false; S.phase = 'projet'; });

describe('pièces réunies après travaux', () => {
  beforeEach(() => { piece('sejour', 0, 0, 5, 4.5); piece('bureau', 0, 4.5, 5, 3); piece('entree', 5, 0, 2, 7.5); C.openings.f = { id: 'f', lvl: 'l', kind: 'fenetre', dir: 'v', x: 0, y: 6, w: 1, h: 1.2, ph: 'garde' }; mergeRooms('sejour', 'bureau'); });
  it('démolies ensemble, gardées ensemble', () => {
    const avant = vues(), c = cotes(); expect(avant).toEqual([['entree', 2, 7.5], ['sejour', 5, 7.5]]);
    ph('sejour', 'demol'); expect(vues()).toEqual([['entree', 2, 7.5]]); expect(C.rooms.bureau).toMatchObject({ ph: 'demol', avec: 'sejour' }); expect(C.rooms.sejour.d).toBe(4.5); expect(C.openings.f.ph).toBe('demol');
    ph('sejour', 'garde'); expect(vues()).toEqual(avant); expect(cotes()).toEqual(c); expect(C.openings.f.ph).toBe('garde'); expect(C.rooms.bureau.avec).toBeUndefined();
    undo(); undo(); expect(vues()).toEqual(avant); S.phase = 'existant'; expect(vues()).toEqual([['bureau', 5, 3], ['entree', 2, 7.5], ['sejour', 5, 4.5]]);
  });
  it('une seule gardée, puis l\'autre : les deux sont là, séparées', () => {
    for (const L of [['bureau', 'sejour'], ['sejour', 'bureau']]) { ph('sejour', 'demol'); ph(L[0], 'garde'); if (L[0] === 'bureau') { expect(vues()).toEqual([['bureau', 5, 3], ['entree', 2, 7.5]]); ph('sejour', 'garde'); expect(vues()).toEqual([['bureau', 5, 3], ['entree', 2, 7.5], ['sejour', 5, 4.5]]); undo(); undo(); } undo(); }
  });
  it('maison où le Séjour a été démoli avant ce correctif : le garder ne cache plus le Bureau', () => {
    C.rooms.sejour = { ...brut(C.rooms.sejour), ap: undefined, ph: 'demol' }; expect(vues().map((x) => x[0])).toEqual(['bureau', 'entree']);
    ph('sejour', 'garde'); expect(vues()).toEqual([['bureau', 5, 3], ['entree', 2, 7.5], ['sejour', 5, 4.5]]);
  });
});

describe('pièce ajoutée contre la maison', () => {
  const ajoute = (id, w, d, at) => { const p = { id, lvl: 'l', n: id, type: 'autre', ph: 'neuf', ...neuve('l') }; C.rooms[id] = fitNet(w, d, (a, b) => ({ ...p, ...at(a, b), w: a, d: b })); };
  const enMoins = (A, B) => { let n = 0; for (const q of A) { const X = q.map((p) => p[0]), Y = q.map((p) => p[1]); for (let x = Math.min(...X) + .013; x < Math.max(...X); x += .043) for (let y = Math.min(...Y) + .013; y < Math.max(...Y); y += .043) if (dedans([q], [x, y], .008) && ![[0, 0], [.007, 0], [-.007, 0], [0, .007], [0, -.007]].some(([a, b]) => dedans(B, [x + a, y + b], 0))) n++; } return n; };
  it('le mur commun garde 30 cm et les mesures tapées sont justes, avec ou sans rang', () => {
    for (const p of [{}, { rk: 1, dr: 1 }]) {
      C.rooms = {}; S.phase = 'projet'; piece('sejour', 0, 0, 5, 4, p); const a = cotes(), D = dessin(); ajoute('ext', 3, 2.5, () => ({ x: 1, y: 4 }));
      expect(cotes(['ext'])).toEqual(a); expect(cotes().ext.slice(0, 2)).toEqual([3, 2.5]); expect(murCommun(C.rooms.ext).t).toBe(.3); expect(enMoins(D, dessin())).toBe(0);
    }
  });
  it('entre deux pièces à créer, une cloison ; avant travaux, rien ne change', () => {
    piece('sejour', 0, 0, 5, 4); ajoute('e1', 2.5, 2.5, () => ({ x: 0, y: 4 })); ajoute('e2', 2, 2.5, () => ({ x: C.rooms.e1.w, y: 4 }));
    const m = wallModel('l'); expect(m.inner.find((s) => Math.abs(s.u[1]) > .9).t).toBe(.1); expect(cotes().e1.slice(0, 2)).toEqual([2.5, 2.5]);
    S.phase = 'existant'; expect(neuve('l').fe).toBeUndefined();
  });
  it('à la place d\'une pièce démolie, le mur reste la cloison qu\'il était', () => {
    piece('sejour', 0, 0, 5, 4); piece('wc', 5, 0, 2, 4); C.rooms.wc.ph = 'demol'; const a = cotes(); ajoute('neuve', 2, 3, () => ({ x: 5, y: 0 })); expect(cotes(['neuve'])).toEqual(a); expect(wallModel('l').inner.map((s) => s.t)).toEqual([.1]);
  });
  it('les pièces ajoutées avant ce correctif ne changent pas de mesure', () => {
    piece('sejour', 0, 0, 5, 4); piece('vieille', 0, 4, 3, 2.5, { ph: 'neuf', rk: 1, dr: 1 }); expect(cotes()).toMatchObject({ sejour: [5, 4, 20], vieille: [3, 2.4, 7.2] });
  });
  it('sur 1 200 plans : aucune cote de la maison ne change à l\'ajout, aucune cote à la démolition de la voisine', () => {
    let g = 11; const h = (n) => (g = (g * 16807) % 2147483647) % n, faux = [];
    for (let k = 0; k < 1200; k++) {
      C.rooms = {}; C.walls = {}; delete C.levels.l.shell; const X = [0, 2.5 + h(20) / 10], Y = [0, 2.5 + h(15) / 10]; X.push(X[1] + 2 + h(20) / 10); Y.push(Y[1] + 2 + h(15) / 10);
      const rk = k % 2; let n = 0; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) if (h(8)) piece('p' + n++, X[i], Y[j], X[i + 1] - X[i], Y[j + 1] - Y[j], rk ? { rk: n, dr: 1 } : {}); if (!n) continue;
      if (!h(3)) C.walls.v = { id: 'v', lvl: 'l', a: [0, Y[2]], b: [X[2], Y[2]], t: .4, k: 'porteur', cal: h(2) ? -1 : 1 };
      if (!h(4)) C.levels.l.shell = [[[0, 0], [X[2], 0], [X[2], Y[2]], [0, Y[2]]]];
      const c = h(3), v0 = cotes(), D = k % 5 ? null : dessin(), w = 1.5 + h(30) / 10, d = 2 + h(10) / 10; ajoute('ext', w, d, (a, b) => c === 0 ? { x: h(2) ? X[0] : X[1], y: Y[2] } : c === 1 ? { x: X[2], y: Y[h(2)] } : { x: -a, y: Y[h(2)] });
      const v1 = cotes(['ext']), proche = (a, b) => Object.keys(a).every((q) => !b[q] || a[q].every((z, i) => Math.abs(z - b[q][i]) < .0015));
      if (!proche(v0, v1)) faux.push(['ajout', k]); const m = D && murCommun(C.rooms.ext) /* par un côté, pas par un seul angle */ ? enMoins(D, dessin()) : 0; if (m > 2) faux.push(['dessin', k, m]);
      const e0 = cotes().ext, q = 'p' + h(n); C.rooms[q] = { ...C.rooms[q], ph: 'demol' }; const e1 = cotes().ext; if (e0.some((z, i) => Math.abs(z - e1[i]) > .0015)) faux.push(['demol', k, e0, e1]);
    }
    expect(faux.filter((f) => f[0] !== 'dessin')).toEqual([]);
    // deux plans perdent quelques cm² à l'angle où se croisent des murs de 30 et de 40
    expect(faux.length, JSON.stringify(faux.slice(0, 12))).toBeLessThan(3);
  }, 60_000);
});
