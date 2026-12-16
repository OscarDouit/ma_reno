// @ts-nocheck
/* Plan imprimable (PDF vectoriel) dans les usages d'un plan d'architecte :
   - format ISO (A3 ou A4 paysage), cadre avec marge de reliure à gauche (ISO 5457) ;
   - échelle normalisée commune à toutes les planches (1:50, 1:100 ou 1:200) ;
   - murs porteurs hachurés, cloisons pochées, ouvertures avec sens d'ouverture ;
   - chaînes de cotes extérieures (détail + hors-tout), cotes intérieures des pièces, en mètres ;
   - nom, surface et hauteur sous plafond de chaque pièce, tableau des surfaces ;
   - poutres en pointillés (au-dessus du plan de coupe), poteaux, escaliers avec flèche de montée ;
   - flèche du Nord, échelle graphique, légende et cartouche (projet, maître d'ouvrage, titre,
     phase, échelle, format, date, indice, numéro de planche). */
import { C, S, esc, elevs, levels, roomsOf, meta, rpts, rArea, rlabel, isPoly, rroom } from './state';
import { TYPES } from './ref';
import { WT, wallsOf, wallUnder } from './walls';
import { OK, opSvg, opens } from './openings';
import { isStair, itemsOf, lvlBelow, stairOf } from './items';
import { beamLen, beamW, isStruct, structName } from './struct';
import { commit, put, toast } from './save';
import { back } from './panels';
import { hsp, houseSurf, levelSurf, lowH, roomSurf, tallBand } from './surfaces';
import { alt, cutDef, cutMarkSvg, elevation, marksSvg, roofModel, section, sideName } from './elev';
import { bodySvg, netArea, netPts, opBand, wallModel, wallShift } from './thick';

export const FMT = { A3: { w: 420, h: 297, col: 108, cart: 64 }, A4: { w: 297, h: 210, col: 84, cart: 56 } };
export const PHASES = { projet: 'Projet', existant: 'État existant', travaux: 'Plan de travaux' };
const SCALES = [50, 100, 200];
const FONT = 'Helvetica, Arial, sans-serif';

/** Réglages d'impression gardés avec la maison. */
export const popt = () => ({ fmt: 'A3', phase: 'projet', ind: 'A', mo: '', addr: '', north: 0, inner: true, lv: null, elev: true, sect: true, cutDir: 'auto', cutAt: '', ...(meta().print || {}) });

// ------------------------------------------------------------------ outils
const n2 = v => (Math.round(v * 100) / 100).toFixed(2).replace('.', ',');
const up = s => String(s || '').toLocaleUpperCase('fr-FR');
const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${o.fs || 2.5}"${o.b ? ' font-weight="bold"' : ''}${o.it ? ' font-style="italic"' : ''} fill="${o.c || '#000'}"${o.a ? ` text-anchor="${o.a}"` : ''}${o.tr ? ` transform="${o.tr}"` : ''}>${esc(s)}</text>`;
const Ln = (x1, y1, x2, y2, w, o = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#000" stroke-width="${w}"${o}/>`;
const Rc = (x, y, w, h, sw, fill = 'none', o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${sw ? '#000' : 'none'}"${sw ? ` stroke-width="${sw}"` : ''}${o}/>`;
const poly = (P, o) => `<path d="M${P.map(p => p.join(' ')).join('L')}Z" ${o}/>`;
const ptsBox = P => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of P) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) } return { x0, y0, x1, y1 } };

/** Emprise de tout ce qui est dessiné sur un niveau (en mètres). */
function extent(lid) {
  const P = [];
  for (const r of roomsOf(lid)) P.push(...rpts(r));
  P.push(...wallModel(lid).outer);
  for (const w of wallsOf(lid)) P.push(w.a, w.b);
  for (const s of itemsOf(lid)) { if (isStair(s)) { const g = stairOf(s); P.push([g.x0, g.y0], [g.x1, g.y1]) } else if (s.kind === 'poutre') P.push(s.a, s.b); else P.push([s.x, s.y]) }
  return P.length ? ptsBox(P) : null;
}
/** Emprise du bâti (pièces intérieures et murs) : c'est elle que cotent les chaînes extérieures. */
function built(lid) {
  const P = [...wallModel(lid).outer];
  for (const r of roomsOf(lid)) if (r.type !== 'exterieur') P.push(...rpts(r));
  for (const w of wallsOf(lid)) P.push(w.a, w.b);
  return P.length ? ptsBox(P) : null;
}
/** Zone de dessin d'une planche (en mm), hors colonne de droite et réserve des cotes. */
function area(F) {
  const x0 = 20, y0 = 10, x1 = F.w - 10, y1 = F.h - 10, cx = x1 - F.col;
  return { x0: x0 + 24, y0: y0 + 22, x1: cx - 22, y1: y1 - 30 };
}
/** Plus grande échelle normalisée où tous les niveaux tiennent. */
export function pickScale(lids, F) {
  const A = area(F), W = A.x1 - A.x0, H = A.y1 - A.y0;
  let need = 0;
  for (const id of lids) { const e = extent(id); if (e) need = Math.max(need, (e.x1 - e.x0) / W, (e.y1 - e.y0) / H) }
  for (const s of SCALES) if (need * 1000 / s <= 1) return s;
  return Math.ceil(need * 1000 / 100) * 100;
}

// ------------------------------------------------------------------ cotes
/** Chaîne de cotes. vals : positions le long de l'axe (m), dir 'h' (cotes horizontales, ligne en y=at) ou 'v'.
    from : position du bâti d'où partent les lignes d'attache. k : mm par m. */
