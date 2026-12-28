// @ts-nocheck
/* Toit qui suit la maison (demande d'Oscar, 2026-12-25) : un seul faîtage droit et une seule pente ; chaque pan descend
   jusqu'au mur qu'il couvre, plus ou moins bas selon la forme de la maison, et ne couvre jamais le vide.
   Le contour vient des pièces et des façades dessinées du niveau qui porte le toit. */
import { roomsOf, rpts } from './state';
import { corps } from './walls';
import { bords } from './murs-pdf';
import { faces, inPoly, orient, polyArea, simplify } from './geom';
import { wallModel } from './thick';

const RIEN = .02; // m² : en dessous, ce n'est pas un morceau de toit
/** Contours extérieurs de la réunion de plusieurs polygones, sans les trous. */
function reunion(Q) {
  const F = faces(bords(Q.filter(q => polyArea(q) > 1e-4).map(orient)));
  return F.filter(P => !F.some(O => O !== P && polyArea(O) > polyArea(P) && inPoly(O, ...milieu(P))));
}
/** Un point à 5 mm à l'intérieur du premier côté de P. */
const milieu = P => { const [a, b] = P, l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(a[0] + b[0]) / 2 - (b[1] - a[1]) / l * .005, (a[1] + b[1]) / 2 + (b[0] - a[0]) / l * .005] };
/** Efface les décrochés plus petits que j : le bord le plus en avant l'emporte. */
function lisse(P, j) {
  let Q = P.map(p => [...p]);
  for (let g = 0; g < 60; g++) {
    const n = Q.length, i = n < 5 ? -1 : Q.findIndex((b, i) => {
      const a = Q[(i + n - 1) % n], c = Q[(i + 1) % n], d = Q[(i + 2) % n], u = [b[0] - a[0], b[1] - a[1]], v = [d[0] - c[0], d[1] - c[1]], l = Math.hypot(...u) * Math.hypot(...v);
      return Math.hypot(c[0] - b[0], c[1] - b[1]) < j && u[0] * v[0] + u[1] * v[1] > .995 * l;
    });
    if (i < 0) break;
    const a = Q[(i + n - 1) % n], b = Q[i], c = Q[(i + 1) % n], d = Q[(i + 2) % n], s = [c[0] - b[0], c[1] - b[1]];
    if (s[0] * (b[1] - a[1]) - s[1] * (b[0] - a[0]) > 0) { a[0] += s[0]; a[1] += s[1] } else { d[0] -= s[0]; d[1] -= s[1] }
    Q = simplify(Q.filter(p => p !== b && p !== c));
  }
  return Q;
}
/** Morceaux de P où s × (p[k] − c) > 0. */
export function coupe(P, k, c, s) {
  const n = P.length, d = P.map(p => s * (p[k] - c)), ins = d.map(v => v > 1e-6);
  if (ins.every(Boolean)) return [P]; if (!ins.some(Boolean)) return [];
  const X = [];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (ins[i] === ins[j]) continue; const t = Math.max(0, Math.min(1, d[i] / (d[i] - d[j]))), p = P[i].map((v, m) => m === k ? c : v + (P[j][m] - v) * t); X.push({ p, i, in: ins[j] }) }
  // le long de la droite, la maison est entre le 1er et le 2e point, le 3e et le 4e…
  X.sort((a, b) => a.p[1 - k] - b.p[1 - k]).forEach((x, i) => x.o = X[i ^ 1]);
  const out = [], vu = new Set();
  for (const x0 of X) {
    if (!x0.in || vu.has(x0)) continue; const Q = [];
    for (let x = x0; x && x.in && !vu.has(x);) { vu.add(x); Q.push(x.p); let i = x.i; do { i = (i + 1) % n; Q.push(P[i]) } while (ins[(i + 1) % n]); const y = X.find(z => z.i === i); Q.push(y.p); x = y.o }
    const R = Q.filter((p, i) => { const q = Q[(i + 1) % Q.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4 });
    if (R.length > 2 && polyArea(R) > RIEN) out.push(R);
  }
  return out;
}
const MEMO = new WeakMap();
/** Contour des murs d'un niveau, limité au rectangle b : un ou plusieurs morceaux. */
export function contourMaison(lid, b) {
  const m = wallModel(lid); let M = MEMO.get(m);
  if (!M) { try { M = reunion([...roomsOf(lid).filter(r => r.type !== 'exterieur').map(rpts), ...corps(lid).filter(o => o.f).map(o => o.q)]).map(P => lisse(P, .03)) } catch (e) { console.warn('Contour de la maison impossible', e); M = [] } MEMO.set(m, M) }
  for (const [k, c, s] of [[0, b.x0, 1], [0, b.x1, -1], [1, b.y0, 1], [1, b.y1, -1]]) M = M.flatMap(P => coupe(P, k, c, s));
  return M;
}
/** Contours élargis du débord, sauf là où sansDebord(a, b) est vrai. */
function deborde(M, o, sansDebord) {
  const Q = [...M];
  for (const P of M) {
    const n = P.length, E = P.map((a, i) => { const b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return { a, b, u, h: [u[1], -u[0]], d: sansDebord(a, b) ? 0 : o } });
    // angle sortant : les deux bords se rejoignent en pointe
    const coin = (e, f, p, g) => { const x = e.u[0] * f.u[1] - e.u[1] * f.u[0], s = (f.d - e.d * (e.h[0] * f.h[0] + e.h[1] * f.h[1])) / x; return x > .05 && s < 3 * o ? [p[0] + e.h[0] * e.d + e.u[0] * s, p[1] + e.h[1] * e.d + e.u[1] * s] : [p[0] + g.h[0] * g.d, p[1] + g.h[1] * g.d] };
    E.forEach((e, i) => Q.push([e.a, e.b, coin(e, E[(i + 1) % n], e.b, e), coin(E[(i + n - 1) % n], e, e.a, e)]));
  }
  return (o > 0 ? reunion(Q) : M).map(P => lisse(P, .2));
}
/** Le toit d'une maison de contours M, de part et d'autre du faîtage p[k] = bm (pente t, murs à zb, épaisseur th, débord o).
    zw : haut des murs de la maison, d'où partent les murs qui montent jusqu'au toit.
    plus : parties plus basses que le même toit couvre aussi, chacune { M, z } (contours, haut de ses murs) ; la pente continue au-dessus d'elles. */
