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
import { PV, photoSheet, preparePhotos, pvSvg } from './photos';
import { insertSheet, prepareInsert } from './insert';
import { echecPdf } from './outils-pdf';
import { aspectSheet, prepareAspect } from './aspect';
import { RMATS, RTYPES, degre, matTxt, roofChanges, roofGeom, roofIso, roofMat, roofTei, roofWins, underRoof } from './roof';
import { roofTop as roofTopSvg } from './roofui';
import { C, S, esc, elevs, levels, roomsOf, meta, rpts, rArea, rlabel, isPoly, rroom } from './state';
import { TYPES } from './ref';
import { corps, wallsOf, wallUnder } from './walls';
import { OK, opSvg, opens } from './openings';
import { isStair, itemsOf, lvlBelow, stairOf } from './items';
import { beamLen, beamW, isStruct, structName } from './struct';
import { commit, put, toast } from './save';
import { back } from './panels';
import { hsp, houseSurf, levelSurf, lowH, roomSurf, tallBand } from './surfaces';
import { ATTRIB, altSol, baseBuilding, centroid, emprise, footprintPlan, houseOnSite, inPoly, loadMap, mapImg, mapKey, polyArea, pts, selEdges, site, limitDims } from './site';
import { alt, cutDef, cutMarkSvg, elevation, marksSvg, roofModel, section, sideName } from './elev';
import { menuiseries, repMap, sideTab, tabFits, tabSheets } from './menuis';
import { dimGeo, dimsOf } from './guides';
import { netArea, netPts, opBand, solBox, wallModel } from './thick';
import { emprises, murHachure, mursPdf } from './murs-pdf';
import { etiquettes } from './etiquettes';
import { pl } from './typo';

export const FMT = { A3: { w: 420, h: 297, col: 108, cart: 64 }, A4: { w: 297, h: 210, col: 84, cart: 56 } };
export const PHASES = { projet: 'Projet', existant: 'État existant', travaux: 'Plan de travaux' };
/** Échelles qu'on lit sur une règle d'architecte (kutsch), puis celles des très grandes maisons. */
const SCALES = [50, 75, 100, 125, 150, 200, 250, 300, 400, 500, 1000];
const FONT = 'Helvetica, Arial, sans-serif';

/** Réglages d'impression gardés avec la maison. */
export const popt = () => ({ fmt: 'A3', phase: 'projet', ind: 'A', mo: '', addr: '', north: 0, inner: true, lv: null, elev: true, sect: true, cutDir: 'auto', cutAt: '', situ: true, masse: true, dims: true, ...(meta().print || {}) });

// ------------------------------------------------------------------ outils
const n2 = v => (Math.round(v * 100) / 100).toFixed(2).replace('.', ',');
const up = s => String(s || '').toLocaleUpperCase('fr-FR');
const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${o.fs || 2.5}"${o.b ? ' font-weight="bold"' : ''}${o.it ? ' font-style="italic"' : ''} fill="${o.c || '#000'}"${o.a ? ` text-anchor="${o.a}"` : ''}${o.tr ? ` transform="${o.tr}"` : ''}>${esc(s)}</text>`;
const Ln = (x1, y1, x2, y2, w, o = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#000" stroke-width="${w}"${o}/>`;
const Rc = (x, y, w, h, sw, fill = 'none', o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${sw ? '#000' : 'none'}"${sw ? ` stroke-width="${sw}"` : ''}${o}/>`;
const poly = (P, o) => `<path d="M${P.map(p => p.join(' ')).join('L')}Z" ${o}/>`;
const ptsBox = P => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of P) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) } return { x0, y0, x1, y1 } };

/** Coins extérieurs des façades et coins de tous les murs tracés, à leur vraie épaisseur. */
const faces = lid => [...wallModel(lid).outer, ...corps(lid).filter(o => o.w).flatMap(o => o.q)];
/** Emprise de tout ce qui est dessiné sur un niveau (en mètres). */
function extent(lid) {
  const P = [];
  for (const r of roomsOf(lid)) P.push(...rpts(r));
  P.push(...faces(lid));
  for (const s of itemsOf(lid)) { if (isStair(s)) { const g = stairOf(s); P.push([g.x0, g.y0], [g.x1, g.y1]) } else if (s.kind === 'poutre') P.push(s.a, s.b); else P.push([s.x, s.y]) }
  return P.length ? ptsBox(P) : null;
}
/** Emprise du bâti (pièces intérieures et murs) : c'est elle que cotent les chaînes extérieures. */
function built(lid) {
  const P = faces(lid);
  for (const r of roomsOf(lid)) if (r.type !== 'exterieur') P.push(...rpts(r));
  return P.length ? ptsBox(P) : null;
}
/** Zone de dessin d'une planche de plan (en mm), hors colonne de droite et titre du bas. */
const area = F => ({ x0: 23, y0: 13, x1: F.w - 10 - F.col - 3, y1: F.h - 24 });
/** Cadre de tout ce que dessine un niveau à l'échelle k (mm par m) : bâti entouré de ses cotes, terrasses, repères de coupe. */
function cadre(lid, k, ax) {
  const e = extent(lid), b = built(lid); if (!e) return null;
  const h = ax === 'y' ? REPERE + 3.5 : CH2 + 3, v = ax === 'x' ? REPERE + 1.5 : CH2 + 3, B = b || e;
  return { x0: Math.min(e.x0 * k - 2, B.x0 * k - h), x1: Math.max(e.x1 * k + 2, B.x1 * k + h), y0: Math.min(e.y0 * k - 2, B.y0 * k - v), y1: Math.max(e.y1 * k + 2, B.y1 * k + v) };
}
const coupe = opt => opt.sect ? cutDef(opt) : null;
/** Plus grande échelle où tous les niveaux tiennent dans le cadre, cotes comprises. */
export function pickScale(lids, F, opt = {}) {
  const A = area(F), ax = coupe(opt)?.ax;
  return SCALES.find(s => lids.every(id => { const c = cadre(id, 1000 / s, ax); return !c || c.x1 - c.x0 <= A.x1 - A.x0 && c.y1 - c.y0 <= A.y1 - A.y0 })) || SCALES.at(-1);
}

// ------------------------------------------------------------------ cotes
const CH1 = 8.5, CH2 = 16.4, REPERE = 20.8; // distance au bâti (mm) : cotes de détail, cotes hors-tout, repères de coupe
/** Largeur d'un texte en Helvetica, pour une taille de 1 (approchée, par excès pour les capitales). */
const larg = (s, b = 0) => [...String(s)].reduce((a, c) => a + (/[,. ]/.test(c) ? .28 : /\d|[a-zà-ÿ]/.test(c) ? .556 : .7), 0) * (b ? 1.04 : 1);
/** Texte centré sur un fond blanc : le trait de coupe ou une cote qui passe dessous ne le barre pas. */
const Tf = (x, y, s, o) => { const w = larg(s, o.b) * o.fs; return `<rect x="${x - w / 2 - .12 * o.fs}" y="${y - .82 * o.fs}" width="${w + .24 * o.fs}" height="${.98 * o.fs}" fill="#fff"${o.tr ? ` transform="${o.tr}"` : ''}/>` + T(x, y, s, { ...o, a: 'middle' }) };
const COTE = .18, TIRET = .35; // épaisseur (mm) de toutes les lignes de cote, et de leurs traits obliques
/** Chaîne de cotes. vals : positions le long de l'axe (m), dir 'h' (cotes horizontales, ligne en y=at) ou 'v'.
    from : position du bâti d'où partent les lignes d'attache. k : mm par m. Une valeur trop large pour son intervalle passe
    de l'autre côté de la ligne, sur deux rangs s'il y en a plusieurs de suite. `coupe` : position du trait de coupe, que le texte évite s'il a la place. */