function chain(vals, dir, at, from, k, fs = 2, ext = true) {
  const q = 1 / k, xs = [...new Set(vals.map(v => Math.round(v * 100) / 100))].sort((a, b) => a - b);
  if (xs.length < 2) return '';
  const side = Math.sign(at - from) || -1, P = (t, n) => dir === 'h' ? [t, n] : [n, t];
  let o = '';
  const L = (a, b, w) => { const [x1, y1] = P(a[0], a[1]), [x2, y2] = P(b[0], b[1]); return Ln(x1, y1, x2, y2, w) };
  o += L([xs[0] - 2 * q, at], [xs[xs.length - 1] + 2 * q, at], .18 * q);
  for (const x of xs) {
    if (ext) o += L([x, from + side * 2 * q], [x, at + side * 1.5 * q], .13 * q);
    const t = 1.3 * q; o += L([x - t, at + t * (dir === 'h' ? 1 : -1)], [x + t, at - t * (dir === 'h' ? 1 : -1)], .4 * q); // trait oblique
  }
  for (let i = 1; i < xs.length; i++) {
    const a = xs[i - 1], b = xs[i], m = (a + b) / 2, s = n2(b - a), room = (b - a) * k > s.length * fs * .55 + 1.5;
    const n = at - (room ? .9 : 3.2 + (i % 2) * 2.4) * q * (dir === 'h' ? 1 : 1);
    const [x, y] = P(m, n);
    o += dir === 'h' ? T(x, y, s, { fs: fs * q, a: 'middle' }) : T(0, 0, s, { fs: fs * q, a: 'middle', tr: `translate(${x} ${y}) rotate(-90)` });
  }
  return o;
}
/** Valeurs d'une façade : sommets et tableaux des baies proches du bord du bâti. */
function facade(lid, B, side) {
  const tol = .06, h = side === 'n' || side === 's', edge = { n: B.y0, s: B.y1, w: B.x0, e: B.x1 }[side], v = [], m = wallModel(lid), deep = m.T.ext + .35;
  for (const p of m.outer) if (Math.abs((h ? p[1] : p[0]) - edge) < tol) v.push(h ? p[0] : p[1]);
  for (const w of wallsOf(lid)) for (const p of [w.a, w.b]) if (Math.abs((h ? p[1] : p[0]) - edge) < tol + .2) v.push(h ? p[0] : p[1]);
  for (const o of opens(lid)) if ((o.dir === 'h') === h && Math.abs((h ? o.y : o.x) - edge) < deep) { const c = h ? o.x : o.y, w = +o.w || .8; v.push(c - w / 2, c + w / 2) }
  return v;
}

// ------------------------------------------------------------------ dessin d'un niveau (en mètres)
function hatchRect(a, b, t, q) {
  // hachures à 45° dans le rectangle du mur (repère local : le long du mur, en travers)
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-3) return '';
  const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, nx = -uy, ny = ux, step = 1.4 * q, h = t / 2;
  const P = (s, n) => `${a[0] + ux * s + nx * n} ${a[1] + uy * s + ny * n}`;
  let d = '';
  for (let c = -t; c < L + t; c += step) {
    // droite s = c + n, n de -h à h, bornée à 0..L
    let n0 = -h, n1 = h, s0 = c + n0, s1 = c + n1;
    if (s0 < 0) { n0 -= s0; s0 = 0 } if (s1 > L) { n1 -= s1 - L; s1 = L }
    if (n1 - n0 > 1e-4) d += `M${P(s0, n0)}L${P(s1, n1)}`;
  }
  return d ? `<path d="${d}" stroke="#000" stroke-width="${.13 * q}" fill="none"/>` : '';
}