export function toitSuit({ M, b, k, bm, t, o, zb, th, zw, cut, plus = [] }) {
  const B = M.flat().map(p => p[k]), ridge = zb + th + Math.max(bm - Math.min(...B), Math.max(...B) - bm) * t, H = p => ridge - Math.abs(p[k] - bm) * t, z = p => [...p, H(p)];
  const cote = (p, q) => ['x0', 'x1', 'y0', 'y1'].some(c => { const i = c[0] === 'x' ? 0 : 1; return cut[c] && Math.abs(p[i] - b[c]) < .06 && Math.abs(q[i] - b[c]) < .06 });
  const D = deborde(plus.length ? reunion([...M, ...plus.flatMap(p => p.M)]).map(P => lisse(P, .2)) : M, o, cote), pans = [], murs = [];
  [-1, 1].forEach((s, i) => D.flatMap(P => coupe(P, k, bm, s)).sort((p, q) => polyArea(q) - polyArea(p)).forEach((P, j) => pans.push({ s, li: j ? 2 * j + i : i, P: P.map(z) })));
  const monte = (L, base, cache) => { for (const P of L) P.forEach((p, i) => {
    const q = P[(i + 1) % P.length]; if (cache && M.some(Q => inPoly(Q, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2))) return;
    const w = q[k] - p[k], T = [0, 1], sous = r => Math.max(base, H(r) - th), at = f => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
    // le mur change de pente au faîtage, et s'arrête là où le toit passe sous le haut des murs
    if (Math.abs(w) > 1e-6) for (const v of [0, 1, -1].map(j => bm + j * (ridge - th - base) / t)) { const f = (v - p[k]) / w; if (f > 1e-4 && f < 1 - 1e-4) T.push(f) }
    const haut = T.sort((a, c) => a - c).map(f => { const r = at(f); return [...r, sous(r)] });
    const bas = r => r[2] < base + 1e-6; if (!haut.some(r => r[2] > base + .01)) return;
    while (bas(haut[0]) && bas(haut[1])) haut.shift(); while (bas(haut.at(-1)) && bas(haut.at(-2))) haut.pop();
    const pied = [haut[0], haut.at(-1)].map(r => [r[0], r[1], base]);
    murs.push([...pied, ...haut.filter((r, j) => (j && j < haut.length - 1) || !bas(r)).reverse()]);
  }) };
  monte(M, zw ?? zb); for (const p of plus) { monte(p.M, p.z, 1); p.bas = Math.min(...p.M.flat().map(q => H(q) - th)) }
  const X = D.flat(), E = [0, 1].map(j => X.map(p => p[j])), box = { x0: Math.min(...E[0]), x1: Math.max(...E[0]), y0: Math.min(...E[1]), y1: Math.max(...E[1]) };
  return { pans, murs, ridge, H, box };
}
/** Bords bas d'un pan (là où l'eau tombe) : [[p, q]], dans l'ordre du contour. */
export const basPan = pn => pn.P.map((p, i) => [p, pn.P[(i + 1) % pn.P.length]]).filter(([p, q]) => Math.abs(q[2] - p[2]) < .01 && Math.hypot(q[0] - p[0], q[1] - p[1]) > .05 && inPoly(pn.P, (p[0] + q[0]) / 2 + pn.D[0] * .01, (p[1] + q[1]) / 2 + pn.D[1] * .01));
/** Place du faîtage pour une maison de contours M : au milieu de la profondeur la plus courante. */
export function milieuCourant(M, k) {
  const n = {}, A = M.flat().map(p => p[1 - k]), a0 = Math.min(...A), a1 = Math.max(...A);
  for (let i = 0; i < 200; i++) {
    const a = a0 + (a1 - a0) * (i + .5) / 200, X = [];
    for (const P of M) P.forEach((p, j) => { const q = P[(j + 1) % P.length]; if (p[1 - k] > a !== q[1 - k] > a) X.push(p[k] + (q[k] - p[k]) * (a - p[1 - k]) / (q[1 - k] - p[1 - k])) });
    if (X.length) { const c = (Math.min(...X) + Math.max(...X)) / 2, z = n[Math.round(c * 20)] ||= { c, n: 0 }; z.n++ }
  }
  return Object.values(n).sort((x, y) => y.n - x.n)[0]?.c;
}
