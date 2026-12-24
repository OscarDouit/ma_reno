// @ts-nocheck
/* Place libre entre les murs, lue sur leur épaisseur réelle, quel que soit le mur : côté de pièce, façade ou mur tracé seul.
   Sert aux marges à gauche et à droite d'une porte ou d'une fenêtre, et aux cotes affichées pendant un déplacement.
   Chargé avec le menu du plan, pas au démarrage : openings.ts et plan.ts y accèdent par V.entre. */
import { stairOf } from './items';
import { C, r3 } from './state';
import { freeShift, opBand, wallEnds, wallModel } from './thick';
import { WT, wallUnder, wallsOf } from './walls';
import { V } from './vars';

const bande = (a, b, t, [x, y] = [0, 0], p = 0, q = 0) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], h = t / 2, P = (e, k, z) => [e[0] + x + u[0] * k - u[1] * z, e[1] + y + u[1] * k + u[0] * z];
  return [P(a, -p, -h), P(b, q, -h), P(b, q, h), P(a, -p, h)];
};
const ep = w => Math.max(+w.t || WT[w.k]?.t || .07, .02);
/** Contours pleins des murs du niveau. `sauf` : mur qu'on est en train de déplacer. */
function corps(lid, sauf) {
  const m = wallModel(lid);
  return [...m.fac.filter(f => f.q).map(f => f.q), ...m.inner.map(s => bande(s.a, s.b, s.t, s.sh)),
    ...wallsOf(lid).filter(w => w.id !== sauf && !m.onFac.has(w.id)).map(w => { const s = freeShift(w), [p, q] = wallEnds(w, s); return bande(w.a, w.b, ep(w), s || undefined, p.x, q.x) })];
}
/** Morceaux de murs rencontrés le long d'une ligne horizontale (dir h) ou verticale, à la hauteur v. */
function coupes(P, dir, v) {
  const k = dir === 'h' ? 0 : 1, out = [];
  for (const Q of P) {
    let lo = 1e9, hi = -1e9;
    for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], p = a[1 - k] - v, q = b[1 - k] - v; if (p > 0 === q > 0) continue; const x = a[k] + (b[k] - a[k]) * p / (p - q); lo = Math.min(lo, x); hi = Math.max(hi, x) }
    if (hi - lo > .005) out.push([lo, hi]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}
/** Portion libre du mur d'une ouverture, vue du côté n (1 : dessous ou droite du plan, -1 : dessus ou gauche) :
    { a0, a1 } et m0, m1 : vrai si un autre mur l'arrête de ce côté, faux si c'est le bout du mur. null hors d'un mur. */
export function portion(o, n) {
  const h = o.dir === 'h', c = h ? o.x : o.y, B = opBand(o), w = !B && wallUnder(o), T = B ? B.T : w ? ep(w) : wallModel(o.lvl).T.int, q = B ? B.o : o, v = (h ? q.y : q.x) + n * T / 2, P = corps(o.lvl);
  let a0 = c, a1 = c, m0 = false, m1 = false;
  // jusqu'où va ce mur : ses morceaux et ceux des murs qui le prolongent, bout à bout
  const M = coupes(P, o.dir, v - n * .01); if (!M.some(s => s[0] <= c + .02 && s[1] >= c - .02)) return null;
  for (let i = 0; i < M.length; i++) for (const s of M) if (s[0] <= a1 + .02 && s[1] >= a0 - .02) { a0 = Math.min(a0, s[0]); a1 = Math.max(a1, s[1]) }
  for (const s of coupes(P, o.dir, v + n * .005)) if (s[1] <= c && s[1] >= a0 - .02) { a0 = Math.max(a0, s[1]); m0 = true } else if (s[0] >= c && s[0] <= a1 + .02) { a1 = Math.min(a1, s[0]); m1 = true }
  return { a0: r3(a0), a1: r3(a1), m0, m1, n, f: Math.abs(v - (h ? o.y : o.x)) };
}
/** Les deux vues d'une ouverture dont le mur ne borde aucune pièce : d'abord celle qu'encadrent deux murs, puis la plus courte. */
export const vues = o => [1, -1].map(n => portion(o, n)).filter(Boolean).sort((p, q) => q.m0 + q.m1 - p.m0 - p.m1 || p.a1 - p.a0 - (q.a1 - q.a0));

/** Distances d'un élément posé au sol (boîte x0, y0, x1, y1) aux murs qui l'entourent : [{ dir, v, a0, a1 }]. */
export function autour(lid, b, axes = 'hv', sauf) {
  const P = corps(lid, sauf), out = [];
  for (const dir of axes) {
    const h = dir === 'h', v = h ? (b.y0 + b.y1) / 2 : (b.x0 + b.x1) / 2, [e0, e1] = h ? [b.x0, b.x1] : [b.y0, b.y1], S = coupes(P, dir, v);
    if (S.some(s => s[0] < e0 + .005 && s[1] > e1 - .005)) continue; // dans l'épaisseur d'un mur
    const g = Math.max(-1e9, ...S.filter(s => s[1] <= e0 + .02).map(s => s[1])), d = Math.min(1e9, ...S.filter(s => s[0] >= e1 - .02).map(s => s[0]));
    if (g > -1e9) out.push({ dir, v, a0: g, a1: e0 }); if (d < 1e9) out.push({ dir, v, a0: e1, a1: d });
  }
  return out;
}
/** Cotes de l'élément qu'on fait glisser : escalier, poteau, poutre, équipement ou mur tracé. */
export function autourDuGeste(d, lid) {
  if (!d || !d.moved) return [];
  if (d.mode === 'dmove') { const r = d.r, w = r.wd, q = { n: [0, .1], s: [0, -.1], w: [.1, 0], e: [-.1, 0] }[w] || [0, 0], x = r.x + q[0], y = r.y + q[1]; return autour(lid, { x0: x, x1: x, y0: y, y1: y }, w === 'n' || w === 's' ? 'h' : w ? 'v' : 'hv') }
  const w = d.mode === 'wmove' ? d.ws[d.id] : d.mode === 'imove' ? d.r : null; if (!w) return [];
  if (w.kind === 'poteau') { const c = (+w.c || .2) / 2; return autour(lid, { x0: w.x - c, x1: w.x + c, y0: w.y - c, y1: w.y + c }) }
  if (!w.a) return autour(lid, stairOf(w));
  const h = Math.abs(w.a[1] - w.b[1]) < .02, v = Math.abs(w.a[0] - w.b[0]) < .02, e = C.walls[w.id] ? ep(w) / 2 : 0;
  if (!h && !v) return [];
  return autour(lid, { x0: Math.min(w.a[0], w.b[0]) - (v ? e : 0), x1: Math.max(w.a[0], w.b[0]) + (v ? e : 0), y0: Math.min(w.a[1], w.b[1]) - (h ? e : 0), y1: Math.max(w.a[1], w.b[1]) + (h ? e : 0) }, 'hv', d.mode === 'wmove' ? w.id : undefined);
}
V.entre = { portion, vues, autourDuGeste };