function levelSvg(l, k, opt) {
  const q = 1 / k, lid = l.id, H = +l.h || 2.5;
  let o = '';
  const rs = roomsOf(lid), ext = rs.filter(r => r.type === 'exterieur'), ins = rs.filter(r => r.type !== 'exterieur');
  // extérieurs (terrasse, cour) : contour fin en tirets
  for (const r of ext) o += poly(rpts(r), `fill="none" stroke="#000" stroke-width="${.18 * q}" stroke-dasharray="${2.5 * q} ${1.2 * q}"`);
  // escaliers du niveau du dessous (arrivée) : contour en tirets
  const dn = lvlBelow(lid);
  if (dn) for (const s of itemsOf(dn.id).filter(isStair)) { const g = stairOf(s); o += Rc(g.x0, g.y0, g.x1 - g.x0, g.y1 - g.y0, .18 * q, 'none', ` stroke-dasharray="${2 * q} ${1.2 * q}"`) }
  // murs des pièces (pochés)
  o += `<defs><pattern id="hpp" width="${1.4 * q}" height="${1.4 * q}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${1.4 * q}" height="${1.4 * q}" fill="#fff"/><path d="M0 0V${1.4 * q}" stroke="#000" stroke-width="${.13 * q}"/></pattern></defs>`;
  o += bodySvg(lid, .1 * q, undefined, undefined, '#000', 'url(#hpp)', .35 * q);
  // murs tracés : cloisons pochées, porteurs hachurés
  const ws = wallsOf(lid).filter(w => !wallShift(w)).sort((a, b) => (a.k === 'porteur') - (b.k === 'porteur')); // ceux du bord de maison sont dessinés avec les façades
  for (const w of ws) {
    const t = Math.max(+w.t || WT[w.k]?.t || .07, .05), L = `x1="${w.a[0]}" y1="${w.a[1]}" x2="${w.b[0]}" y2="${w.b[1]}" stroke-linecap="square"`;
    if (w.k === 'porteur') o += `<line ${L} stroke="#000" stroke-width="${t}"/><line ${L} stroke="#fff" stroke-width="${Math.max(t - 1 * q, t * .4)}"/>` + hatchRect(w.a, w.b, t - 1 * q, q);
    else o += `<line ${L} stroke="#000" stroke-width="${Math.max(t, .07)}"/>`;
  }
  // escaliers
  for (const s of itemsOf(lid).filter(isStair)) {
    const g = stairOf(s); o += Rc(g.x0, g.y0, g.x1 - g.x0, g.y1 - g.y0, .35 * q, '#fff');
    for (let i = 1; i < g.n; i++) { const [a, b] = g.P(i * g.td, -g.fw / 2), [c, d] = g.P(i * g.td, g.fw / 2); o += Ln(a, b, c, d, .18 * q) }
    const e = g.L - g.td * .35, hh = Math.min(g.fw * .25, .15), [sx, sy] = g.P(g.td * .5, 0), [ex, ey] = g.P(e, 0), [bx, by] = g.P(e - hh, -hh * .6), [cx, cy] = g.P(e - hh, hh * .6);
    o += `<path d="M${sx} ${sy}L${ex} ${ey}M${bx} ${by}L${ex} ${ey}L${cx} ${cy}" fill="none" stroke="#000" stroke-width="${.3 * q}"/><circle cx="${sx}" cy="${sy}" r="${.8 * q}" fill="#000"/>`;
  }
  // ouvertures : dessin habituel du plan, en noir, puis repère de dimensions
  const T0 = .1;
  for (const op of opens(lid)) {
    const wu = wallUnder(op), ob = opBand(op), Tw = ob ? ob.T : wu ? Math.max(T0, (+wu.t || .07) + .25 * q * 2) : wallModel(lid).T.int;
    o += ob ? opSvg(ob.o, .25 * q, Tw, 'print') : opSvg(op, .25 * q, Tw, 'print');
    const K = OK[op.kind] || OK.porte, w = +op.w || .8, hh = +op.h || K.h, h = op.dir === 'h', s = op.side || 1, oc = ob ? ob.o : op, n = -s * (Tw / 2 + 2.6 * q) + (h ? oc.y - op.y : oc.x - op.x);
    const lbl = `${Math.round(w * 100)}×${Math.round(hh * 100)}` + (+op.sill > 0 ? ` all.${Math.round(+op.sill * 100)}` : '');
    const [x, y] = h ? [op.x, op.y + n] : [op.x + n, op.y];
    o += h ? T(x, y + .7 * q, lbl, { fs: 1.6 * q, a: 'middle' }) : T(0, 0, lbl, { fs: 1.6 * q, a: 'middle', tr: `translate(${x + .7 * q} ${y}) rotate(-90)` });
  }
  // structure : poteaux pleins, poutres en tirets (au-dessus du plan de coupe)
  for (const s of itemsOf(lid).filter(isStruct)) {
    if (s.kind === 'poteau') { const c = +s.c || .2; o += Rc(s.x - c / 2, s.y - c / 2, c, c, .35 * q, '#000'); continue }
    const L = beamLen(s); if (L < .01) continue;
    const ux = (s.b[0] - s.a[0]) / L, uy = (s.b[1] - s.a[1]) / L, nx = -uy, ny = ux, h = beamW(s) / 2;
    const P = (t, n) => [s.a[0] + ux * t + nx * n, s.a[1] + uy * t + ny * n];
    o += poly([P(0, -h), P(L, -h), P(L, h), P(0, h)], `fill="none" stroke="#000" stroke-width="${.3 * q}" stroke-dasharray="${2.4 * q} ${1.2 * q}"`);
    const [a1, b1] = P(0, 0), [a2, b2] = P(L, 0); o += Ln(a1, b1, a2, b2, .13 * q, ` stroke-dasharray="${5 * q} ${1 * q} ${.6 * q} ${1 * q}"`);
    let ang = Math.atan2(uy, ux) * 180 / Math.PI; if (ang > 90 || ang < -90) ang += 180;
    const [mx, my] = P(L / 2, 0);
    o += T(0, -h - 1.2 * q, `${structName(s)} (au-dessus)`, { fs: 1.7 * q, a: 'middle', it: 1, tr: `translate(${mx} ${my}) rotate(${ang})` });
  }
  // pièces : nom, surface, hauteur sous plafond ; cotes intérieures
  for (const r of rs) {
    const [lx, ly] = rlabel(r), R = rroom(r), big = R * k > 9, f = big ? 2.6 : 2;
    o += T(lx, ly - .3 * q, up(r.n || (TYPES[r.type] || TYPES.autre).n), { fs: f * q, a: 'middle', b: 1 });
    o += T(lx, ly + (f + .6) * q, `${n2(netArea(r))} m²`, { fs: (f - .4) * q, a: 'middle' });
    if (r.type !== 'exterieur') o += T(lx, ly + (2 * f + .6) * q, r.plaf ? `HSP ${n2(lowH(r))} à ${n2(hsp(r))}` : `HSP ${n2(hsp(r))}`, { fs: 1.6 * q, a: 'middle', c: '#333' });
    // limite des 1,80 m sous rampants (tirets), comme sur un plan de combles
    const bd = r.type !== 'exterieur' && tallBand(r);
    if (bd && bd !== 'none') { const NB = ptsBox(netPts(r)); for (const v of [bd.a, bd.b]) { const edge = bd.ax ? (Math.abs(v - NB.y0) < .01 || Math.abs(v - NB.y1) < .01) : (Math.abs(v - NB.x0) < .01 || Math.abs(v - NB.x1) < .01); if (edge) continue;
      const [x1, y1, x2, y2] = bd.ax ? [NB.x0, v, NB.x1, v] : [v, NB.y0, v, NB.y1]; o += Ln(x1, y1, x2, y2, .25 * q, ` stroke-dasharray="${3 * q} ${1.5 * q}"`);
      o += bd.ax ? T(NB.x0 + 2 * q, v - .8 * q, 'h = 1,80', { fs: 1.6 * q, it: 1 }) : T(0, 0, 'h = 1,80', { fs: 1.6 * q, it: 1, tr: `translate(${v - .8 * q} ${NB.y1 - 2 * q}) rotate(-90)` }) } }
    const N = netPts(r), nb = ptsBox(N), rect = N.length === 4 && N.every(([x, y]) => (Math.abs(x - nb.x0) < .002 || Math.abs(x - nb.x1) < .002) && (Math.abs(y - nb.y0) < .002 || Math.abs(y - nb.y1) < .002));
    if (opt.inner && r.type !== 'exterieur' && rect && (nb.x1 - nb.x0) * k > 22 && (nb.y1 - nb.y0) * k > 22) {
      const off = Math.min(5.5 * q, (nb.y1 - nb.y0) / 4), offv = Math.min(5.5 * q, (nb.x1 - nb.x0) / 4);
      o += chain([nb.x0, nb.x1], 'h', nb.y0 + off + 1.6 * q, 0, k, 1.7, false);
      o += chain([nb.y0, nb.y1], 'v', nb.x0 + offv + 1.6 * q, 0, k, 1.7, false);
    }
  }
  // chaînes de cotes extérieures : détail puis hors-tout, sur les quatre côtés
  const B = built(lid);
  if (B) {
    const c1 = 8 * q, c2 = 14 * q;
    for (const [side, dir, edge, sg, lo, hi] of [['n', 'h', B.y0, -1, B.x0, B.x1], ['s', 'h', B.y1, 1, B.x0, B.x1], ['w', 'v', B.x0, -1, B.y0, B.y1], ['e', 'v', B.x1, 1, B.y0, B.y1]]) {
      const v = facade(lid, B, side).filter(x => x > lo - .01 && x < hi + .01), det = [...new Set([lo, hi, ...v].map(x => Math.round(x * 100) / 100))];
      const two = det.length > 2;
      if (two) o += chain(det, dir, edge + sg * c1, edge, k);
      o += chain([lo, hi], dir, edge + sg * (two ? c2 : c1), edge, k);
    }
  }
  return o;
}

