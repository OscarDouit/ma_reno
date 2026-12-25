// @ts-nocheck
/* Un mur choisi : contour, ronds aux bouts et cotes affichées viennent du même mur dessiné, avant comme après un changement d'épaisseur,
   le sien ou celui d'un voisin. Tout est relu dans le SVG, sur des plans tirés au hasard (toujours les mêmes). */
import { beforeEach, expect, it } from 'vitest';
import { C, S, mm } from '../src/app/state';
import { V } from '../src/app/vars';
import { fitNet, rang } from '../src/app/thick';
import { cotesDuMur } from '../src/app/cotes-mur';
import { sideNow, sideSvg, sidesOf, sideKey, wallsSvg } from '../src/app/walls';
import { epaissirVers } from '../src/app/sens-mur';
import { dans, dessin } from './dessin-des-murs';

const COLS = ['rooms', 'walls', 'openings', 'items', 'elec', 'plomb'], u = 1e-6;
beforeEach(() => { for (const k of [...COLS, 'levels', 'tasks', 'guides']) C[k] = {}; C.levels.l = { id: 'l', n: 'RDC', o: 0, h: 2.5, ext: .3, int: .1 }; S.lvl = 'l'; S.tool = 'select'; S.phase = 'projet'; S.selW = null; V.wc = V.drag = null });
const piece = (id, x, y, w, d) => { const rk = rang('l'); C.rooms[id] = fitNet(w, d, (a, b) => ({ id, lvl: 'l', n: id, type: 'autre', rk, dr: 1, x, y, w: a, d: b })) };
const mur = (id, a, b, t, cal) => { C.walls[id] = { id, lvl: 'l', a, b, k: 'porteur', t, ...(cal == null ? {} : { cal }), ph: 'garde' } };
const ecrire = P => { for (const k of COLS) for (const o of P[k] || []) C[k] = { ...C[k], [o.id]: o } };
const mil = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], D = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const contour = s => s.match(/data-choisi="1" points="([^"]+)"/)[1].split(' ').map(p => p.split(',').map(Number));
const cotes = (s, nom) => [...s.matchAll(new RegExp(`data-cmur="${nom}"[^>]*>([^<]+)</text>`, 'g'))].map(m => m[1]), cm = t => parseFloat(t.replace(/\s/g, '').replace(',', '.'));
/** Cotes affichées contre le dessin : la cote totale prend tout le contour ; la cote intérieure va d'un mur noir à l'autre, sans mordre dessus. */
function compte(nom, v, s, Q, noir, F) {
  const a = mil(Q[0], Q[3]), b = mil(Q[1], Q[2]), l = D(a, b), T = cotes(s, 'total'), I = cotes(s, 'dedans'), E = cotes(s, 'mur'), c = cotesDuMur(v, 'l'), P = (x, y) => [0, 1].map(i => c.A[i] + c.u[i] * x + c.n[i] * y);
  if (T.length !== 1 || I.length > 1) { F.push(`${nom} : ${T.length} total, ${I.length} intérieur`); return }
  if (!I.length) { if (T[0] !== mm(l)) F.push(`${nom} : ${T[0]} affiché, ${mm(l)} dessiné`); return }
  if (cm(I[0]) > cm(T[0]) + .1 || cm(T[0]) < l * 100 - .1 && nom[0] === 'w') F.push(`${nom} : ${I[0]} dedans, ${T[0]} total, ${mm(l)} dessiné`);
  if (Math.abs(cm(I[0]) + E.reduce((n, e) => n + cm(e), 0) - cm(T[0])) > .25 && !(l * 100 > cm(I[0]) + E.reduce((n, e) => n + cm(e), 0))) F.push(`${nom} : ${I[0]} + ${E} ≠ ${T[0]}`);
  c.bouts.forEach((e, i) => { if (!e) return; const z = i ? 1 : -1, y = e.cote * (c.h + .012); if (!dans(noir, P(e.de + z * .02, y), 0) || dans(noir, P(e.de - z * .02, y), 0)) F.push(`${nom} : la cote intérieure ne finit pas au mur, bout ${i}`) });
}

