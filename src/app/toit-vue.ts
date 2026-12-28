// @ts-nocheck
/* Dessins de la toiture : les toits sur le plan (une couleur et un numéro chacun) et la coupe cotée du panneau.
   Chargé avec panneau-toit.ts. */
import { S, esc, roomsOf } from './state';
import { panAt, roofWins, winCorners, zOn } from './roof';
import { inPoly, labelPt, orient, polyArea, segDist } from './geom';
import { netPts } from './thick';
import { aboveLv } from './site';
import { arrows, etat } from './roofui';
import { basPan } from './toit-contour';
import { coul, fz, num, parties, toit1, toitDe, toits, virg, voisins } from './toit-parties';

const path = P => 'M' + P.map(p => p[0] + ' ' + p[1]).join('L') + 'Z';
/** Morceau de Q du côté où f est positif. */
const demi = (Q, f) => { const o = []; Q.forEach((a, i) => { const b = Q[(i + 1) % Q.length], u = f(a), v = f(b); if (u >= 0) o.push(a); if ((u > 0 && v < 0) || (u < 0 && v > 0)) { const s = u / (u - v); o.push([a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s]) } }); return o };
const convexe = P => { const n = P.length; let s = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], c = P[(i + 2) % n], x = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); if (Math.abs(x) < 1e-7) continue; if (s && Math.sign(x) !== s) return false; s = Math.sign(x) } return true };
/** Ce qu'un pan q cache du pan p (vu du dessus) : là où il passe au-dessus. */
function cache(p, q) {
  let A = p.P.map(v => [v[0], v[1]]), B = q.P.map(v => [v[0], v[1]]); if (!convexe(B)) { if (!convexe(A)) return null; [A, B] = [B, A] }
  B = orient(B); let Q = A; for (let i = 0; i < B.length && Q.length > 2; i++) { const a = B[i], b = B[(i + 1) % B.length]; Q = demi(Q, c => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) }
  if (Q.length < 3) return null; Q = demi(Q, c => zOn(q, ...c) - zOn(p, ...c) - .002); return Q.length > 2 && polyArea(Q) > .02 ? Q : null;
}
let places = [];
/** Les toits, chacun à sa couleur ; un toit ouvert dans la liste estompe les autres. `eg` : la rubrique des parties est ouverte. */
export function dessus(G, u, eg) {
  const { SELS, SEL } = etat(), W = roofWins(), act = SELS || (SEL && (W.find(w => w.id === SEL)?.r || 'main')) || null; let d = '', o = '', fl = ''; places = [];
  const nom = aboveLv().flatMap(l => roomsOf(l.id)).filter(r => r.n && r.type !== 'exterieur').map(r => labelPt(netPts(r))), fen = W.map(w => winCorners(G, w)).filter(Boolean).map(c => [(c[0][0] + c[2][0]) / 2, (c[0][1] + c[2][1]) / 2]);
  for (const { r, G: g } of G.parts.slice().sort((a, b) => a.G.zb - b.G.zb)) {
    const c = coul(r), on = !act || act === r; o += `<g data-toitc="${esc(r)}">`;
    g.pans.forEach(pn => {
      const H = G.pans.filter(q => q.r !== r).map(q => cache(pn, q)).filter(Boolean), id = `tm${pn.i}`;
      if (H.length) d += `<mask id="${id}" maskUnits="userSpaceOnUse" x="${G.box.x0 - 1}" y="${G.box.y0 - 1}" width="${G.box.x1 - G.box.x0 + 2}" height="${G.box.y1 - G.box.y0 + 2}"><rect x="${G.box.x0 - 1}" y="${G.box.y0 - 1}" width="100%" height="100%" fill="#fff"/>${H.map(q => `<path d="${path(q)}" fill="#000"/>`).join('')}</mask>`;
      o += `<g${H.length ? ` mask="url(#${id})"` : ''}><path d="${path(pn.P)}" fill="${c}" fill-opacity="${on ? .28 : .08}" stroke="${c}" stroke-opacity="${on ? 1 : .45}" stroke-width="${(on ? 2.4 : 1.4) * u}" stroke-linejoin="round"/></g>`;
      // le creux entre deux toits qui se croisent
      for (const q of H) o += `<path d="${path(q)}" fill="none" stroke="${c}" stroke-opacity="${on ? .55 : .25}" stroke-width="${1.2 * u}" stroke-dasharray="${5 * u} ${4 * u}"/>`;
      const vu = (x, y) => inPoly(pn.P, x, y) && panAt(G, x, y) === pn, bord = p => Math.min(...pn.P.map((a, i) => segDist(p, a, pn.P[(i + 1) % pn.P.length]))), c0 = labelPt(pn.P), B = [0, 1].map(k => [Math.min(...pn.P.map(p => p[k])), Math.max(...pn.P.map(p => p[k]))]);
      const pts = []; for (let i = 1; i < 14; i++) for (let j = 1; j < 14; j++) { const p = [B[0][0] + (B[0][1] - B[0][0]) * i / 14, B[1][0] + (B[1][1] - B[1][0]) * j / 14]; if (vu(...p)) pts.push(p) }
      const loin = L => pts.map(p => ({ p, d: Math.min(bord(p), 2 * 22 * u, ...L.map(q => Math.hypot(p[0] - q[0], p[1] - q[1]) * .6)) })).sort((a, b) => Math.abs(b.d - a.d) > 2 * u ? b.d - a.d : Math.hypot(a.p[0] - c0[0], a.p[1] - c0[1]) - Math.hypot(b.p[0] - c0[0], b.p[1] - c0[1]))[0]?.p;
      if (pn.deg && on && !eg) { pn.at = vu(...c0) ? c0 : loin(fen.concat(nom)); if (pn.at) fl += arrows({ pans: [pn] }, 6.7 * u, c, Math.max(13 * u, .26), ` font-weight="700" paint-order="stroke" stroke="#fff" stroke-opacity=".9" stroke-width="${3.5 * u}"`) }
      const p = loin([...nom, ...fen, ...(pn.at ? [pn.at] : [])]), a = polyArea(pn.P) * (H.length ? .7 : 1), z = places.find(x => x.r === r); if (p && (!z || a > z.a * 1.02)) { z ? Object.assign(z, { p, a }) : places.push({ r, p, a, on }) }
    });
    o += '</g>';
  }
  return `<g pointer-events="none">${d ? `<defs>${d}</defs>` : ''}${o}${fl}</g>`;
}
/** Numéros des toits, par-dessus tout le reste ; quand on règle les parties, leurs noms et celles qui n'ont pas de toit. */
export function numeros(u, eg) {
  let o = ''; const r = 12.5 * u, P = parties(), T1 = toit1(P);
  for (const p of P) { if (toitDe(p, T1)) continue; const { x0, x1, y0, y1 } = p.b; o += `<rect data-sanstoit="${esc(p.k)}" x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="#b42318" fill-opacity=".14" stroke="#b42318" stroke-width="${2 * u}" stroke-dasharray="${6 * u} ${4 * u}"/><text x="${(x0 + x1) / 2}" y="${(y0 + y1) / 2 + 22 * u}" font-size="${13 * u}" font-weight="700" text-anchor="middle" fill="#b42318" paint-order="stroke" stroke="#fff" stroke-width="${4 * u}">sans toit</text>` }
  if (eg) for (const p of P.slice(1)) o += `<rect x="${p.b.x0}" y="${p.b.y0}" width="${p.b.x1 - p.b.x0}" height="${p.b.y1 - p.b.y0}" fill="none" stroke="#16171b" stroke-opacity=".6" stroke-width="${1.5 * u}" stroke-dasharray="${3 * u} ${3 * u}"/>`;
  for (const { r: id, p: [x, y], on } of places) o += `<g data-numtoit="${num(id)}" opacity="${on ? 1 : .5}"><circle cx="${x}" cy="${y}" r="${r}" fill="#ff5b1f" stroke="#fff" stroke-width="${2 * u}"/><text x="${x}" y="${y + 5.2 * u}" font-size="${15 * u}" font-weight="800" text-anchor="middle" fill="#16171b">${num(id)}</text></g>`;
  return `<g pointer-events="none">${o}</g>`;
}