// ------------------------------------------------------------------ planche
function northArrow(cx, cy, r, deg) {
  return `<g transform="translate(${cx} ${cy}) rotate(${+deg || 0})"><circle r="${r}" fill="none" stroke="#000" stroke-width=".25"/><path d="M0 ${-r * .95}L${r * .32} ${r * .55}L0 ${r * .3}Z" fill="#000"/><path d="M0 ${-r * .95}L${-r * .32} ${r * .55}L0 ${r * .3}Z" fill="#fff" stroke="#000" stroke-width=".25"/>${T(0, -r - 1.4, 'N', { fs: 3.2, a: 'middle', b: 1 })}</g>`;
}
function scaleBar(x, y, sc, maxW) {
  const k = 1000 / sc, L = [1, 2, 5, 10, 20, 50].filter(m => m * k <= maxW).pop() || 1, n = L <= 2 ? L * 2 : 5, seg = L / n;
  let o = '';
  for (let i = 0; i < n; i++) o += Rc(x + i * seg * k, y, seg * k, 1.6, .2, i % 2 ? '#fff' : '#000');
  for (let i = 0; i <= n; i++) if (i === 0 || i === n || n <= 5) o += T(x + i * seg * k, y + 4.4, String(Math.round(i * seg * 10) / 10).replace('.', ','), { fs: 1.8, a: 'middle' });
  o += T(x + n * seg * k + 3, y + 1.6, 'm', { fs: 1.8 });
  return o;
}

/** Planche : cadre, dessin, colonne (orientation, échelle, bloc du milieu, légende) et cartouche.
    v : { title (cartouche), view (titre sous le dessin, facultatif), body (mm), mid(y, px, x1, yMax) → svg, legend [[dessin, texte]], note } */