function chain(vals, dir, at, from, k, fs = 2, ext = true, coupe = null) {
  const q = 1 / k, xs = [...new Set(vals.map(v => Math.round(v * 100) / 100))].sort((a, b) => a - b);
  if (xs.length < 2) return '';
  const side = Math.sign(at - from) || -1, P = (t, n) => dir === 'h' ? [t, n] : [n, t], h = dir === 'h' ? 1 : -1, dep = ext ? 2 * q : 0;
  let o = '', txt = '', bas = '', fin = [-1e9, -1e9]; // fin : où s'arrête le dernier texte de chaque rang
  const L = (a, b, w) => { const [x1, y1] = P(a[0], a[1]), [x2, y2] = P(b[0], b[1]); return Ln(x1, y1, x2, y2, w) };
  o += L([xs[0] - dep, at], [xs[xs.length - 1] + dep, at], COTE * q);
  for (const x of xs) {
    if (ext) o += L([x, from + side * 4 * q], [x, at + side * 1.5 * q], COTE * q); // passe après les dimensions des baies
    const t = 1.3 * q; o += L([x - t, at + t * h], [x + t, at - t * h], TIRET * q); // trait oblique
  }
  for (let i = 1; i < xs.length; i++) {
    const a = xs[i - 1], b = xs[i], s = n2(b - a), w = larg(s) * fs * q, large = b - a > w + 1.7 * q;
    let m = (a + b) / 2, n = at - .9 * q;
    if (large) {
      if (b - a < w + 4 * q) m += .5 * q * h; // au ras : un peu écarté du trait oblique
      else if (coupe != null && Math.abs(coupe - m) < w / 2 + 1 * q) { const c = [coupe + w / 2 + 1.5 * q, coupe - w / 2 - 1.5 * q].find(c => c - w / 2 > a + 1.5 * q && c + w / 2 < b - 1.5 * q); if (c != null) m = c }
    } else {
      const libre = r => m - w / 2 > fin[r] + .5 * q, rg = libre(0) ? 0 : libre(1) ? 1 : fin[0] <= fin[1] ? 0 : 1;
      const m1 = Math.max(m, fin[rg] + .6 * q + w / 2); if (m1 - m > w * .6) continue; // trop de valeurs serrées : illisibles, elles restent dans l'app
      m = m1; fin[rg] = m + w / 2; n = at + (2.9 + rg * 1.9) * q;
    }
    const [x, y] = P(m, n);
    const t = dir === 'h' ? Tf(x, y, s, { fs: fs * q }) : Tf(0, 0, s, { fs: fs * q, tr: `translate(${x} ${y}) rotate(-90)` });
    if (large) txt += t; else bas += t;
  }
  return txt + o + bas; // passé de l'autre côté, le texte interrompt les lignes d'attache qu'il croise
}
/** Valeurs d'une façade : sommets et tableaux des baies proches du bord du bâti. */
function facade(lid, B, side) {
  const tol = .06, h = side === 'n' || side === 's', edge = { n: B.y0, s: B.y1, w: B.x0, e: B.x1 }[side], v = [], m = wallModel(lid), deep = m.T.ext + .35;
  for (const p of faces(lid)) if (Math.abs((h ? p[1] : p[0]) - edge) < tol) v.push(h ? p[0] : p[1]);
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

function levelSvg(l, k, opt, cut) {
  const q = 1 / k, lid = l.id, H = +l.h || 2.5;
  let o = '';
  const rs = roomsOf(lid), ext = rs.filter(r => r.type === 'exterieur'), ins = rs.filter(r => r.type !== 'exterieur');
  // extérieurs (terrasse, cour) : contour fin en tirets
  for (const r of ext) o += poly(rpts(r), `fill="none" stroke="#000" stroke-width="${.18 * q}" stroke-dasharray="${2.5 * q} ${1.2 * q}"`);
  // escaliers du niveau du dessous (arrivée) : contour en tirets
  const dn = lvlBelow(lid);
  if (dn) for (const s of itemsOf(dn.id).filter(isStair)) { const g = stairOf(s); o += Rc(g.x0, g.y0, g.x1 - g.x0, g.y1 - g.y0, .18 * q, 'none', ` stroke-dasharray="${2 * q} ${1.2 * q}"`) }
  // murs : la même emprise qu'à l'écran, d'un seul tenant (murs-pdf.ts)
  o += mursPdf(lid, q);
  // escaliers
  for (const s of itemsOf(lid).filter(isStair)) {
    const g = stairOf(s); o += Rc(g.x0, g.y0, g.x1 - g.x0, g.y1 - g.y0, .35 * q, '#fff');
    for (let i = 1; i < g.n; i++) { const [a, b] = g.P(i * g.td, -g.fw / 2), [c, d] = g.P(i * g.td, g.fw / 2); o += Ln(a, b, c, d, .18 * q) }
    const e = g.L - g.td * .35, hh = Math.min(g.fw * .25, .15), [sx, sy] = g.P(g.td * .5, 0), [ex, ey] = g.P(e, 0), [bx, by] = g.P(e - hh, -hh * .6), [cx, cy] = g.P(e - hh, hh * .6);
    o += `<path d="M${sx} ${sy}L${ex} ${ey}M${bx} ${by}L${ex} ${ey}L${cx} ${cy}" fill="none" stroke="#000" stroke-width="${.3 * q}"/><circle cx="${sx}" cy="${sy}" r="${.8 * q}" fill="#000"/>`;
  }
  // ouvertures : dessin habituel du plan, en noir (leurs dimensions sont écrites plus bas, avec les autres textes)
  const T0 = .1, baies = [];
  for (const op of opens(lid)) {
    const wu = wallUnder(op), ob = opBand(op), Tw = ob ? ob.T : wu ? Math.max(T0, (+wu.t || .07) + .25 * q * 2) : wallModel(lid).T.int;
    o += ob ? opSvg(ob.o, .25 * q, Tw, 'print') : opSvg(op, .25 * q, Tw, 'print');
    baies.push({ op, oc: ob ? ob.o : op, Tw });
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
  const B = built(lid);
  // trait de coupe, sous les textes ; ses repères A passent au-delà des chaînes de cotes
  if (cut) o += cutMarkSvg(cut, q, B && (cut.ax === 'x' ? [B.y0, B.y1] : [B.x0, B.x1]), REPERE * q);
  // textes : aucun n'en recouvre un autre (etiquettes, etiquettes.ts). D'abord les cotes posées par l'utilisateur, puis les noms des pièces, les dimensions des baies, enfin les cotes intérieures, là où il reste de la place.
  const E = etiquettes([...emprises(lid).H, ...emprises(lid).N], q), cotes = opt.dims ? dimsOf(lid).map(d => ({ d, g: dimGeo(d) })) : [];
  if (B) for (const [x0, y0, x1, y1] of [[B.x0, B.y0 - (CH2 + 3) * q, B.x1, B.y0 - 4 * q], [B.x0, B.y1 + 4 * q, B.x1, B.y1 + (CH2 + 3) * q], [B.x0 - (CH2 + 3) * q, B.y0, B.x0 - 4 * q, B.y1], [B.x1 + 4 * q, B.y0, B.x1 + (CH2 + 3) * q, B.y1]]) E.prend([x0, y0, x1, y1]); // les chaînes extérieures
  // cotes additionnelles posées avec l'outil Cote
  for (const { d, g } of cotes) {
    const [ax, ay] = g.A, [bx, by] = g.B, sg = Math.sign(+d.o || 0), t = 1.3 * q;
    if (sg) for (const [p, P] of [[d.a, g.A], [d.b, g.B]]) o += Ln(p[0] + g.n[0] * sg * 1.5 * q, p[1] + g.n[1] * sg * 1.5 * q, P[0] + g.n[0] * sg * 1.5 * q, P[1] + g.n[1] * sg * 1.5 * q, COTE * q);
    o += Ln(ax - g.u[0] * 2 * q, ay - g.u[1] * 2 * q, bx + g.u[0] * 2 * q, by + g.u[1] * 2 * q, COTE * q);
    const dx = (g.u[0] + g.n[0]) * t / Math.SQRT2 * 1.4, dy = (g.u[1] + g.n[1]) * t / Math.SQRT2 * 1.4;
    for (const [x, y] of [g.A, g.B]) o += Ln(x - dx, y - dy, x + dx, y + dy, TIRET * q);
    let ang = Math.atan2(g.u[1], g.u[0]) * 180 / Math.PI; if (ang > 89.5) ang -= 180; else if (ang < -90.5) ang += 180;
    const r = ang * Math.PI / 180, mx = (ax + bx) / 2 + Math.sin(r) * .9 * q, my = (ay + by) / 2 - Math.cos(r) * .9 * q;
    const lw = larg(n2(g.L)) * 1.9 * q, c = Math.abs(Math.cos(r)), z = Math.abs(Math.sin(r)), hx = (lw * c + 1.6 * q * z) / 2, hy = (lw * z + 1.6 * q * c) / 2, tx = mx + Math.sin(r) * .7 * q, ty = my - Math.cos(r) * .7 * q;
    E.prend([tx - hx, ty - hy, tx + hx, ty + hy]); if (c < .02 || z < .02) E.trait([Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by)]);
    o += Tf(0, 0, n2(g.L), { fs: 1.9 * q, tr: `translate(${mx} ${my}) rotate(${Math.round(ang * 100) / 100})` });
  }
  for (const { op, oc } of baies) { const w = +op.w || .8, sy = (OK[op.kind] || OK.porte).sym, pf = op.kind === 'pf', p = sy === 'leaf1' ? w : sy === 'leaf2' || pf ? w / 2 : 0, s = op.side || 1; if (p) E.battant(op.dir === 'h' ? [oc.x - w / 2, Math.min(oc.y, oc.y + s * p), oc.x + w / 2, Math.max(oc.y, oc.y + s * p)] : [Math.min(oc.x, oc.x + s * p), oc.y - w / 2, Math.max(oc.x, oc.x + s * p), oc.y + w / 2]) }
  // pièces : nom, surface, hauteur sous plafond
  const noms = [];
  for (const r of rs) {
    // limite des 1,80 m sous rampants (tirets), comme sur un plan de combles
    const bd = r.type !== 'exterieur' && tallBand(r);
    if (bd && bd.roof) for (const [p1, p2] of roofIso(r, netPts(r))) { o += Ln(p1[0], p1[1], p2[0], p2[1], .25 * q, ` stroke-dasharray="${3 * q} ${1.5 * q}"`);
      if (Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) > 1.2) { let an = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]) * 180 / Math.PI; if (an > 90) an -= 180; if (an < -90) an += 180; const mx = (p1[0] + p2[0]) / 2, my = (p1[1] + p2[1]) / 2; o += T(0, 0, 'h = 1,80', { fs: 1.6 * q, it: 1, a: 'middle', tr: `translate(${mx} ${my}) rotate(${an}) translate(0 ${-.8 * q})` }) } }
    else if (bd && bd !== 'none') { const NB = ptsBox(netPts(r)); for (const v of [bd.a, bd.b]) { const edge = bd.ax ? (Math.abs(v - NB.y0) < .01 || Math.abs(v - NB.y1) < .01) : (Math.abs(v - NB.x0) < .01 || Math.abs(v - NB.x1) < .01); if (edge) continue;
      const [x1, y1, x2, y2] = bd.ax ? [NB.x0, v, NB.x1, v] : [v, NB.y0, v, NB.y1]; o += Ln(x1, y1, x2, y2, .25 * q, ` stroke-dasharray="${3 * q} ${1.5 * q}"`);
      o += bd.ax ? T(NB.x0 + 2 * q, v - .8 * q, 'h = 1,80', { fs: 1.6 * q, it: 1 }) : T(0, 0, 'h = 1,80', { fs: 1.6 * q, it: 1, tr: `translate(${v - .8 * q} ${NB.y1 - 2 * q}) rotate(-90)` }) } }
    // au milieu du sol visible, comme à l'écran ; sinon à côté, plus petit ou tourné. Une pièce trop petite n'est que dans le tableau des surfaces.
    const [lx0, ly0] = rlabel(r), K = solBox(r), nom = up(r.n || (TYPES[r.type] || TYPES.autre).n), dehors = r.type === 'exterieur', f0 = rroom(r) * k > 9 ? 2.6 : 2;
    noms.push({ P: dehors ? rpts(r) : netPts(r), c: [lx0 + K.x + K.w / 2 - r.x - r.w / 2, ly0 + K.y + K.d / 2 - r.y - r.d / 2], nom, f0, m2: `${n2(netArea(r))} m²`, hsp: dehors ? '' : r.plaf || underRoof(r) ? `HSP ${n2(lowH(r))} à ${n2(hsp(r))}` : `HSP ${n2(hsp(r))}` });
  }
  for (const x of noms.sort((a, b) => polyArea(a.P) - polyArea(b.P))) {
    const e = E.nom(x, larg); if (!e) continue; const { f, c, rot, hsp: H1, m2: M1 } = e, tr = `translate(${c[0]} ${c[1]})${rot ? ' rotate(-90)' : ''}`;
    o += Tf(0, -.3 * q, x.nom, { fs: f * q, b: 1, tr }); if (M1) o += Tf(0, (f + .6) * q, x.m2, { fs: f * .85 * q, tr }); if (H1) o += Tf(0, (2 * f + .6) * q, x.hsp, { fs: Math.min(1.6, f * .7) * q, c: '#333', tr });
  }
  // dimensions des baies : du côté opposé au battant si possible
  for (const { op, oc, Tw } of baies) {
    const K = OK[op.kind] || OK.porte, w = +op.w || .8, lbl = `${Math.round(w * 100)}×${Math.round((+op.h || K.h) * 100)}` + (+op.sill > 0 ? ` all.${Math.round(+op.sill * 100)}` : '');
    const e = E.baie({ h: op.dir === 'h', c: [oc.x, oc.y], s: op.side || 1, w, T: Tw, vide: K.t === 'door' && !K.glass }, larg(lbl)); if (!e) continue;
    o += e.h ? Tf(e.c[0], e.c[1] + .35 * e.fs * q, lbl, { fs: e.fs * q }) : Tf(0, 0, lbl, { fs: e.fs * q, tr: `translate(${e.c[0] + .35 * e.fs * q} ${e.c[1]}) rotate(-90)` });
  }
  // cotes intérieures, sauf celles que l'utilisateur a déjà posées
  if (opt.inner) for (const r of rs) {
    if (r.type === 'exterieur') continue;
    const N = netPts(r), nb = ptsBox(N); if (N.length !== 4 || !N.every(([x, y]) => (Math.abs(x - nb.x0) < .002 || Math.abs(x - nb.x1) < .002) && (Math.abs(y - nb.y0) < .002 || Math.abs(y - nb.y1) < .002))) continue;
    for (const h of [true, false]) {
      const [a, b, u, v] = h ? [nb.x0, nb.x1, nb.y0, nb.y1] : [nb.y0, nb.y1, nb.x0, nb.x1], L = b - a;
      if (cotes.some(({ g }) => { const c = [(g.A[0] + g.B[0]) / 2, (g.A[1] + g.B[1]) / 2]; return Math.abs(g.u[h ? 0 : 1]) > .999 && Math.abs(g.L - L) < .02 && inPoly(c, N) })) continue;
      const at = E.cote(h, a, b, u, v, larg(n2(L)) * 1.7 * q, cut && (cut.ax === 'y') === h ? cut.at : null); if (at != null) o += chain([a, b], h ? 'h' : 'v', at, 0, k, 1.7, false);
    }
  }
  // chaînes de cotes extérieures : détail puis hors-tout, sur les quatre côtés
  if (B) {
    const c1 = CH1 * q, c2 = CH2 * q;
    for (const [side, dir, edge, sg, lo, hi] of [['n', 'h', B.y0, -1, B.x0, B.x1], ['s', 'h', B.y1, 1, B.x0, B.x1], ['w', 'v', B.x0, -1, B.y0, B.y1], ['e', 'v', B.x1, 1, B.y0, B.y1]]) {
      const v = facade(lid, B, side).filter(x => x > lo - .01 && x < hi + .01), det = [...new Set([lo, hi, ...v].map(x => Math.round(x * 100) / 100))];
      const two = det.length > 2, tc = cut && (cut.ax === 'x') === (dir === 'h') ? cut.at : null;
      o += chain([lo, hi], dir, edge + sg * (two ? c2 : c1), two ? edge + sg * (c1 - 2.5 * q) : edge, k, 2, true, tc); // ses attaches prolongent celles du détail
      if (two) o += chain(det, dir, edge + sg * c1, edge, k, 2, true, tc);
    }
  }
  return o;
}