// ------------------------------------------------------------------ coupe cotée
/** Coupe d'un toit en travers du faîtage ; la mesure `foc` ressort. */
export function profil(s, G, foc = '', val) {
  const g = G?.parts.find(p => p.r === s.id)?.G; if (!g) return '';
  const k = g.along ? 1 : 0, c = coul(s.id), cot = g.pans.filter(p => Math.abs(p.D[k]) > .5), un = s.type === '1p', plat = s.type === 'plat';
  // murs : bords du contour (toit qui suit la maison) ou du rectangle
  let b0 = g.B[0], b1 = g.B[1], pts;
  if (plat) pts = [[b0, g.ridge], [b1, g.ridge]];
  else {
    pts = cot.flatMap(p => { const z = p.P.map(q => [q[k], q[2]]).sort((a, b) => a[1] - b[1]); return [z[0], z.at(-1)] }).sort((a, b) => a[0] - b[0]);
    if (g.suit) { const L = cot.flatMap(p => basPan(p).map(([q]) => q[k])); b0 = Math.min(...L) + g.o; b1 = Math.max(...L) - g.o }
  }
  const e0 = pts[0][0], e1 = pts.at(-1)[0], top = Math.max(...pts.map(p => p[1]), 3), bas0 = Math.min(0, ...pts.map(p => p[1])), z = v => { for (let i = 1; i < pts.length; i++) if (v <= pts[i][0] + 1e-6 && pts[i][0] > pts[i - 1][0]) { const [a, p] = pts[i - 1], [b, q] = pts[i]; return p + (q - p) * (v - a) / (b - a) } return pts.at(-1)[1] };
  const ech = Math.min(136 / (top - bas0), 215 / (e1 - e0)), ox = 200 - (e0 + e1) / 2 * ech, X = v => +(ox + v * ech).toFixed(1), Y = v => +(168 - (v - bas0) * ech).toFixed(1), th = plat ? 0 : g.th, noir = 'var(--ink)', gris = 'var(--mute)';
  const T = (cle, x, y, t, a) => `<text x="${x}" y="${y}" font-size="13" font-weight="${foc === cle ? 800 : 600}" fill="${foc === cle ? noir : gris}" text-anchor="${a}">${t}</text>`;
  const D = (cle, x, y0, y1, t, tx, ty, a) => `<path d="M${x} ${y0}V${y1}M${x - 4} ${y0}h8M${x - 4} ${y1}h8" stroke="${foc === cle ? 'var(--acc)' : gris}" stroke-width="${foc === cle ? 3 : 1.3}"/>` + T(cle, tx, ty, t, a);
  // côté du bas du toit (le plus loin du faîtage), l'autre pour le haut
  const dr = un ? pts[0][1] > pts.at(-1)[1] : plat ? true : b1 - g.bm >= g.bm - b0 - 1e-6, sg = dr ? 1 : -1, ub = dr ? b1 : b0, ue = dr ? e1 : e0, xb = X(ue) + sg * 14, xf = un ? (dr ? b0 : b1) : g.bm, xh = X(dr ? e0 : e1) - sg * 14;
  let o = '';
  // mur plus haut contre lequel il s'appuie
  for (const v of voisins(s, G)) if (v.t === 'contre') { const m = [v.s[(k ? 'y' : 'x') + 0], v.s[(k ? 'y' : 'x') + 1]], g0 = Math.abs(m[1] - b0) < .5, d0 = Math.abs(m[0] - b1) < .5; if (g0 || d0) o += `<rect x="${g0 ? X(b0) - 22 : X(b1)}" y="6" width="22" height="162" fill="var(--mute)" fill-opacity=".28"/>` }
  const mur = v => Y(Math.max(bas0, z(v) - th));
  o += `<path d="M8 168H392" stroke="${gris}" stroke-width="2.5"/><path d="M${X(b0)} 168V${mur(b0)}${!un && !plat ? `L${X(g.bm)} ${mur(g.bm)}` : ''}L${X(b1)} ${mur(b1)}V168Z" fill="var(--soft)" stroke="${gris}" stroke-width="1.5"/><path d="M${pts.map(p => X(p[0]) + ' ' + Y(p[1])).join('L')}" fill="none" stroke="${c}" stroke-width="6" stroke-linejoin="round"/>`;
  o += D('zb', xb, 168, Y(g.zb), 'bas ' + fz(g.zb), xb + sg * 7, Math.min(164, 172 - (168 - Y(g.zb)) / 2), dr ? 'start' : 'end');
  if (!plat) {
    o += D('haut', xh, 168, Y(val.haut), 'haut ' + fz(val.haut), xh - sg * 7, Math.max(16, Y(val.haut) + 4), dr ? 'end' : 'start') + `<path d="M${xh} ${Y(val.haut)}H${X(xf)}" stroke="${foc === 'haut' ? 'var(--acc)' : gris}" stroke-dasharray="3 3"/>`;
    const m = (xf + ub) / 2; o += T('pente', X(m) + sg * 10, Y(z(m)) - 13, `pente ${virg(s.pente)}°`, dr ? 'start' : 'end');
    if (foc === 'rid' && s.type === '2p') o += `<path d="M${X(g.bm)} 6V168" stroke="var(--acc)" stroke-width="2" stroke-dasharray="6 4"/>`;
  }
  if (foc === 'deb' && g.o > 0) { const y = Y(z(ue)) + 13; o += `<path d="M${X(ub)} ${y}H${X(ue)}M${X(ub)} ${y - 5}v10M${X(ue)} ${y - 5}v10" stroke="var(--acc)" stroke-width="3"/>` + T('deb', X(ub) - sg * 6, y + 5, 'débord ' + fz(g.o), dr ? 'end' : 'start') }
  return `<svg viewBox="0 0 400 180" role="img" aria-label="Coupe du toit avec ses mesures">${o}</svg>`;
}