function sheet(opt, sc, i, N, v) {
  const F = FMT[opt.fmt] || FMT.A3, M = meta();
  const X0 = 20, Y0 = 10, X1 = F.w - 10, Y1 = F.h - 10, CX = X1 - F.col;
  let o = `<svg xmlns="http://www.w3.org/2000/svg" width="${F.w}mm" height="${F.h}mm" viewBox="0 0 ${F.w} ${F.h}"><rect width="${F.w}" height="${F.h}" fill="#fff"/>`;
  o += Rc(X0, Y0, X1 - X0, Y1 - Y0, .7) + Ln(CX, Y0, CX, Y1, .35) + v.body;
  if (v.view) o += T(X0 + 8, Y1 - 9, v.view, { fs: 4.2, b: 1 }) + Ln(X0 + 8, Y1 - 7.6, X0 + 8 + v.view.length * 2.75, Y1 - 7.6, .5) + T(X0 + 8, Y1 - 3.6, `Échelle 1:${sc}`, { fs: 2.6 });
  const cw = F.col, px = CX + 5;
  let y = Y0 + 6;
  o += T(px, y + 2, 'ORIENTATION', { fs: 2, b: 1 }) + northArrow(px + 9, y + 14, 6.5, opt.north) + T(px + 22, y + 2, 'ÉCHELLE', { fs: 2, b: 1 }) + T(px + 22, y + 8, `1:${sc}`, { fs: 4.2, b: 1 }) + scaleBar(px + 22, y + 13, sc, cw - 34);
  y += 28; o += Ln(CX, y, X1, y, .25);
  const legH = 10 + v.legend.length * 5.6;
  o += v.mid(y, px, X1, Y1 - F.cart - legH - 4);
  let ly = Y1 - F.cart - legH; o += Ln(CX, ly, X1, ly, .25); ly += 6; o += T(px, ly, 'LÉGENDE', { fs: 2.2, b: 1 }); ly += 3;
  for (const [fig, txt] of v.legend) { o += `<g transform="translate(${px} ${ly})">${fig}</g>` + T(px + 14, ly + 2.6, txt, { fs: 2 }); ly += 5.6 }
  const cy0 = Y1 - F.cart, P = opt;
  o += Ln(CX, cy0, X1, cy0, .5);
  let cy = cy0 + 7;
  o += T(px, cy, up(M.name || 'Ma maison'), { fs: 3.6, b: 1 }); cy += 4.4;
  if (P.addr) { o += T(px, cy, P.addr, { fs: 2.2 }); cy += 3.6 }
  o += T(px, cy, `Maître d'ouvrage : ${P.mo || '—'}`, { fs: 2.2 }); cy += 2.4;
  o += Ln(CX, cy, X1, cy, .25); cy += 6;
  o += T(px, cy, up(v.title), { fs: 3.4, b: 1 }); cy += 4.2;
  o += T(px, cy, PHASES[P.phase] || P.phase || '', { fs: 2.4 }); cy += 2.6;
  o += Ln(CX, cy, X1, cy, .25);
  const cells = [['Échelle', `1:${sc}`], ['Format', opt.fmt], ['Date', new Date().toLocaleDateString('fr-FR')], ['Indice', P.ind || 'A'], ['Planche', `${i + 1}/${N}`]], ws = [.17, .15, .28, .15, .25];
  let cx2 = CX; const gh = 9.5;
  cells.forEach(([a, b], j) => { const w = cw * ws[j]; if (j) o += Ln(cx2, cy, cx2, cy + gh, .25); o += T(cx2 + 1.8, cy + 3.2, a, { fs: 1.7, c: '#333' }) + T(cx2 + 1.8, cy + 7.6, b, { fs: 2.6, b: 1 }); cx2 += w });
  cy += gh; o += Ln(CX, cy, X1, cy, .25);
  o += T(px, cy + 3.6, v.note, { fs: 1.6 });
  o += T(px, cy + 6.4, 'Document établi avec Ma Réno — sans valeur d\'étude technique.', { fs: 1.6, c: '#333' });
  return o + '</svg>';
}
const LEG_PLAN = () => [
  [Rc(0, 0, 10, 3.4, .5, '#fff') + hatchRect([0, 1.7], [10, 1.7], 3.4, 1), 'Façade, mur porteur'],
  [Rc(0, .6, 10, 2.2, 0, '#000'), 'Mur intérieur, cloison'],
  [Rc(0, 0, 10, 3.4, .3, 'none', ' stroke-dasharray="2.4 1.2"'), 'Poutre (au-dessus du plan de coupe)'],
  [Rc(0, 0, 3.4, 3.4, .35, '#000'), 'Poteau'],
  [T(0, 2.6, '90×215', { fs: 1.8 }), 'Baie : largeur × hauteur (cm), allège']];

export function pageSvg(l, i, N, sc, opt) {
  const F = FMT[opt.fmt] || FMT.A3, k = 1000 / sc, A = area(F), e = extent(l.id);
  let body = '';
  if (e) {
    const cx = (A.x0 + A.x1) / 2 - (e.x0 + e.x1) / 2 * k, cy = (A.y0 + A.y1) / 2 - (e.y0 + e.y1) / 2 * k, cut = opt.sect ? cutDef(opt) : null;
    body = `<g transform="translate(${cx} ${cy}) scale(${k})">${levelSvg(l, k, opt)}${cut ? cutMarkSvg(cut, 1 / k) : ''}</g>`;
  } else body = T((A.x0 + A.x1) / 2, (A.y0 + A.y1) / 2, 'Niveau vide', { fs: 4, a: 'middle', c: '#888' });
  const mid = (y, px, X1, yMax) => {
    let o = '';
    const rs = roomsOf(l.id), ins = rs.filter(r => r.type !== 'exterieur').sort((a, b) => netArea(b) - netArea(a)), ext = rs.filter(r => r.type === 'exterieur');
    const rowH = opt.fmt === 'A4' ? 3.6 : 4.1, maxRows = Math.max(1, Math.floor((yMax - y - 12) / rowH) - 2);
    const c2 = X1 - 5, c1 = X1 - 25, LS = levelSurf(l.id), HS = houseSurf();
    y += 6; o += T(px, y, 'SURFACES (m²)', { fs: 2.2, b: 1 }) + T(c1, y, 'nette', { fs: 1.8, a: 'end' }) + T(c2, y, 'habitable', { fs: 1.8, a: 'end' });
    y += 1.5; o += Ln(px, y, X1 - 5, y, .25);
    const list = [...ins, ...ext], show = list.slice(0, list.length > maxRows - 3 ? maxRows - 4 : maxRows);
    for (const r of show) { const R = roomSurf(r); y += rowH; o += T(px, y - 1, (r.type === 'exterieur' ? '(ext.) ' : '') + (r.n || ''), { fs: 2.1, c: r.type === 'exterieur' ? '#555' : '#000' }) + T(c1, y - 1, n2(R.net), { fs: 2.1, a: 'end' }) + T(c2, y - 1, R.why ? '—' : n2(R.hab), { fs: 2.1, a: 'end' }) }
    if (show.length < list.length) { y += rowH; o += T(px, y - 1, `… et ${list.length - show.length} autre(s)`, { fs: 2, it: 1 }) }
    y += 1.5; o += Ln(px, y, X1 - 5, y, .25);
    const tot = (lbl, v, b = 1) => { y += rowH; o += T(px, y - .8, lbl, { fs: 2.1, b }) + T(c2, y - .8, n2(v), { fs: 2.1, b, a: 'end' }) };
    tot('Surface habitable du niveau', LS.hab); tot('Surface de plancher du niveau', LS.sdp);
    if (levels().length > 1) { tot('Maison : surface habitable', HS.hab, 0); tot('Maison : surface de plancher', HS.sdp, 0) }
    y += 3.4; o += T(px, y, 'Nettes : faces intérieures des murs. Habitable (CCH R156-1) et de plancher', { fs: 1.6, it: 1, c: '#333' });
    y += 2.6; o += T(px, y, '(C. urb. R111-22) : calcul indicatif, hors parties de moins de 1,80 m.', { fs: 1.6, it: 1, c: '#333' });
    return o;
  };
  return sheet(opt, sc, i, N, { title: 'Plan ' + planOf(l.n), view: up('Plan ' + planOf(l.n)), body, mid, legend: LEG_PLAN(), note: `Cotes en mètres, aux faces des murs (façades ${Math.round(wallModel(l.id).T.ext * 100)} cm). À vérifier sur place.` });
}

