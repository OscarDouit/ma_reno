// @ts-nocheck
/* Alignement des éléments déplacés (portes, fenêtres, escaliers, poteaux, poutres) sur les repères du Mètre
   et les bouts des cotes : par le centre ou par un bord, axe par axe. Pendant le glisser, V.algn garde la ligne
   d'alignement trouvée pour la dessiner. */
import { show } from './display';
import { C } from './state';
import { V } from './vars';

/** Abscisses et ordonnées des repères (lignes horizontales / verticales, points) et des bouts des cotes du niveau. */
export function alignTargets(lid) {
  const l = C.levels[lid] || {}, xs = [], ys = [];
  if (show('reperes')) for (const g of Array.isArray(l.guides) ? l.guides : []) {
    if (g.k === 'p') { xs.push(g.p[0]); ys.push(g.p[1]) }
    else if (Math.abs(g.u[0]) < 1e-6) xs.push(g.p[0]); else if (Math.abs(g.u[1]) < 1e-6) ys.push(g.p[1]);
  }
  if (show('cotes')) for (const d of Array.isArray(l.dims) ? l.dims : []) { xs.push(d.a[0], d.b[0]); ys.push(d.a[1], d.b[1]) }
  return { xs, ys };
}
/** Plus petit décalage qui pose une des positions (bord, centre…) sur une cible, sous la tolérance : { d, t } ou null. */
export function alignShift(pos, targets, tol) {
  let best = null;
  for (const p of pos) for (const t of targets) { const d = t - p; if (Math.abs(d) < tol && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, t } }
  return best;
}
/** Aligne une emprise [x0, x1] × [y0, y1] : renvoie le décalage { dx, dy } et note les lignes trouvées. */
export function alignBox(lid, x0, x1, y0, y1, tol, ax = 'xy') {
  const T = alignTargets(lid), sx = ax.includes('x') ? alignShift([x0, (x0 + x1) / 2, x1], T.xs, tol) : null, sy = ax.includes('y') ? alignShift([y0, (y0 + y1) / 2, y1], T.ys, tol) : null;
  V.algn = sx || sy ? { x: sx ? sx.t : null, y: sy ? sy.t : null } : null;
  return { dx: sx ? sx.d : 0, dy: sy ? sy.d : 0 };
}
/** Lignes d'alignement pendant un déplacement. */
export function alignSvg(u, vb) {
  const a = V.drag && V.algn; if (!a) return '';
  const [x0, y0, w, h] = vb, c = 'var(--acc)', st = `stroke="${c}" stroke-width="${1.4 * u}" stroke-dasharray="${5 * u} ${4 * u}" pointer-events="none"`;
  return (a.x != null ? `<line x1="${a.x}" y1="${y0}" x2="${a.x}" y2="${y0 + h}" ${st}/>` : '') + (a.y != null ? `<line x1="${x0}" y1="${a.y}" x2="${x0 + w}" y2="${a.y}" ${st}/>` : '');
}