/** Ce qui ne va pas dans l'affichage des murs choisis, un par un. */
function defauts() {
  const F = [], noir = dessin(), plein = (nom, Q) => { // le contour ne prend que du mur
    let n = 0; for (let i = 1; i < 40; i++) for (const k of [.06, .5, .94]) { const x = i / 40, p = [0, 1].map(j => (Q[0][j] * (1 - x) + Q[1][j] * x) * (1 - k) + (Q[3][j] * (1 - x) + Q[2][j] * x) * k); if (!dans(noir, p, 0)) n++ } if (n > 2) F.push(`${nom} : contour hors du mur (${n})`) };
  for (const w of Object.values(C.walls)) {
    S.selW = w.id; const s = wallsSvg('l', u), Q = contour(s), a = mil(Q[0], Q[3]), b = mil(Q[1], Q[2]), h = e => { const m = s.match(new RegExp(`data-wh="${e}"[^>]*><circle cx="([^"]+)" cy="([^"]+)"`)); return [+m[1], +m[2]] };
    if (D(h('a'), a) > .001 || D(h('b'), b) > .001) F.push(`${w.id} : rond loin du bout (${D(h('a'), a).toFixed(3)}, ${D(h('b'), b).toFixed(3)})`);
    compte(w.id, w, s, Q, noir, F); plein(w.id, Q);
  }
  S.selW = null;
  for (const c of sidesOf('l')) { const v = sideNow(sideKey(c), 'l')?.side; if (!v) continue; S.v = v; const s = sideSvg('l', u), Q = contour(s); compte('côté ' + sideKey(c), v, s, Q, noir, F); plein('côté ' + sideKey(c), Q) }
  S.v = { k: 'home' }; return F;
}

it('le cas d\'Oscar : 300 à l\'intérieur, voisin épaissi de 30 à 60, la longueur va jusqu\'au bout dessiné', () => {
  mur('v', [0, 0], [0, -3], .3, -1); mur('h', [0, 0], [3, 0], .6, 1); mur('d', [3, 1], [3, -3], .6, 1); expect(defauts()).toEqual([]);
  ecrire(epaissirVers('l', [{ w: C.walls.v }], .6, 'ext').P); expect(defauts()).toEqual([]);
  const lu = () => { S.selW = 'h'; const s = wallsSvg('l', u); S.selW = null; return ['dedans', 'mur', 'total'].map(k => cotes(s, k)) }; expect(lu()).toEqual([[mm(3)], [mm(.6)], [mm(3.6)]]); // à droite, il s'arrête contre un mur qui continue
  mur('d', [3, 0], [3, -3], .3, 1); expect(lu()).toEqual([[mm(3)], [mm(.6), mm(.3)], [mm(3.9)]]); expect(defauts()).toEqual([]);
});

const alea = g => () => { g = (g * 1103515245 + 12345) % 2147483648; return g / 2147483648 };
it.each(Array.from({ length: 200 }, (_, i) => i))('plan au hasard %i', g => {
  const R = alea(g * 7919 + 17), de = L => L[Math.floor(R() * L.length)], T = () => de([.07, .2, .3, .5, .6]); C.levels.l.ext = de([.2, .3, .6]);
  if (R() < .5) { piece('a', 0, 0, 4, 3); if (R() < .6) piece('b', 4, 0, 3, de([3, 4])) }
  // une suite de murs, chacun relié au précédent, dans le vide
  let p = [0, -8], d = de([0, 1]); const cal = de([1, -1, 0]); for (let i = 0, n = 2 + Math.floor(R() * 3); i < n; i++) { const l = de([1.5, 2.37, 3, 4]) * (i > 1 && R() < .5 ? -1 : 1), q = d ? [p[0], p[1] + (i ? l : Math.abs(l))] : [p[0] + l, p[1]]; mur('w' + i, p, q, T(), cal); p = q; d = 1 - d }
  expect(defauts(), 'avant').toEqual([]);
  for (let i = 0; i < 3; i++) { const w = de(Object.values(C.walls)), t = T(), s = de(['ext', 'ext', 'int', 'deux']); ecrire(epaissirVers('l', [{ w }], t, s).P); expect(defauts(), `${w.id} à ${t}, ${s}`).toEqual([]) }
});