// ------------------------------------------------------------------ façades et coupe
/** Tableau des niveaux : altitude du plancher et hauteur. */
const levelsMid = extra => (y, px, X1) => {
  let o = ''; const E = elevs(), c1 = X1 - 25, c2 = X1 - 5;
  y += 6; o += T(px, y, 'NIVEAUX', { fs: 2.2, b: 1 }) + T(c1, y, 'plancher', { fs: 1.8, a: 'end' }) + T(c2, y, 'hauteur', { fs: 1.8, a: 'end' });
  y += 1.5; o += Ln(px, y, X1 - 5, y, .25);
  const RM = roofModel(); if (RM) { y += 4.1; o += T(px, y - 1, 'Faîtage', { fs: 2.1 }) + T(c1, y - 1, alt(RM.ridge + RM.th), { fs: 2.1, a: 'end' }) }
  for (const l of levels().slice().reverse()) { y += 4.1; o += T(px, y - 1, l.n, { fs: 2.1 }) + T(c1, y - 1, alt(E[l.id]), { fs: 2.1, a: 'end' }) + T(c2, y - 1, n2(+l.h || 2.5), { fs: 2.1, a: 'end' }) }
  y += 1.5; o += Ln(px, y, X1 - 5, y, .25);
  for (const t of ['Altitudes relatives au plancher du rez-de-chaussée (±0,00),', 'non rattachées au NGF. Toiture schématique à deux pans,', 'pente et débords à relever sur place.', ...(extra || [])]) { y += 2.8; o += T(px, y, t, { fs: 1.6, it: 1, c: '#333' }) }
  return o;
};
/** Place un dessin en mètres (box h0..h1, z0..z1) centré dans un cadre de page (mm), repères d'altitude à droite. */
const MK = 26; // largeur des repères d'altitude (mm)
const fits = (d, k, W, H) => (d.box.h1 - d.box.h0) * k + MK <= W && (d.box.z1 - d.box.z0) * k <= H;
const place = (d, k, x0, y0, x1, y1) => { const w = (d.box.h1 - d.box.h0) * k + MK, h = (d.box.z1 - d.box.z0) * k, ox = (x0 + x1) / 2 - w / 2 - d.box.h0 * k, oy = (y0 + y1) / 2 - h / 2 + d.box.z1 * k; return `<g transform="translate(${ox} ${oy}) scale(${k})">${d.svg}${marksSvg(d.marks, d.box.h1, 1 / k)}</g>` };
/** Planches de façades : 4 par planche si l'échelle le permet, sinon 2 par planche au 1:100. */
function elevSheets(opt, F) {
  const sides = ['s', 'n', 'e', 'w'], X0 = 26, Y0 = 16, X1 = F.w - 10 - F.col - 6, Y1 = F.h - 16;
  const ds0 = sides.map(sd => ({ sd, d: elevation(sd, .01) })).filter(x => x.d);
  if (!ds0.length) return [];
  const g4 = { c: 2, r: 2 }, g2 = { c: 2, r: 1 }, cell = g => ({ W: (X1 - X0) / g.c, H: (Y1 - Y0) / g.r - 14 });
  const ok = (sc, g) => ds0.every(x => fits(x.d, 1000 / sc, cell(g).W - 2, cell(g).H));
  const lay = [[50, g4], [100, g4], [50, g2], [100, g2], [200, g4]].find(([sc, g]) => ok(sc, g)) || [200, g4], [sc, g] = lay, k = 1000 / sc, q = 1 / k, { W, H } = cell(g), per = g.c * g.r;
  const ds = sides.map(sd => ({ sd, d: elevation(sd, q) })).filter(x => x.d), out = [];
  const leg = [[Rc(0, 0, 10, 3.4, .5, '#fff'), 'Mur vu'], [Rc(1, 0, 8, 3.4, .5, '#fff') + Rc(1.6, .5, 6.8, 2.4, .25, 'none'), 'Menuiserie (fenêtre, porte)'], [Rc(0, 0, 10, 3.4, .5, '#e9e9e9'), 'Toiture'], [Rc(0, 0, 10, 3.4, .25, 'none', ' stroke-dasharray="2 1.2"'), 'Partie enterrée'], [Ln(0, 1.7, 10, 1.7, .7), 'Terrain (approché)']];
  for (let p0 = 0; p0 < ds.length; p0 += per) {
    let body = '';
    ds.slice(p0, p0 + per).forEach(({ sd, d }, j) => {
      const cx0 = X0 + (j % g.c) * W, cy0 = Y0 + Math.floor(j / g.c) * (H + 14);
      body += place(d, k, cx0 + 1, cy0, cx0 + W - 1, cy0 + H);
      body += T(cx0 + W / 2, cy0 + H + 6, up('Façade ' + sideName(sd, opt.north)), { fs: 3.2, b: 1, a: 'middle' }) + T(cx0 + W / 2, cy0 + H + 9.6, `Échelle 1:${sc}`, { fs: 2, a: 'middle' });
    });
    out.push({ sc, p: { title: 'Façades', view: '', body, mid: levelsMid(), legend: leg, note: 'Altitudes en mètres. Façades nommées d\'après la flèche du Nord.' } });
  }
  return out;
}
function sectSheet(opt, F) {
  const cut = cutDef(opt); if (!cut) return null;
  const X0 = 26, Y0 = 16, X1 = F.w - 10 - F.col - 6, Y1 = F.h - 24, W = X1 - X0, H = Y1 - Y0;
  const d0 = section(cut, .01); if (!d0) return null;
  const sc = SCALES.find(s => fits(d0, 1000 / s, W, H)) || 200, k = 1000 / sc, q = 1 / k;
  const d = section(cut, q);
  d.svg = `<defs><pattern id="hps" width="${1.4 * q}" height="${1.4 * q}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${1.4 * q}" height="${1.4 * q}" fill="#fff"/><path d="M0 0V${1.4 * q}" stroke="#000" stroke-width="${.13 * q}"/></pattern></defs>` + d.svg;
  const leg = [[Rc(0, 0, 10, 3.4, .5, '#fff') + hatchRect([0, 1.7], [10, 1.7], 3.4, 1), 'Élément coupé (mur, plancher, toit)'], [Rc(0, .6, 10, 2.2, 0, '#000'), 'Cloison coupée'], [Ln(0, 1.7, 10, 1.7, .5), 'Plafond sous rampants'], [Ln(0, 1.7, 10, 1.7, .7), 'Terrain (approché)']];
  return { sc, p: { title: 'Coupe A-A', view: 'COUPE A-A', body: place(d, k, X0, Y0, X1, Y1), mid: levelsMid(['Trait de coupe repéré A-A sur les plans.']), legend: leg, note: 'Altitudes en mètres, relatives au rez-de-chaussée.' } };
}
/** « Plan du rez-de-chaussée », « Plan de l'étage », « Plan des combles »… */
function planOf(n) {
  const s = String(n || 'niveau').trim(), lo = s.toLocaleLowerCase('fr-FR');
  if (/^(combles|toilettes)/.test(lo)) return 'des ' + lo;
  if (/^[aeéèêiouyh]/i.test(lo)) return "de l'" + lo;
  if (/^(sous-sol|rez|r\+|grenier|niveau|étage|premier|second|deuxième)/.test(lo)) return 'du ' + lo;
  return 'du ' + lo;
}