// ------------------------------------------------------------------ planche
function northArrow(cx, cy, r, deg) {
  return `<g transform="translate(${cx} ${cy}) rotate(${+deg || 0})"><circle r="${r}" fill="none" stroke="#000" stroke-width=".25"/><path d="M0 ${-r * .95}L${r * .32} ${r * .55}L0 ${r * .3}Z" fill="#000"/><path d="M0 ${-r * .95}L${-r * .32} ${r * .55}L0 ${r * .3}Z" fill="#fff" stroke="#000" stroke-width=".25"/>${T(0, -r - 1.4, 'N', { fs: 3.2, a: 'middle', b: 1 })}</g>`;
}
function scaleBar(x, y, sc, maxW) {
  const k = 1000 / sc, L = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000].filter(m => m * k <= maxW).pop() || 1, n = L <= 2 ? L * 2 : 5, seg = L / n;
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
  o += T(px, y + 2, 'ORIENTATION', { fs: 2, b: 1 }) + northArrow(px + 9, y + 14, 6.5, opt.north) + T(px + 22, y + 2, 'ÉCHELLE', { fs: 2, b: 1 }) + (sc ? T(px + 22, y + 8, `1:${sc}`, { fs: 4.2, b: 1 }) + scaleBar(px + 22, y + 13, sc, cw - 34) : T(px + 22, y + 8, 'Sans échelle', { fs: 3, b: 1 }));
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
  if (v.code) { o += `<rect x="${X1 - 25}" y="${cy - 4.6}" width="21" height="6.4" rx="1" fill="#000"/>` + T(X1 - 14.5, cy, v.code, { fs: 3.4, b: 1, a: 'middle', c: '#fff' }) }
  o += T(px, cy, up(v.title), { fs: 3.4, b: 1 }); cy += 4.2;
  o += T(px, cy, v.ph || PHASES[P.phase] || P.phase || '', { fs: 2.4, b: v.ph ? 1 : 0 }); cy += 2.6;
  o += Ln(CX, cy, X1, cy, .25);
  const cells = [['Échelle', sc ? `1:${sc}` : '—'], ['Format', opt.fmt], ['Date', new Date().toLocaleDateString('fr-FR')], ['Indice', P.ind || 'A'], ['Planche', `${i + 1}/${N}`]], ws = [.17, .15, .28, .15, .25];
  let cx2 = CX; const gh = 9.5;
  cells.forEach(([a, b], j) => { const w = cw * ws[j]; if (j) o += Ln(cx2, cy, cx2, cy + gh, .25); o += T(cx2 + 1.8, cy + 3.2, a, { fs: 1.7, c: '#333' }) + T(cx2 + 1.8, cy + 7.6, b, { fs: 2.6, b: 1 }); cx2 += w });
  cy += gh; o += Ln(CX, cy, X1, cy, .25);
  o += T(px, cy + 3.6, v.note, { fs: 1.6 });
  o += T(px, cy + 6.4, 'Document établi avec Ma Réno — sans valeur d\'étude technique.', { fs: 1.6, c: '#333' });
  return o + '</svg>';
}
const LEG_PLAN = () => [
  [murHachure([[[0, 0], [10, 0], [10, 3.4], [0, 3.4]]], 1), 'Façade, mur porteur'],
  [Rc(0, .6, 10, 2.2, 0, '#000'), 'Mur intérieur, cloison'],
  [Rc(0, 0, 10, 3.4, .3, 'none', ' stroke-dasharray="2.4 1.2"'), 'Poutre (au-dessus du plan de coupe)'],
  [Rc(0, 0, 3.4, 3.4, .35, '#000'), 'Poteau'],
  [T(0, 2.6, '90×215', { fs: 1.8 }), 'Baie : largeur × hauteur (cm), allège']];

