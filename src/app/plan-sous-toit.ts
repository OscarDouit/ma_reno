// @ts-nocheck
/* Le plan dessiné sous le plan de toiture : les vrais murs de tous les niveaux hors sol, vus du dessus, pour y caler les pans.
   Chaque niveau cache ce qu'il couvre du niveau d'en dessous : une extension sans étage reste donc visible.
   Le toit pose sur les murs du dernier étage : les combles, qui sont dans le toit, ne les cachent pas (simple contour en tirets).
   Le plan importé (image de fond) n'y paraît jamais. */
import { esc, roomsOf, rpts } from './state';
import { corps, wallUnder, wallsSvg } from './walls';
import { bodySvg, netPts, opBand } from './thick';
import { opSvg, opens } from './openings';
import { inPoly, labelPt } from './geom';
import { atticH } from './roof';
import { aboveLv } from './site';
import { show } from './display';

const chemin = L => L.map(P => 'M' + P.map(p => p.join(' ')).join('L') + 'Z').join('');
/** Niveaux qui portent le toit, et combles. */
const niveaux = () => { const L = aboveLv().filter(l => roomsOf(l.id).length || corps(l.id).length), P = L.filter(l => atticH(l) == null); return P.length ? { P, A: L.filter(l => !P.includes(l)) } : { P: L, A: [] } };
const tirets = (r, u) => `<path d="${chemin([rpts(r)])}" fill="none" stroke="#16171b" stroke-opacity=".5" stroke-width="${1.5 * u}" stroke-dasharray="${6 * u} ${4 * u}"/>`;
const dedans = lid => roomsOf(lid).filter(r => r.type !== 'exterieur');
/** Ce qu'un niveau couvre, vu du dessus : ses pièces et ses murs. */
const couvre = lid => [...dedans(lid).map(r => rpts(r)), ...corps(lid).map(o => o.q)];

/** Niveaux hors sol du bas vers le haut, dessinés comme sur le plan (u : mètres par pixel). */
export function planSousToit(u) {
  let o = ''; const { P: N, A } = niveaux();
  N.forEach((l, i) => {
    const rs = roomsOf(l.id);
    o += rs.filter(r => r.type === 'exterieur' && !i).map(r => tirets(r, u)).join('');
    o += couvre(l.id).map(P => `<path d="${chemin([P])}" fill="#fff" stroke="#fff" stroke-width="${u}"/>`).join('') + bodySvg(l.id, u) + wallsSvg(l.id, u, true);
    for (const q of opens(l.id)) { const b = opBand(q), w = !b && wallUnder(q), T = Math.max(.1, 5 * u); o += b ? opSvg(b.o, u, b.T, '') : opSvg(q, u, w ? Math.max(T, (+w.t || .07) + 2 * u) : T, '') }
  });
  o += A.flatMap(l => dedans(l.id)).map(r => tirets(r, u)).join('');
  return `<g data-soustoit="1" pointer-events="none">${o.replace(/data-(op|open)="[^"]*"/g, '')}</g>`;
}
/** Noms des pièces, par-dessus les pans : ceux qu'aucun niveau au-dessus ne couvre. */
export function nomsSousToit(u) {
  let o = '';
  if (show('noms')) niveaux().P.forEach((l, i, L) => { for (const r of dedans(l.id)) if (r.n) {
    const P = netPts(r), [x, y] = labelPt(P), f = Math.max(9 * u, Math.min(13 * u, .36)), X = P.map(p => p[0]);
    if (r.n.length * f * .56 < Math.max(...X) - Math.min(...X) && !L.slice(i + 1).some(k => couvre(k.id).some(Q => inPoly(Q, x, y)))) o += `<text x="${x}" y="${y + f * .35}" text-anchor="middle" font-size="${f}" font-weight="600" fill="#16171b" stroke="#fff" stroke-opacity=".8" stroke-width="${3 * u}" paint-order="stroke">${esc(r.n)}</text>`;
  } });
  return `<g data-nomstoit="1" pointer-events="none">${o}</g>`;
}
/** Contours des murs visibles du dessus : le Mètre s'y accroche. */
export function mursSousToit() {
  const L = niveaux().P, C = L.map(l => couvre(l.id));
  return L.flatMap((l, i) => corps(l.id).map(o => o.q).filter(q => !q.every(p => C.slice(i + 1).some(k => k.some(Q => inPoly(Q, p[0], p[1]))))));
}
/** Lignes où un pan se cale : façades et murs tracés des niveaux hors sol. */
export const coinsSousToit = () => niveaux().P.flatMap(l => corps(l.id).filter(o => o.f || o.w).flatMap(o => o.w ? o.q : [o.q[2], o.q[3]]));