// ------------------------------------------------------------------ export
export const printLevels = opt => { const L = levels().filter(l => roomsOf(l.id).length || wallsOf(l.id).length); return opt.lv ? L.filter(l => opt.lv.includes(l.id)) : L };
export function pages(opt = popt()) {
  const L = printLevels(opt), F = FMT[opt.fmt] || FMT.A3, sc = pickScale(L.map(l => l.id), F);
  const extra = [];
  if (L.length && opt.elev) extra.push(...elevSheets(opt, F));
  if (L.length && opt.sect) { const S2 = sectSheet(opt, F); if (S2) extra.push(S2) }
  const N = L.length + extra.length;
  return { sc, L, svgs: [...L.map((l, i) => pageSvg(l, i, N, sc, opt)), ...extra.map((x, j) => sheet(opt, x.sc, L.length + j, N, x.p))] };
}
export async function downloadPdf() {
  const opt = popt(), { svgs, L, sc } = pages(opt), F = FMT[opt.fmt] || FMT.A3;
  if (!svgs.length) { toast('Rien à exporter : tracez d\'abord des pièces ou des murs.', false); return }
  toast('Préparation du PDF…', false);
  const [{ jsPDF }] = await Promise.all([import('jspdf'), import('svg2pdf.js')]);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: opt.fmt.toLowerCase(), compress: true });
  const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:-99999px;top:0;width:10px;height:10px;overflow:hidden'; document.body.append(host);
  try {
    for (let i = 0; i < svgs.length; i++) {
      if (i) doc.addPage(opt.fmt.toLowerCase(), 'landscape');
      host.innerHTML = svgs[i]; await doc.svg(host.firstElementChild, { x: 0, y: 0, width: F.w, height: F.h });
    }
  } finally { host.remove() }
  const name = meta().name || 'Ma maison';
  doc.setProperties({ title: `${name} — plans, façades et coupe`, subject: L.map(l => l.n).join(', '), creator: 'Ma Réno' });
  doc.save(`${name.replace(/[\\/:*?"<>|]+/g, '-')} - plans ${opt.fmt} 1-${sc}.pdf`);
  toast(`PDF prêt : ${svgs.length} planche${svgs.length > 1 ? 's' : ''}`, false);
}