export function pageSvg(l, i, N, sc, opt) {
  const F = FMT[opt.fmt] || FMT.A3, k = 1000 / sc, A = area(F), cut = coupe(opt), e = cadre(l.id, k, cut?.ax);
  let body = '';
  if (e) {
    const cx = (A.x0 + A.x1 - e.x0 - e.x1) / 2, cy = (A.y0 + A.y1 - e.y0 - e.y1) / 2;
    body = `<g transform="translate(${cx} ${cy}) scale(${k})">${levelSvg(l, k, opt, cut)}</g>`;
  } else body = T((A.x0 + A.x1) / 2, (A.y0 + A.y1) / 2, 'Niveau vide', { fs: 4, a: 'middle', c: '#888' });
  const mid = (y, px, X1, yMax) => {
    let o = '';
    const rs = roomsOf(l.id), ins = rs.filter(r => r.type !== 'exterieur').sort((a, b) => netArea(b) - netArea(a)), ext = rs.filter(r => r.type === 'exterieur');
    const rowH = opt.fmt === 'A4' ? 3.6 : 4.1, tots = levels().length > 1 ? 4 : 2, maxRows = Math.max(2, Math.floor((yMax - y - 17 - tots * rowH) / rowH)); // 17 mm : titre du tableau et note
    const c2 = X1 - 5, c1 = X1 - 25, LS = levelSurf(l.id), HS = houseSurf();
    y += 6; o += T(px, y, 'SURFACES (m²)', { fs: 2.2, b: 1 }) + T(c1, y, 'nette', { fs: 1.8, a: 'end' }) + T(c2, y, 'habitable', { fs: 1.8, a: 'end' });
    y += 1.5; o += Ln(px, y, X1 - 5, y, .25);
    const list = [...ins, ...ext], show = list.length > maxRows ? list.slice(0, maxRows - 1) : list;
    for (const r of show) { const R = roomSurf(r); y += rowH; o += T(px, y - 1, (r.type === 'exterieur' ? '(ext.) ' : '') + (r.n || ''), { fs: 2.1, c: r.type === 'exterieur' ? '#555' : '#000' }) + T(c1, y - 1, n2(R.net), { fs: 2.1, a: 'end' }) + T(c2, y - 1, R.why ? '—' : n2(R.hab), { fs: 2.1, a: 'end' }) }
    if (show.length < list.length) { y += rowH; o += T(px, y - 1, `… et ${pl(list.length - show.length, 'autre')}`, { fs: 2, it: 1 }) }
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
const levelsMid = (extra, next) => (y, px, X1) => {
  let o = ''; const E = elevs(), c1 = X1 - 25, c2 = X1 - 5;
  y += 6; o += T(px, y, 'NIVEAUX', { fs: 2.2, b: 1 }) + T(c1, y, 'plancher', { fs: 1.8, a: 'end' }) + T(c2, y, 'hauteur', { fs: 1.8, a: 'end' });
  y += 1.5; o += Ln(px, y, X1 - 5, y, .25);
  const RM = roofModel(); if (RM) { y += 4.1; o += T(px, y - 1, 'Faîtage', { fs: 2.1 }) + T(c1, y - 1, alt(RM.ridge + RM.th), { fs: 2.1, a: 'end' }) }
  for (const l of levels().slice().reverse()) { y += 4.1; o += T(px, y - 1, l.n, { fs: 2.1 }) + T(c1, y - 1, alt(E[l.id]), { fs: 2.1, a: 'end' }) + T(c2, y - 1, n2(+l.h || 2.5), { fs: 2.1, a: 'end' }) }
  y += 1.5; o += Ln(px, y, X1 - 5, y, .25);
  for (const t of ['Altitudes relatives au plancher du rez-de-chaussée (±0,00),', 'non rattachées au NGF. Toiture schématique à deux pans,', 'pente et débords à relever sur place.', ...(extra || [])]) { y += 2.8; o += T(px, y, t, { fs: 1.6, it: 1, c: '#333' }) }
  return next ? o + next(y + 3, px, X1) : o;
};
/** Hauteur libre (mm) sous le tableau des niveaux, dans la colonne d'une planche de façades. */
const sideFree = F => (F.h - 10 - F.cart - (10 + 6 * 5.6) - 4) - (10 + 6 + 28) - (6 + 1.5 + 4.1 * (levels().length + (roofModel() ? 1 : 0)) + 1.5 + 3 * 2.8 + 3);
/** Place un dessin en mètres (box h0..h1, z0..z1) centré dans un cadre de page (mm), repères d'altitude à droite. */
const MK = d => 4.5 + 1.9 * Math.max(...d.marks.map(m => larg(`${alt(m.z)}  ${m.t}`))); // largeur des repères d'altitude (mm)
const taille = (d, k) => ({ w: (d.box.h1 - d.box.h0) * k + MK(d), h: (d.box.z1 - d.box.z0) * k + 2 });
const fits = (d, k, W, H) => { const t = taille(d, k); return t.w <= W && t.h <= H };
const place = (d, k, x0, y0, x1, y1) => { const { w, h } = taille(d, k), ox = (x0 + x1) / 2 - w / 2 - d.box.h0 * k, oy = (y0 + y1) / 2 - h / 2 + 2 + d.box.z1 * k; return `<g transform="translate(${ox} ${oy}) scale(${k})">${d.svg}${marksSvg(d.marks, d.box.h1, 1 / k)}</g>` };
/** Zone d'une planche de façades, de coupe ou de toiture (mm). */
const vues = (F, bas) => ({ X0: 24, Y0: 14, X1: F.w - 10 - F.col - 4, Y1: F.h - bas });
/** Mises en page des façades, de la préférée à la dernière : [échelle, nombre de planches au plus]. */
const LAYS = [[50, 1], [75, 1], [100, 1], [50, 2], [75, 2], [100, 2], ...SCALES.slice(3).flatMap(s => [[s, 1], [s, 2], [s, 4]])];
const TITRE = 13; // hauteur (mm) du titre sous chaque façade
/** Façades rangées par lignes, dans l'ordre, sans jamais sortir de la zone : [planche : [ligne : [façade]]], ou null si l'une est trop grande. */
function ranger(ds, k, W, H) {
  const out = []; let page = null, row = null, rw = 0, ph = 0;
  for (const x of ds) {
    const t = { ...taille(x.d, k) }; t.h += TITRE; if (t.w > W || t.h > H) return null;
    const rh = row ? Math.max(row.h, t.h) : 0;
    if (row && rw + 8 + t.w <= W && ph - row.h + rh <= H) { ph += rh - row.h; row.h = rh; row.push(x); rw += 8 + t.w }
    else { if (!page || ph + t.h > H) { out.push(page = []); ph = 0 } page.push(row = [x]); row.h = t.h; rw = t.w; ph += t.h }
  }
  return out;
}
/** Quelles mises en page conviennent, dans l'ordre de LAYS (planches avant / après à la même échelle). */
export function elevLay(opt, F) { return elevSheets(opt, F, null, true) }
/** mz : menuiseries changées à repérer ({ L, ph }), avec leur tableau dans la colonne s'il y tient. */
function elevSheets(opt, F, force = null, probe = false, mz = null) {
  const sides = ['s', 'n', 'e', 'w'], { X0, Y0, X1, Y1 } = vues(F, 13), W = X1 - X0, H = Y1 - Y0;
  const ds0 = sides.map(sd => ({ sd, d: elevation(sd, .01) })).filter(x => x.d);
  if (!ds0.length) return [];
  const ok = ([sc, n]) => { const R = ranger(ds0, 1000 / sc, W, H); return !!R && R.length <= n };
  if (probe) return LAYS.map(ok);
  const lay = LAYS[force ?? LAYS.findIndex(ok)] || LAYS.at(-1), sc = lay[0], k = 1000 / sc, q = 1 / k;
  const rep = mz ? repMap(mz.L, mz.ph) : {}, ds = sides.map(sd => ({ sd, d: elevation(sd, q, rep) })).filter(x => x.d), out = [];
  const leg = [[Rc(0, 0, 10, 3.4, .5, '#fff'), 'Mur vu'], [Rc(1, 0, 8, 3.4, .5, '#fff') + Rc(1.6, .5, 6.8, 2.4, .25, 'none'), 'Menuiserie (fenêtre, porte)'], [Rc(0, 0, 10, 3.4, .5, '#e9e9e9'), 'Toiture'], [Rc(0, 0, 10, 3.4, .25, 'none', ' stroke-dasharray="2 1.2"'), 'Partie enterrée'], [Ln(0, 1.7, 10, 1.7, .7), 'Terrain (approché)']];
  if (mz && mz.L.length) leg.push([`<circle cx="5" cy="1.7" r="1.7" fill="${mz.ph === 'existant' ? '#fff' : '#000'}" stroke="#000" stroke-width=".3"/>` + T(5, 2.5, '1', { fs: 2.2, b: 1, a: 'middle', c: mz.ph === 'existant' ? '#000' : '#fff' }), 'Menuiserie changée (voir le tableau)']);
  for (const page of ranger(ds, k, W, H) || ds.map(x => [[x]])) {
    let body = '', y = Y0; const gy = Math.max(0, H - page.reduce((a, r) => a + (r.h || 0), 0)) / page.length;
    for (const row of page) {
      const h = (row.h || H) - TITRE, gx = (W - row.reduce((a, x) => a + taille(x.d, k).w, 0)) / row.length; let x0 = X0; y += gy / 2;
      for (const { sd, d } of row) {
        const w = taille(d, k).w, c = x0 + gx / 2 + (w - MK(d)) / 2, hd = taille(d, k).h; // posées sur la même ligne de sol
        body += place(d, k, x0 + gx / 2, y + h - hd, x0 + gx / 2 + w, y + h);
        body += T(c, y + h + 5.5, up('Façade ' + sideName(sd, opt.north)), { fs: 3.2, b: 1, a: 'middle' }) + T(c, y + h + 9, `Échelle 1:${sc}`, { fs: 2, a: 'middle' });
        x0 += w + gx;
      }
      y += h + TITRE + gy / 2;
    }
    out.push({ sc, p: { title: 'Façades', view: '', body, mid: levelsMid([], mz && tabFits(mz.L, sideFree(F)) ? sideTab(mz.L) : null), legend: leg, note: 'Altitudes en mètres. Façades nommées d\'après la flèche du Nord.' } });
  }
  return out;
}
function sectSheet(opt, F) {
  const cut = cutDef(opt); if (!cut) return null;
  const { X0, Y0, X1, Y1 } = vues(F, 25), W = X1 - X0, H = Y1 - Y0;
  const d0 = section(cut, .01); if (!d0) return null;
  const sc = SCALES.find(s => fits(d0, 1000 / s, W, H)) || SCALES.at(-1), k = 1000 / sc, q = 1 / k;
  const d = section(cut, q);
  d.svg = `<defs><pattern id="hps" width="${1.4 * q}" height="${1.4 * q}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${1.4 * q}" height="${1.4 * q}" fill="#fff"/><path d="M0 0V${1.4 * q}" stroke="#000" stroke-width="${.13 * q}"/></pattern></defs>` + d.svg;
  const leg = [[Rc(0, 0, 10, 3.4, .5, '#fff') + hatchRect([0, 1.7], [10, 1.7], 3.4, 1), 'Élément coupé (mur, plancher, toit)'], [Rc(0, .6, 10, 2.2, 0, '#000'), 'Cloison coupée'], [Ln(0, 1.7, 10, 1.7, .5), 'Plafond sous rampants'], [Ln(0, 1.7, 10, 1.7, .7), 'Terrain (approché)']];
  return { sc, p: { title: 'Coupe A-A', view: 'COUPE A-A', body: place(d, k, X0, Y0, X1, Y1), mid: levelsMid(['Trait de coupe repéré A-A sur les plans.']), legend: leg, note: 'Altitudes en mètres, relatives au rez-de-chaussée.' } };
}
/** Plan de toiture (vue de dessus) dans l'état courant : pans, faîtage et arêtiers, pentes, fenêtres de toit. */
function roofPlanSheet(opt, F) {
  const G = roofGeom(); if (!G) return null;
  const { X0, Y0, X1, Y1 } = vues(F, 25), W = X1 - X0, H = Y1 - Y0, b = G.box, bw = b.x1 - b.x0 + 3, bh = b.y1 - b.y0 + 3;
  const sc = SCALES.find(s => bw * 1000 / s <= W && bh * 1000 / s <= H) || SCALES.at(-1), k = 1000 / sc, q = 1 / k;
  const wins = roofWins(), FP = footprintPlan().P;
  let svg = FP.map(P => `<path d="M${P.map(p => p.join(' ')).join('L')}Z" fill="none" stroke="#000" stroke-width="${.3 * q}" stroke-dasharray="${1.6 * q} ${1 * q}"/>`).join('') + roofTopSvg(G, wins, q);
  // cotes hors tout
  const dy = b.y1 + 1.2, dx = b.x1 + 1.2, L = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#000" stroke-width="${.25 * q}"/>`, tk = (x, y) => L(x - .07, y + .07, x + .07, y - .07);
  svg += L(b.x0, dy, b.x1, dy) + tk(b.x0, dy) + tk(b.x1, dy) + T((b.x0 + b.x1) / 2, dy - .25, (b.x1 - b.x0).toFixed(2).replace('.', ','), { fs: 2.4 * q, a: 'middle' });
  svg += L(dx, b.y0, dx, b.y1) + tk(dx, b.y0) + tk(dx, b.y1) + T(dx - .25, (b.y0 + b.y1) / 2, (b.y1 - b.y0).toFixed(2).replace('.', ','), { fs: 2.4 * q, a: 'middle', tr: `rotate(-90 ${dx - .25} ${(b.y0 + b.y1) / 2})` });
  const ox = (X0 + X1) / 2 - ((b.x0 + b.x1) / 2) * k, oy = (Y0 + Y1) / 2 - ((b.y0 + b.y1) / 2) * k;
  const body = `<g transform="translate(${ox} ${oy}) scale(${k})">${svg}</g>`;
  const mat = matTxt(roofMat(), roofTei()), n = wins.length;
  const leg = [[Rc(0, 0, 10, 3.4, .5, '#f1f1f1'), 'Pan de toiture'], [Rc(2.5, 0, 5, 3.4, .4, '#9aa4ae'), 'Fenêtre de toit (l × h en cm)'], [Ln(0, 1.7, 10, 1.7, .3) + `<path d="M10 1.7L8.4 1L8.4 2.4Z"/>`, 'Sens de la pente'], [Ln(0, 1.7, 10, 1.7, .3, ' stroke-dasharray="1.6 1"'), 'Contour de la maison (tous niveaux)']];
  return { sc, p: { title: 'Plan de toiture', view: 'PLAN DE TOITURE', body, mid: (y, px) => { let o = ''; y += 6; o += T(px, y, 'TOITURE', { fs: 2.2, b: 1 }); for (const t of [...(G.parts.length > 1 ? G.parts.slice(0, 6).map(p => `${p.n} : ${RTYPES[p.G.type].toLowerCase().replace(/ \(.*\)/, '')}${p.G.pente ? ' ' + degre(p.G.pente) : ''}`) : [RTYPES[G.type] + (G.type !== 'plat' ? `, pente ${degre(G.pente)}` : '')]), 'Couverture : ' + mat.toLowerCase(), n ? `${n} fenêtre${n > 1 ? 's' : ''} de toit` : 'Pas de fenêtre de toit', `Faîtage ${alt(G.top)}`]) { y += 3.4; o += T(px, y, t, { fs: 1.9, c: '#333' }) } return o }, legend: leg, note: 'Vue de dessus. Cotes hors tout en mètres, débords compris.' } };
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
// ------------------------------------------------------------------ plan de situation et plan de masse
const DA = F => ({ X0: 26, Y0: 16, X1: F.w - 10 - F.col - 6, Y1: F.h - 16 });
const siteLL = s => { const ky = Math.PI / 180 * 6378137, kx = ky * Math.cos(s.lat * Math.PI / 180); return [s.lon + (s.dx || 0) / kx, s.lat - (s.dy || 0) / ky] };
/** Les deux cartes de la planche de situation : grande au 1:5000, encart au 1:25000. */
export function situSpecs(F) {
  const { X0, Y0, X1, Y1 } = DA(F), w = (X1 - X0) * .63, h = Y1 - Y0 - 12, x2 = X0 + w + 8, w2 = X1 - x2, h2 = Math.min(w2 * 1.2, h * .55);
  return [{ sc: 5000, x: X0, y: Y0, w, h, t: 'Plan de situation' }, { sc: 25000, x: x2, y: Y0, w: w2, h: h2, t: 'Localisation' }];
}
/** Grande carte de la planche de situation (1:5000) : centre et taille, pour la réutiliser ailleurs. */
export function situMap(opt = popt()) { const s = site(); if (!s) return null; const F = FMT[opt.fmt] || FMT.A3, [lon, lat] = siteLL(s), m = situSpecs(F)[0]; return { lon, lat, w: m.w, h: m.h } }
/** Charge les fonds de carte nécessaires (plan de situation). Renvoie true si quelque chose a été chargé. */
export async function prepareMaps(opt = popt()) {
  const s = site(); if (!s || !opt.situ) return false; const F = FMT[opt.fmt] || FMT.A3, [lon, lat] = siteLL(s);
  let n = 0; await Promise.all(situSpecs(F).map(m => mapImg(mapKey(lon, lat, m.sc, m.w, m.h)) ? 0 : loadMap(lon, lat, m.sc, m.w, m.h).then(() => n++).catch(() => 0)));
  return n > 0;
}
const r3 = v => Math.round(v * 1000) / 1000;
const levelsCode = () => { const L = levels(), g = L.find(l => l.ground) || L[0], up2 = L.filter(l => l.o >= (g ? g.o : 0)), n = up2.length; if (!n) return ''; const c = /comble/i.test(up2[n - 1].n) || roomsOf(up2[n - 1].id).some(r => r.type === 'combles'); return n === 1 ? 'Plain-pied' : c ? (n === 2 ? 'R+C' : `R+${n - 2}+C`) : `R+${n - 1}` };
function situSheet(opt, F) {
  const s = site(); if (!s) return null;
  const [lon, lat] = siteLL(s), M = situSpecs(F), sel = s.data.parcels.filter(x => s.sel.includes(x.id));
  let body = '';
  M.forEach((m, j) => {
    const href = mapImg(mapKey(lon, lat, m.sc, m.w, m.h)), cx = m.x + m.w / 2, cy = m.y + m.h / 2;
    body += href ? `<image x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}" preserveAspectRatio="none" href="${href}"/>` : Rc(m.x, m.y, m.w, m.h, 0, '#eee') + T(cx, cy + 12, 'Fond de carte non chargé (connexion ?)', { fs: 2.6, a: 'middle', c: '#666' });
    if (!j) { const kk = 1000 / m.sc, f = q => [cx + (q[0] - (s.dx || 0)) * kk, cy + (q[1] - (s.dy || 0)) * kk]; body += `<svg x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}" viewBox="${m.x} ${m.y} ${m.w} ${m.h}" overflow="hidden">${pvSvg(1, f)}</svg>` }
    body += Rc(m.x, m.y, m.w, m.h, .35);
    const r = j ? 2.4 : 4;
    body += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#d00000" stroke-width=".7"/>` + Ln(cx - r - 3, cy, cx - r + 1, cy, .5).replace('#000', '#d00000') + Ln(cx + r - 1, cy, cx + r + 3, cy, .5).replace('#000', '#d00000') + Ln(cx, cy - r - 3, cx, cy - r + 1, .5).replace('#000', '#d00000') + Ln(cx, cy + r - 1, cx, cy + r + 3, .5).replace('#000', '#d00000');
    body += T(m.x, m.y + m.h + 5, up(m.t), { fs: j ? 2.6 : 3.4, b: 1 }) + T(m.x, m.y + m.h + (j ? 8.4 : 9), `Échelle 1:${m.sc.toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ')}`, { fs: 2 }) + T(m.x + m.w, m.y + m.h + 5, '© IGN — Plan IGN', { fs: 1.6, a: 'end', c: '#333' });
    if (j) body += scaleBar(m.x, m.y + m.h + 11.5, m.sc, m.w - 10);
  });
  const m2 = M[1]; let ty = m2.y + m2.h + 26;
  const line = (t, o = {}) => { body += T(m2.x, ty, t, { fs: 2.2, ...o }); ty += 4 };
  line('ADRESSE DU TERRAIN', { b: 1, fs: 2.2 }); ty += .5;
  for (const t of (opt.addr || s.label || '').split(/,\s*/)) line(t);
  ty += 2; line('RÉFÉRENCES CADASTRALES', { b: 1 }); ty += .5;
  for (const x of sel) line(`Section ${x.s} n° ${x.n} — ${x.c.toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ')} m²`);
  ty += 2; line('COORDONNÉES (WGS 84)', { b: 1 }); ty += .5; line(`${lat.toFixed(5).replace('.', ',')} N   ${Math.abs(lon).toFixed(5).replace('.', ',')} ${lon < 0 ? 'O' : 'E'}`);
  const mid = (y, px, X1) => { let o = ''; y += 6; o += T(px, y, 'SITUATION', { fs: 2.2, b: 1 }); for (const t of ['Le cercle rouge repère le terrain.', 'Plan IGN : fond cartographique de', 'l\'Institut national de l\'information', 'géographique et forestière.']) { y += 3.4; o += T(px, y, t, { fs: 1.9, c: '#333' }) } return o };
  const leg = [[`<circle cx="5" cy="1.7" r="1.6" fill="none" stroke="#d00000" stroke-width=".5"/>`, 'Emplacement du terrain']];
  return { sc: 5000, p: { title: 'Plan de situation', view: '', body, mid, legend: leg, note: ATTRIB, north: 0 } };
}
function masseSheet(opt, F) {
  const s = site(); if (!s) return null;
  const { X0, Y0, X1, Y1 } = DA(F), W = X1 - X0, H = Y1 - Y0 - 14, D = s.data, house = houseOnSite(s), sel = D.parcels.filter(x => s.sel.includes(x.id));
  const all = [...house.P, ...sel.flatMap(x => x.r.map(pts))]; if (!all.length) return null;
  let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9; for (const P of all) for (const [x, y] of P) { bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x); by1 = Math.max(by1, y) }
  const mg = 6, rw = bx1 - bx0 + 2 * mg, rh = by1 - by0 + 2 * mg;
  const sc = [100, 200, 500, 1000, 2000].find(v => rw * 1000 / v <= W && rh * 1000 / v <= H) || 2000, k = 1000 / sc, q = 1 / k;
  const vw = W / k, vh = H / k, cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2, vx0 = cx - vw / 2, vy0 = cy - vh / 2, inV = (x, y) => x > vx0 && x < vx0 + vw && y > vy0 && y < vy0 + vh;
  const path = P => 'M' + P.map(p => `${r3(p[0])} ${r3(p[1])}`).join('L') + 'Z', lpath = P => 'M' + P.map(p => `${r3(p[0])} ${r3(p[1])}`).join('L');
  let o = `<defs><clipPath id="mclip"><rect x="${vx0}" y="${vy0}" width="${vw}" height="${vh}"/></clipPath><pattern id="hpm" width="${1.2 * q}" height="${1.2 * q}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${1.2 * q}" height="${1.2 * q}" fill="#fff"/><path d="M0 0V${1.2 * q}" stroke="#000" stroke-width="${.3 * q}"/></pattern></defs><g clip-path="url(#mclip)">`;
  // voies
  for (const r of D.roads) o += `<path d="${lpath(pts(r.l))}" fill="none" stroke="#000" stroke-width="${r.w + .5 * q}" stroke-linecap="round" stroke-linejoin="round"/>`;
  for (const r of D.roads) o += `<path d="${lpath(pts(r.l))}" fill="none" stroke="#efefef" stroke-width="${r.w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  // parcellaire voisin
  for (const x of D.parcels) o += x.r.map(f => `<path d="${path(pts(f))}" fill="none" stroke="#777" stroke-width="${.15 * q}"/>`).join('');
  // bâti voisin (sans le bâtiment existant remplacé par la maquette)
  const base = baseBuilding(s);
  for (const b of D.bati) if (b !== base) o += b.r.map(f => `<path d="${path(pts(f))}" fill="#d9d9d9" stroke="#444" stroke-width="${.2 * q}"/>`).join('');
  // terrasses, maison
  for (const P of house.ext) o += `<path d="${path(P)}" fill="#fff" stroke="#000" stroke-width="${.25 * q}" stroke-dasharray="${1.5 * q} ${1 * q}"/>`;
  o += house.P.map(P => `<path d="${path(P)}" fill="none" stroke="#000" stroke-width="${1 * q}" stroke-linejoin="round"/>`).join('');
  o += house.P.map(P => `<path d="${path(P)}" fill="url(#hpm)" stroke="none"/>`).join('');
  // limites du terrain
  const E = selEdges(s), dash = ` stroke-dasharray="${5 * q} ${1.2 * q} ${.8 * q} ${1.2 * q}"`;
  for (const [a, b] of E) o += Ln(a[0], a[1], b[0], b[1], .5 * q, dash);
  const pc = centroid(sel.length ? pts(sel[0].r[0]) : [[cx, cy]]);
  const along = (a, b, txt, off, fs, extra = {}) => { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; if (ang > 90) ang -= 180; if (ang <= -90) ang += 180; const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L; const x = m[0] + nx * off, y = m[1] + ny * off; return T(x, y, txt, { fs, a: 'middle', tr: `rotate(${ang.toFixed(2)} ${x} ${y})`, ...extra }) };
  for (const [a, b] of E) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L * k < 9) continue; const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, out = (m[0] + nx - pc[0]) ** 2 + (m[1] + ny - pc[1]) ** 2 > (m[0] - nx - pc[0]) ** 2 + (m[1] - ny - pc[1]) ** 2 ? 1 : -1; o += along(a, b, n2(L), out * 1.6 * q + (out > 0 ? .7 * q : .1 * q), 1.9 * q, { c: '#333' }) }
  // distances aux limites
  for (const d of limitDims(s)) {
    const a = d.p, b = d.q, L = d.d, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, t = 1.1 * q;
    o += Ln(a[0], a[1], b[0], b[1], .18 * q);
    for (const p2 of [a, b]) o += Ln(p2[0] - (ux - uy) * t, p2[1] - (uy + ux) * t, p2[0] + (ux - uy) * t, p2[1] + (uy + ux) * t, .35 * q);
    if (L * k > 4) o += along(a, b, n2(L), -.8 * q, 2.1 * q, { b: 1 }); else o += T(b[0] + 1.5 * q, b[1], n2(L), { fs: 2.1 * q, b: 1 });
  }
  // noms de voies
  const named = new Map(); for (const r of D.roads) if (r.n) { const P = pts(r.l); for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (!inV(m[0], m[1])) continue; const cur = named.get(r.n); if (!cur || L > cur.L) named.set(r.n, { a, b, L }) } }
  for (const [n, g] of named) if (g.L * k > n.length * 2.4 * .55 + 4) o += along(g.a, g.b, up(n), -.85 * q, 2.4 * q, { it: 1 });
  // numéros des parcelles voisines
  for (const x of D.parcels) if (!s.sel.includes(x.id)) { const P = pts(x.r[0]), c = centroid(P); if (inV(c[0], c[1]) && Math.abs(polyArea(P)) * k * k > 120 && inPoly(c, P) && !house.P.some(Q => inPoly(c, Q))) o += T(c[0], c[1] + .7 * q, x.n, { fs: 2 * q, a: 'middle', c: '#555' }) }
  o += '</g>';
  // étiquette des parcelles du terrain : point libre le plus loin de la maison
  const HE = house.P.flatMap(P => P.map((p, i) => [p, P[(i + 1) % P.length]]));
  const dH = p => HE.reduce((m, [a, b]) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0; return Math.min(m, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)) }, 1e9);
  for (const x of sel) { const P = pts(x.r[0]); let bx = 1e9, by = 1e9, ex = -1e9, ey = -1e9; for (const [px, py] of P) { bx = Math.min(bx, px); by = Math.min(by, py); ex = Math.max(ex, px); ey = Math.max(ey, py) } let best = centroid(P), bd = -1; const st = Math.max(.5, (ex - bx) / 30); for (let y = by; y < ey; y += st) for (let x2 = bx; x2 < ex; x2 += st) { const pt = [x2, y]; if (!inPoly(pt, P) || house.P.some(Q => inPoly(pt, Q))) continue; const dd = Math.min(dH(pt), 6) + Math.min(...P.map((a, i) => { const b = P[(i + 1) % P.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / L2)) : 0; return Math.hypot(pt[0] - a[0] - t * dx, pt[1] - a[1] - t * dy) }), 4); if (dd > bd) { bd = dd; best = pt } } o += T(best[0], best[1], `${x.s} ${x.n}`, { fs: 3.2 * q, a: 'middle', b: 1 }) + T(best[0], best[1] + 3.6 * q, `${x.c.toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ')} m²`, { fs: 2.2 * q, a: 'middle' }) }
  // étiquette de la maison
  if (house.P.length) {
    const hb = house.P.flat(), hx = hb.reduce((a, p) => a + p[0], 0) / hb.length, hy = hb.reduce((a, p) => a + p[1], 0) / hb.length, RM = roofModel(), z = altSol(s);
    const t1 = `MAISON ${levelsCode()}`.trim(), t2 = RM ? `Faîtage ${alt(RM.ridge + RM.th)}` : '', t3 = z != null ? `±0,00 = env. ${z.toFixed(2).replace('.', ',')} NGF` : '';
    const lines = [[t1, 2.6, 1], [t2, 2, 0], [t3, 2, 0]].filter(l => l[0]), bw = Math.max(...lines.map(l => l[0].length * l[1] * .55)) + 3, bh = lines.length * 3.4 + 1.6;
    let lx = hx, ly = hy; const hX = hb.map(p => p[0]), hY = hb.map(p => p[1]), hw = (Math.max(...hX) - Math.min(...hX)) * k, hh = (Math.max(...hY) - Math.min(...hY)) * k;
    if (bw > hw * .85 || bh > hh * .85) { lx = Math.max(...hX) + (bw / 2 + 6) * q; ly = hy - (bh / 2 + 4) * q; o += Ln(hx, hy, lx - bw * q / 2, ly + bh * q / 2, .18 * q) + `<circle cx="${hx}" cy="${hy}" r="${.5 * q}" fill="#000"/>` }
    o += Rc(lx - bw * q / 2, ly - bh * q / 2, bw * q, bh * q, .25 * q, '#fff');
    lines.forEach(([t, f, b], i) => { o += T(lx, ly - bh * q / 2 + (2.9 + i * 3.4) * q, t, { fs: f * q, a: 'middle', b }) });
  }
  o += `<g clip-path="url(#mclip)">${pvSvg(q)}</g>`;
  const body = `<g transform="translate(${X0 - vx0 * k} ${Y0 - vy0 * k}) scale(${k})">${o}</g>` + Rc(X0, Y0, W, H, .35) + T(X0, Y0 + H + 6, 'PLAN DE MASSE', { fs: 4.2, b: 1 }) + Ln(X0, Y0 + H + 7.4, X0 + 40, Y0 + H + 7.4, .5) + T(X0, Y0 + H + 11.4, `Échelle 1:${sc}`, { fs: 2.6 });
  const tot = sel.reduce((a, x) => a + x.c, 0), Em = emprise(), HS = houseSurf(), z = altSol(s);
  const mid = (y, px, X1) => {
    let r = ''; const c2 = X1 - 5; y += 6; r += T(px, y, 'TERRAIN', { fs: 2.2, b: 1 }); y += 1.5; r += Ln(px, y, c2, y, .25);
    const row = (a, b, bo = 0) => { y += 4.1; r += T(px, y - 1, a, { fs: 2.1, b: bo }) + T(c2, y - 1, b, { fs: 2.1, a: 'end', b: bo }) };
    for (const x of sel) row(`Parcelle ${x.s} ${x.n}`, `${x.c.toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ')} m²`);
    row('Superficie du terrain', `${tot.toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ')} m²`, 1);
    y += 1.5; r += Ln(px, y, c2, y, .25);
    row('Emprise au sol de la maison', `${n2(Em)} m²`); row('Surface de plancher', `${n2(HS.sdp)} m²`); row('Emprise / terrain', tot ? `${Math.round(Em / tot * 100)} %` : '—');
    if (z != null) row('Altitude du sol (env.)', `${z.toFixed(2).replace('.', ',')} NGF`);
    y += 1.5; r += Ln(px, y, c2, y, .25);
    for (const t of ['Limites d\'après le plan cadastral (PCI), sans valeur', 'de bornage. Distances aux limites mesurées sur ce fond.', 'Altitude d\'après la BD TOPO (précision métrique).']) { y += 2.8; r += T(px, y, t, { fs: 1.6, it: 1, c: '#333' }) }
    return r;
  };
  const leg = [[Ln(0, 1.7, 10, 1.7, .5, ' stroke-dasharray="3 .8 .5 .8"'), 'Limite du terrain (cadastre)'], [Rc(0, 0, 10, 3.4, .6, '#fff') + hatchRect([0, 1.7], [10, 1.7], 3.4, 1), 'Maison (d\'après le plan)'], [Rc(0, 0, 10, 3.4, .2, '#d9d9d9'), 'Bâti voisin (BD TOPO)'], [Rc(0, .4, 10, 2.6, .3, '#efefef'), 'Voie'], [Ln(0, 1.7, 10, 1.7, .18) + Ln(-.6, 2.3, .6, 1.1, .35) + Ln(9.4, 2.3, 10.6, 1.1, .35), 'Distance à la limite (m)']];
  return { sc, p: { title: 'Plan de masse', view: '', body, mid, legend: leg, note: ATTRIB, north: 0 } };
}

export function pages(opt = popt()) {
  const L = printLevels(opt), F = FMT[opt.fmt] || FMT.A3, sc = pickScale(L.map(l => l.id), F, opt);
  const extra = [], pre = [];
  if (L.length && site()) { if (opt.situ) { const x = situSheet(opt, F); if (x) pre.push(x) } if (opt.masse) { const x = masseSheet(opt, F); if (x) pre.push(x) } }
  if (L.length && opt.elev) extra.push(...elevSheets(opt, F));
  if (L.length && opt.sect) { const S2 = sectSheet(opt, F); if (S2) extra.push(S2) }
  const N = pre.length + L.length + extra.length, P0 = pre.length;
  return { sc, L, svgs: [...pre.map((x, j) => sheet({ ...opt, north: 0 }, x.sc, j, N, x.p)), ...L.map((l, i) => pageSvg(l, P0 + i, N, sc, opt)), ...extra.map((x, j) => sheet(opt, x.sc, P0 + L.length + j, N, x.p))] };
}
/** Exécute fn comme si le plan était en mode « existant » ou « projet » (planches avant / après). */
export function withPhase(ph, fn) { const o = S.phase; S.phase = ph; try { return fn() } finally { S.phase = o } }
const PH_LBL = { existant: 'État existant', projet: 'État projeté' };
/**
 * Planches du dossier de déclaration préalable, numérotées comme le bordereau (DPC1, DPC2…).
 * D : pièces demandées ({ dpc2, dpc3, dpc4 }) ; les plans « avant / après » sont dessinés dans chaque état.
 */
export function dossierSpecs(opt = popt(), D = {}) {
  const F = FMT[opt.fmt] || FMT.A3, out = [], has = levels().some(l => roomsOf(l.id).length || wallsOf(l.id).length);
  const add = (ph, code, mk, north) => withPhase(ph, () => { const r = mk(); for (const x of [].concat(r || [])) out.push({ ...x, ph, code, north }) });
  if (site()) add('projet', 'DPC1', () => situSheet({ ...opt, situ: true }, F), 0);
  if (site() && D.dpc2) { add('existant', 'DPC2', () => masseSheet(opt, F), 0); add('projet', 'DPC2', () => masseSheet(opt, F), 0) }
  if (has && D.dpc3) add('projet', 'DPC3', () => sectSheet(opt, F));
  if (has && D.dpc4) { const fit = ['existant', 'projet'].map(ph => withPhase(ph, () => elevLay(opt, F))).filter(Array.isArray), i0 = LAYS.findIndex((_, i) => fit.every(f => !f.length || f[i])), li = i0 < 0 ? LAYS.length - 1 : i0;
    const L = menuiseries(); for (const ph of ['existant', 'projet']) add(ph, 'DPC4', () => elevSheets(opt, F, li, false, { L, ph }));
    if (!tabFits(L, sideFree(F))) add('projet', 'DPC4', () => tabSheets(L, DA(F)), 0);
    if (D.toit || roofChanges().any) { add('existant', 'DPC4', () => roofPlanSheet(opt, F)); add('projet', 'DPC4', () => roofPlanSheet(opt, F)) } }
  if (D.dpc5) { const x = aspectSheet(DA(F)); if (x) out.push({ ...x, ph: 'projet', code: 'DPC5', north: 0 }) }
  if (D.dpc6) { const x = insertSheet(DA(F)); if (x) out.push({ ...x, ph: 'projet', code: 'DPC6', north: 0 }) }
  for (const k of ['dpc7', 'dpc8']) if (D[k]) { const x = photoSheet(k, DA(F)); if (x) out.push({ ...x, ph: 'projet', code: PV[k].c, north: 0 }) }
  return out;
}
export const dossierPages = (opt = popt(), D = {}) => dossierSheets(opt, D).map(x => x.svg);
/** Planches du dossier avec leur nom : [{ svg, name }]. */
export function dossierSheets(opt = popt(), D = {}) {
  const sp = dossierSpecs(opt, D), N = sp.length;
  return sp.map((x, i) => { const ph = ['DPC1', 'DPC5', 'DPC6', 'DPC7', 'DPC8'].includes(x.code) ? '' : x.lbl || PH_LBL[x.ph]; return { name: [x.code + ', ' + x.p.title, ph].filter(Boolean).join(', '), svg: withPhase(x.ph, () => sheet(x.north === 0 ? { ...opt, north: 0 } : opt, x.sc, i, N, { ...x.p, code: x.code, ph })) } });
}
async function savePdf(svgs, fmt, title, file, after = null) {
  const F = FMT[fmt] || FMT.A3;
  toast('Préparation du PDF…', false);
  const [{ jsPDF }] = await Promise.all([import('jspdf'), import('svg2pdf.js')]);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: fmt.toLowerCase(), compress: true });
  const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:-99999px;top:0;width:10px;height:10px;overflow:hidden'; document.body.append(host);
  try {
    for (let i = 0; i < svgs.length; i++) {
      if (i) doc.addPage(fmt.toLowerCase(), 'landscape');
      host.innerHTML = svgs[i]; await doc.svg(host.firstElementChild, { x: 0, y: 0, width: F.w, height: F.h });
    }
  } finally { host.remove() }
  if (after) after(doc);
  doc.setProperties({ title, creator: 'Ma Réno' });
  doc.save(file.replace(/[\\/:*?"<>|]+/g, '-'));
}
/** PDF des plans du dossier de déclaration préalable. */
export async function downloadDossier(D, after = null) {
  const opt = popt(); if (site()) { toast('Chargement du fond de carte…', false); await prepareMaps({ ...opt, situ: true }) }
  await preparePhotos(); await prepareInsert(); await prepareAspect();
  const svgs = dossierPages(opt, D); if (!svgs.length) { toast('Rien à exporter : situez la maison et tracez ses pièces.', false); return }
  const name = meta().name || 'Ma maison';
  await savePdf(svgs, opt.fmt, `${name} — déclaration préalable, pièces graphiques`, `${name} - Dossier DP - pieces DPC.pdf`, after);
  toast(`Dossier prêt : ${svgs.length} planche${svgs.length > 1 ? 's' : ''}`, false);
}
/** Tableau des portes et fenêtres changées, seul, à donner au menuisier. */
export async function downloadMenuis() {
  const opt = { ...popt(), north: 0 }, L = menuiseries(); if (!L.length) { toast('Aucune porte ni fenêtre de façade à créer, à remplacer ou à supprimer.', false); return }
  const sp = tabSheets(L, DA(FMT[opt.fmt] || FMT.A3)), name = meta().name || 'Ma maison';
  await savePdf(withPhase('projet', () => sp.map((x, i) => sheet(opt, x.sc, i, sp.length, x.p))), opt.fmt, `${name} — portes et fenêtres`, `${name} - portes et fenetres.pdf`);
  toast('Portes et fenêtres téléchargées en PDF', false);
}
export async function downloadPdf() {
  const opt = popt(); if (site() && opt.situ) { toast('Chargement du fond de carte…', false); await prepareMaps(opt) }
  const { svgs, L, sc } = pages(opt), F = FMT[opt.fmt] || FMT.A3;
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
  const o0 = popt(); if (site() && o0.situ) prepareMaps(o0).then(n => { if (n && S.v.k === 'print') import('./panels').then(m => m.sheet()) });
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
  <label class="chkl"><input type="checkbox" data-pf="dims"${o.dims ? ' checked' : ''}${ro}> Cotes additionnelles (posées avec l'outil Cote)</label>
  <h3>Situation et plan de masse</h3>
  ${site() ? `<label class="chkl"><input type="checkbox" data-pf="situ"${o.situ ? ' checked' : ''}${ro}> Plan de situation (fond Plan IGN, 1:5000 et 1:25000)</label>
  <label class="chkl"><input type="checkbox" data-pf="masse"${o.masse ? ' checked' : ''}${ro}> Plan de masse (parcelle, bâti voisin, distances aux limites)</label>
  <button class="b w" data-gosite>Terrain et cadastre : ${esc(site().label)}</button>` : `<p class="note">Indiquez l'adresse du bien pour retrouver sa parcelle sur le cadastre et ajouter ces deux planches.</p><button class="b w" data-gosite>Situer la maison sur le cadastre</button>`}
  <h3>Façades et coupe</h3>
  <label class="chkl"><input type="checkbox" data-pf="elev"${o.elev ? ' checked' : ''}${ro}> Planche des façades (4 élévations)</label>
  <label class="chkl"><input type="checkbox" data-pf="sect"${o.sect ? ' checked' : ''}${ro}> Coupe A-A (trait de coupe reporté sur les plans)</label>
  ${o.sect ? `<div class="fg"><label>Sens de la coupe${sel('cutDir', { auto: 'Automatique (par l\'escalier)', x: 'Trait vertical sur le plan', y: 'Trait horizontal sur le plan' }, o.cutDir || 'auto')}</label>
   <label>Position (m, vide = auto)<input class="f" type="number" step=".1" inputmode="decimal" data-pf="cutAt" placeholder="auto" value="${esc(o.cutAt ?? '')}"${ro}></label></div>` : ''}
  <p class="note">L'échelle est choisie pour que tous les niveaux tiennent sur la planche (1:50 si possible, sinon 1:100). Nord : 0 = vers le haut du plan, sens des aiguilles d'une montre.</p>
  <p class="note">Cotes et surfaces sont prises aux faces des murs, d'après les épaisseurs du niveau (fiche du plan) : faites-les vérifier sur place avant de commander ou de construire. Façades et coupe sont déduites du plan (toiture schématique à deux pans, terrain supposé plat). Plan de situation et plan de masse viennent des données publiques de l'IGN.</p>`;
}
function setOpt(patch) { const M = meta(); commit('', () => put('meta', { ...M, id: 'house', print: { ...popt(), ...patch } })) }

export function init() {
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pdf],[data-plv],[data-pzoom],[data-pvx]'); if (!b) return; const d = b.dataset;
    if (d.pdf !== undefined) { downloadPdf().catch(err => { console.error(err); toast(echecPdf(), false) }); return }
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