// ------------------------------------------------------------------ fiche
export function vPrint() {
  const o = popt(), all = levels().filter(l => roomsOf(l.id).length || wallsOf(l.id).length), { sc, svgs } = pages(o), ro = S.ro ? ' disabled' : '';
  const sel = (k, opts, v) => `<select class="f" data-pf="${k}"${ro}>${Object.entries(opts).map(([a, b]) => `<option value="${a}"${a === v ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select>`;
  return `${back('Plan')}<p class="kick">Document</p><h2>Plans en PDF</h2>
  <p class="lead">Une planche par niveau, à l'échelle, avec cotes, surfaces, légende et cartouche, plus les façades et une coupe, comme un dossier d'architecte.</p>
  <div class="pvw" data-pzoom title="Agrandir l'aperçu">${svgs[all.findIndex(l => l.id === S.lvl)] || svgs[0] || '<p class="note">Rien à imprimer pour l\'instant.</p>'}</div>
  <button class="b p w" data-pdf style="margin-top:12px"${svgs.length ? '' : ' disabled'}>Télécharger le PDF (${svgs.length} planche${svgs.length > 1 ? 's' : ''})</button>
  <h3>Niveaux</h3>
  <div class="rt">${all.map(l => `<button data-plv="${esc(l.id)}" aria-pressed="${!o.lv || o.lv.includes(l.id)}"${ro}>${esc(l.n)}</button>`).join('')}</div>
  <h3>Mise en page</h3>
  <div class="fg"><label>Format${sel('fmt', { A3: 'A3 paysage', A4: 'A4 paysage' }, o.fmt)}</label>
   <label>Phase${sel('phase', PHASES, o.phase)}</label>
   <label>Indice<input class="f" data-pf="ind" maxlength="3" value="${esc(o.ind)}"${ro}></label>
   <label>Nord (degrés)<input class="f" type="number" step="5" min="-180" max="360" inputmode="numeric" data-pf="north" value="${+o.north || 0}"${ro}></label>
   <label class="full">Maître d'ouvrage<input class="f" data-pf="mo" placeholder="Nom du propriétaire" value="${esc(o.mo)}"${ro}></label>
   <label class="full">Adresse du chantier<input class="f" data-pf="addr" placeholder="12 rue des Lilas, 44000 Nantes" value="${esc(o.addr)}"${ro}></label></div>
  <label class="chkl"><input type="checkbox" data-pf="inner"${o.inner ? ' checked' : ''}${ro}> Cotes intérieures des pièces</label>
  <h3>Façades et coupe</h3>
  <label class="chkl"><input type="checkbox" data-pf="elev"${o.elev ? ' checked' : ''}${ro}> Planche des façades (4 élévations)</label>
  <label class="chkl"><input type="checkbox" data-pf="sect"${o.sect ? ' checked' : ''}${ro}> Coupe A-A (trait de coupe reporté sur les plans)</label>
  ${o.sect ? `<div class="fg"><label>Sens de la coupe${sel('cutDir', { auto: 'Automatique (par l\'escalier)', x: 'Trait vertical sur le plan', y: 'Trait horizontal sur le plan' }, o.cutDir || 'auto')}</label>
   <label>Position (m, vide = auto)<input class="f" type="number" step=".1" inputmode="decimal" data-pf="cutAt" placeholder="auto" value="${esc(o.cutAt ?? '')}"${ro}></label></div>` : ''}
  <p class="note">L'échelle est choisie pour que tous les niveaux tiennent sur la planche (1:50 si possible, sinon 1:100). Nord : 0 = vers le haut du plan, sens des aiguilles d'une montre.</p>
  <p class="note">Cotes et surfaces sont prises aux faces des murs, d'après les épaisseurs du niveau (fiche du plan) : faites-les vérifier sur place avant de commander ou de construire. Façades et coupe sont déduites de la maquette (toiture schématique à deux pans, terrain supposé plat) : pour un permis de construire, il faudra aussi un plan de situation et un plan de masse.</p>`;
}
function setOpt(patch) { const M = meta(); commit('', () => put('meta', { ...M, id: 'house', print: { ...popt(), ...patch } })) }

export function init() {
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pdf],[data-plv],[data-pzoom],[data-pvx],[data-gopdf]'); if (!b) return; const d = b.dataset;
    if (d.gopdf !== undefined) { S.v = { k: 'print' }; import('./panels').then(m => m.sheet()); return }
    if (d.pdf !== undefined) { downloadPdf().catch(err => { console.error(err); toast('Le PDF n\'a pas pu être créé.', false) }); return }
    if (d.pvx !== undefined) { document.querySelector('.pvo')?.remove(); return }
    if (d.pzoom !== undefined) { const { svgs } = pages(); const v = document.createElement('div'); v.className = 'pvo'; v.innerHTML = `<button class="b pvx" data-pvx>Fermer</button>${svgs.map(s => `<div class="pvp">${s}</div>`).join('')}`; document.body.append(v); return }
    if (d.plv && !S.ro) { const all = printLevels({ lv: null }).map(l => l.id), cur = popt().lv || all; let n = cur.includes(d.plv) ? cur.filter(x => x !== d.plv) : [...cur, d.plv]; if (!n.length) return; setOpt({ lv: n.length === all.length ? null : n }) }
  });
  document.addEventListener('change', e => {
    const el = e.target, k = el.dataset && el.dataset.pf; if (!k || S.ro) return;
    setOpt({ [k]: el.type === 'checkbox' ? el.checked : k === 'north' ? (+el.value || 0) : el.value });
  });
  addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelector('.pvo')?.remove() });
}
