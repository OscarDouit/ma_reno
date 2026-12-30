// @ts-nocheck
/* Toiture de la maison : un seul modèle pour la 3D, les façades, la coupe, les quantités et le plan de toiture.
   Réglages (meta.roof) : forme (2 pans, 4 pans, 1 pan, toit plat), sens du faîtage, pente, débord,
   couverture existante et projetée, fenêtres de toit (chacune avec son état : existante, à créer, à supprimer).
   La toiture est faite de « pans de toit » (meta.roof.secs) : des rectangles dessinés sur le plan de toiture,
   chacun avec sa forme, son sens, sa pente, sa couverture et son état (existant, à créer, à supprimer).
   Tant qu'on ne les a pas dessinés, ils sont déduits de la maison : le rectangle du dernier niveau habité,
   plus un toit par extension sans étage au-dessus (réglages de meta.roof et meta.roof.ann).
   Coordonnées : x, y du plan (mètres), z vers le haut ; « faces » = polygones 3D [x, y, z]. */
import { C, elevs, levels, meta, roomsOf, rpts, S } from './state';
import { wallModel } from './thick';
import { inState } from './phase';
import { contourMaison, toitSuit } from './toit-contour';
import { polyArea } from './geom';

const RAD = Math.PI / 180;
/** « 35,5° ». */
export const degre = v => String(v).replace('.', ',') + '°';
export const RTYPES = { '2p': '2 pans', '4p': '4 pans (croupes)', '1p': '1 pan (appentis)', plat: 'Toit plat' };
/** Couvertures : [libellé, couleur, ancienne valeur gardée pour les maisons existantes mais plus proposée]. Les tuiles par forme, c'est ce que la mairie demande. */
export const RMATS = {
  ardoise: ['Ardoise naturelle', '#3d4552'], ardfc: ['Ardoise fibres-ciment', '#42474e'],
  tuilep: ['Tuile plate (petit moule)', '#8e4b35'], tuilepg: ['Tuile plate grand moule', '#94503a'],
  tecaille: ['Tuile plate écaille (bas arrondi)', '#97523a'], tvern: ['Tuile vernissée (losanges de Bourgogne)', '#7d3524'],
  tige: ['Tige de botte (tuile canal ancienne)', '#b26a45'], tcanp: ['Tuile canal, dessous plat', '#b0623f'], tromane: ['Tuile romane', '#a85a3c'],
  tmec: ['Tuile mécanique, plat et rond', '#a8583a'], tcote: ['Tuile mécanique à côte', '#a4553a'], tlos: ['Tuile mécanique losangée', '#a4553a'], tmars: ['Tuile mécanique, type Marseille', '#ab5a3b'], tpetit: ['Tuile mécanique, petit moule', '#9c5038'], tgrand: ['Tuile grand moule, faible galbe', '#8f4a35'], tflam: ['Tuile flamande, panne', '#9a4e36'],
  tuileb: ['Tuile béton', '#6f4a40'], tuile: ['Tuile terre cuite (forme à préciser)', '#a4553a', 1],
  tcanal: ['Tuile canal, tige de botte (tuile creuse)', '#b0623f', 1], tmeca: ['Tuile mécanique à emboîtement (à côtes, losangée)', '#a4553a', 1],
  lauze: ['Lauze (pierre)', '#8d867b'], bardeau: ['Bardeau de bois', '#94765a'], shingle: ['Bardeau bitumé (shingle)', '#4a4d50'],
  chaume: ['Chaume', '#9b8456'], zinc: ['Zinc', '#8c949b'], cuivre: ['Cuivre', '#7a4f3e'], bac: ['Bac acier', '#4b5157'], onde: ['Plaque ondulée fibres-ciment', '#9b9d9a'], solaire: ['Panneaux solaires intégrés', '#4b5157'], membrane: ['Membrane (toit plat)', '#5d6168'], vegetal: ['Toiture végétalisée', '#6f8f4f'],
};
/** Teintes de couverture, proposées selon le matériau. */
export const RTEI = { rouge: ['Rouge', '#a8492f'], vieilli: ['Rouge vieilli, nuancé', '#93583f'], brun: ['Brun', '#6b4132'], sable: ['Sablé, ocre', '#b98a5b'], ardoise: ['Ardoisé', '#41464f'], noir: ['Noir', '#2c2e32'], naturel: ['Naturel', '#8f979e'], quartz: ['Prépatiné quartz', '#7b8288'], anthra: ['Anthracite', '#3a3e43'] };
const TEIF = { tuile: ['rouge', 'vieilli', 'brun', 'sable', 'ardoise', 'noir'], ardfc: ['ardoise', 'noir'], zinc: ['naturel', 'quartz', 'anthra'], bac: ['anthra', 'ardoise', 'rouge', 'brun', 'sable'] };
export const roofTeis = k => TEIF[/^t/.test(k || '') ? 'tuile' : k] || [];
const okTei = (k, t) => !!t && roofTeis(k).includes(t);
/** « Tuile romane, rouge vieilli, nuancé ». */
export const matTxt = (k, t) => (RMATS[k]?.[0] || '') + (okTei(k, t) ? ', ' + RTEI[t][0].toLowerCase() : '');
export const matCol = (k, t) => (okTei(k, t) ? RTEI[t] : RMATS[k] || RMATS.ardoise)[1];
/** Couverture et teinte après travaux d'un pan gardé (matP / teiP vides : inchangé). */
export const secMatP = x => x.matP || x.mat;
export const secTeiP = x => x.teiP || (x.matP && x.matP !== x.mat ? '' : x.tei || '');
const secChg = x => (x.matP && x.matP !== x.mat) || (x.teiP && x.teiP !== (x.tei || ''));
/** Occultation d'une fenêtre de toit. */
export const RSHUT = { '': 'Non précisé', aucun: 'Aucune', roulant: 'Volet roulant extérieur', pare: 'Store pare-soleil extérieur', store: 'Store intérieur occultant' };
/** Teinte intérieure par défaut selon le matériau (codes de OCOL) ; habillage extérieur gris (standard des fabricants). */
export const rwColIn = w => w.col || (w.mat === 'bois' || w.mat === 'mixte' ? 'bois' : w.mat === 'alu' || w.mat === 'acier' ? '7016' : '9016');
export const rwColOut = w => w.colE || '7022';
export const RWIN = { '55x78': [.55, .78], '78x98': [.78, .98], '78x118': [.78, 1.18], '78x140': [.78, 1.4], '114x118': [1.14, 1.18], '134x98': [1.34, .98] };
/** Dimensions d'une fenêtre de toit (largeur, hauteur le long de la pente), tailles du commerce ou sur mesure (sz 'sur', cw / ch en m). */
export const winDims = w => w && w.sz === 'sur' ? [Math.min(2.5, Math.max(.3, +w.cw || .78)), Math.min(2.5, Math.max(.3, +w.ch || .98))] : RWIN[w && w.sz] || RWIN['78x98'];
/** « 78 × 98 » (cm). */
export const winLabel = (w, sep = ' × ') => { const [a, b] = winDims(w); return Math.round(a * 100) + sep + Math.round(b * 100) };
const DEF = { type: '2p', dir: 'auto', flip: false, pente: 40, deb: .45, mat: 'ardoise', matP: '', win: [] };

export const roofCfg = () => { const r = { ...DEF, ...(meta().roof || {}) }; if (r.type === 'plat') r.deb = Math.min(r.deb, .1); if (ROOFLIVE.win) r.win = ROOFLIVE.win; return r };
/** Couverture du toit principal dans l'état courant (ou ph). */
export const roofMat = (ph = S.phase) => { const m = mainSec(); return ph === 'projet' && m && m.matP ? m.matP : m ? m.mat : roofCfg().mat };
export const roofTei = (ph = S.phase) => { const m = mainSec(); return !m ? '' : ph === 'projet' && m.ph !== 'neuf' ? secTeiP(m) : m.tei || '' };
const curPh = () => S.phase || 'existant';
/** Fenêtres de toit visibles dans l'état courant. */
export const roofWins = (ph = curPh()) => roofCfg().win.filter(w => inState(w.ph || 'garde', ph));
/** La toiture change-t-elle entre existant et projet ? */
export function roofChanges() {
  const c = roofCfg(), nw = c.win.filter(w => w.ph === 'neuf'), dw = c.win.filter(w => w.ph === 'demol'), SC = roofSecs(), m = mainSec();
  const matS = SC.filter(x => x.ph !== 'neuf' && x.ph !== 'demol' && secChg(x));
  const secs = SC.filter(x => x.ph === 'demol' || (x.ph === 'neuf' && !x.ext));
  return { neuf: nw, demol: dw, mat: matS.length > 0, matS, secs, main: !!(m && m.ph !== 'neuf' && secChg(m)), any: nw.length + dw.length + matS.length + secs.length > 0 };
}

/** Niveau de combles : sous le toit (nom « Combles » / « Grenier », ou pièces toutes sous rampants ou de type combles). */
export function isAttic(l) {
  if (!l) return false; const R = roomsOf(l.id).filter(r => r.type !== 'exterieur');
  // des combles sont sous le toit : un niveau qui a des pièces ou des murs au-dessus de lui n'en est jamais
  const L = levels(), i = L.findIndex(m => m.id === l.id);
  if (i >= 0 && L.slice(i + 1).some(m => roomsOf(m.id).some(r => r.type !== 'exterieur') || Object.values(C.walls || {}).some(w => w.lvl === m.id))) return false;
  return /comble|grenier/i.test(l.n || '') || (R.length > 0 && R.every(r => r.plaf || r.type === 'combles'));
}
/** Hauteur des murs d'un niveau de combles (murets sous rampants) ; null pour un niveau ordinaire. */
export function atticH(l) {
  if (!isAttic(l)) return null; const R = roomsOf(l.id).filter(r => r.type !== 'exterieur' && (r.plaf || (r.lo != null && r.lo !== ''))), L = levels();
  if (L[L.length - 1] && L.filter(m => roomsOf(m.id).some(r => r.type !== 'exterieur') && !isAttic(m)).length === 0) return null;
  return R.length ? Math.min(...R.map(r => r.lo != null && r.lo !== '' ? +r.lo : .8)) : .8;
}
/** Niveau qui porte le toit : le plus haut niveau habité qui n'est pas des combles. */
export const topLevel = () => { const L = levels().filter(l => roomsOf(l.id).some(r => r.type !== 'exterieur')), N = L.filter(l => !isAttic(l)); return N[N.length - 1] || L[L.length - 1] || null };

// ------------------------------------------------------------------ extensions et annexes
/** Réglages du toit d'une annexe (par défaut : appentis adossé à la maison, 15°, couverture de la maison). */
export const annCfg = key => { const R = meta().roof || {}; const c = { type: '1p', dir: 'auto', flip: false, pente: 15, deb: .3, mat: R.mat || 'ardoise', matP: '', ...((R.ann || {})[key] || {}) }; if (c.type === 'plat') c.deb = Math.min(c.deb, .1); return c };
const bboxOf = P => ({ x0: Math.min(...P.map(p => p[0])), x1: Math.max(...P.map(p => p[0])), y0: Math.min(...P.map(p => p[1])), y1: Math.max(...P.map(p => p[1])) });
/** Part d'une pièce couverte par des polygones (échantillonnage). */
function coverRatio(r, U) {
  const P = rpts(r), b = bboxOf(P); let n = 0, k = 0;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const pt = [b.x0 + (b.x1 - b.x0) * (i + .5) / 6, b.y0 + (b.y1 - b.y0) * (j + .5) / 6]; if (!inPoly2(pt, P)) continue; n++; if (U.some(Q => inPoly2(pt, Q))) k++ }
  return n ? k / n : 1;
}
/** Parties de la maison sans niveau au-dessus (véranda, garage, avancée) : un toit chacune. */
export function annexes() {
  const L = levels(), E = elevs(), top = topLevel(), out = []; if (!top) return out;
  const live = l => roomsOf(l.id).filter(r => r.type !== 'exterieur');
  L.forEach((l, li) => {
    if (l.id === top.id || isAttic(l) || (E[l.id] ?? 0) < -.05) return;
    const U = L.slice(li + 1).filter(m => !isAttic(m)).flatMap(m => live(m).map(rpts)), R = live(l).filter(r => coverRatio(r, U) < .2);
    if (!R.length) return;
    const G = groupes(R);
    const ow = wallModel(l.id).outer, others = [...live(l).filter(r => !R.includes(r)).map(rpts), ...U];
    for (const g of G) {
      const b0 = g.b, pts = [[b0.x0, b0.y0], [b0.x1, b0.y1], ...ow.filter(p => p[0] > b0.x0 - .45 && p[0] < b0.x1 + .45 && p[1] > b0.y0 - .45 && p[1] < b0.y1 + .45)], b = bboxOf(pts);
      // côté adossé à la maison
      const side = { x0: t => [b.x0 - .35, b.y0 + (b.y1 - b.y0) * t], x1: t => [b.x1 + .35, b.y0 + (b.y1 - b.y0) * t], y0: t => [b.x0 + (b.x1 - b.x0) * t, b.y0 - .35], y1: t => [b.x0 + (b.x1 - b.x0) * t, b.y1 + .35] };
      let adj = null, best = 1; for (const [k, f] of Object.entries(side)) { const n = [.15, .35, .5, .65, .85].filter(t => others.some(Q => inPoly2(f(t), Q))).length; if (n > best) { best = n; adj = k } }
      const big = g.rs.slice().sort((p, q) => (q.w * q.d || 0) - (p.w * p.d || 0))[0];
      out.push({ key: big.id, lvl: l.id, rs: g.rs, b, zb: E[l.id] + (+l.h || 2.5), adj, name: g.rs.map(r => r.n).filter(Boolean).join(', ') || 'Extension', neuf: g.rs.every(r => r.ph === 'neuf') });
    }
  });
  return out;
}

/** Toit d'un rectangle b posé à zb. o.r : repère du toit ('main' ou clé d'annexe) ; o.adj : côté adossé (appentis). */
function rectRoof(b, zb, cfg, o0 = {}) {
  const { x0, x1, y0, y1 } = b, adj = o0.adj, ph = o0.ph || curPh();
  let along = cfg.dir === 'x' ? true : cfg.dir === 'y' ? false : (x1 - x0) >= (y1 - y0), flip = !!cfg.flip;
  if (cfg.type === '4p') along = (x1 - x0) >= (y1 - y0);
  if (adj && cfg.dir === 'auto' && cfg.type === '1p') { along = adj[0] === 'y'; flip = adj[1] === '0' }
  if (adj && cfg.dir === 'auto' && cfg.type === '2p') along = adj[0] === 'x';
  const A = along ? [x0, x1] : [y0, y1], B = along ? [y0, y1] : [x0, x1], L = A[1] - A[0], W = B[1] - B[0];
  const o = Math.max(0, +cfg.deb || 0), t = Math.tan(Math.max(0, Math.min(75, cfg.type === 'plat' ? 0 : +cfg.pente || 0)) * RAD), th = .22;
  const P = (a, b, z) => along ? [a, b, z] : [b, a, z];
  const col = ph === 'projet' && cfg.ph !== 'neuf' ? matCol(secMatP(cfg), secTeiP(cfg)) : matCol(cfg.mat, cfg.tei), mk = ph === 'projet' && cfg.ph !== 'neuf' ? secMatP(cfg) : cfg.mat, r = o0.r || 'main', deg = cfg.type === 'plat' ? 0 : +cfg.pente;
  const faces = [], pans = [];
  const pan = (pts, e0, U, D, tt = t) => { const pn = { k: 'pan', P: pts.map(q => P(...q)), e0: P(...e0), U: along ? U : [U[1], U[0]], D: along ? D : [D[1], D[0]], t: tt, li: pans.length, r, col, mk, deg: tt === t ? deg : Math.round(Math.atan(tt) / RAD) }; pans.push(pn); faces.push(pn) };
  const wall = pts => faces.push({ k: 'wall', P: pts.map(q => P(...q)), r });
  const zT = zb + th;
  // pas de débord du côté où le toit bute contre un autre pan de toit (o0.cut : côtés x0, x1, y0, y1)
  const cut = o0.cut || {}, cA = along ? [cut.x0, cut.x1] : [cut.y0, cut.y1], cB = along ? [cut.y0, cut.y1] : [cut.x0, cut.x1];
  const oa0 = cA[0] ? 0 : o, oa1 = cA[1] ? 0 : o, ob0 = cB[0] ? 0 : o, ob1 = cB[1] ? 0 : o;
  let ridge = zT, eave = zT - o * t, bm = (B[0] + B[1]) / 2;
  // toit qui suit la maison : un faîtage, une pente, chaque pan s'arrête au contour des murs
  const M = cfg.type === '2p' && cfg.suit ? contourMaison(o0.lid, b) : [];
  let box = { x0: x0 - (cut.x0 ? 0 : o), x1: x1 + (cut.x1 ? 0 : o), y0: y0 - (cut.y0 ? 0 : o), y1: y1 + (cut.y1 ? 0 : o) };
  const rid = () => B[0] + W * Math.max(.15, Math.min(.85, cfg.rid != null && cfg.rid !== '' ? +cfg.rid : .5));
  if (M.length) {
    bm = rid(); const k = along ? 1 : 0, R = toitSuit({ M, b, k, bm, t, o, zb, th, zw: o0.zw, cut, plus: o0.plus }); box = R.box; ridge = R.ridge;
    const a = k ? [box.x0, box.x1] : [box.y0, box.y1], e = k ? [box.y0, box.y1] : [box.x0, box.x1], z = v => R.H(k ? [0, v] : [v, 0]);
    for (const { s, li, P: q } of R.pans) { pan(q.map(p => [p[1 - k], p[k], p[2]]), s < 0 ? [a[0], e[0], z(e[0])] : [a[1], e[1], z(e[1])], [-s, 0], [0, -s]); Object.assign(pans.at(-1), { li, suit: 1 }) }
    for (const q of R.murs) faces.push({ k: 'wall', P: q, r });
    eave = Math.min(...pans.flatMap(p => p.P.map(q => q[2])));
  } else if (cfg.type === '2p') {
    // faîtage décalé (toit dissymétrique) : égouts à la même hauteur, la pente réglée vaut pour le côté le plus court
    bm = rid();
    const w0 = bm - B[0], w1 = B[1] - bm, hR = Math.min(w0, w1) * t, t0 = hR / w0, t1 = hR / w1;
    const e0 = zT - ob0 * t0, e1 = zT - ob1 * t1;
    ridge = zT + hR; eave = Math.min(e0, e1);
    pan([[A[0] - oa0, B[0] - ob0, e0], [A[1] + oa1, B[0] - ob0, e0], [A[1] + oa1, bm, ridge], [A[0] - oa0, bm, ridge]], [A[0] - oa0, B[0] - ob0, e0], [1, 0], [0, 1], t0);
    pan([[A[1] + oa1, B[1] + ob1, e1], [A[0] - oa0, B[1] + ob1, e1], [A[0] - oa0, bm, ridge], [A[1] + oa1, bm, ridge]], [A[1] + oa1, B[1] + ob1, e1], [-1, 0], [0, -1], t1);
    for (const a of A) wall([[a, B[0], zb], [a, bm, ridge - th], [a, B[1], zb]]);
  } else if (cfg.type === '4p') {
    const h = Math.min(L, W) / 2; ridge = zT + h * t;
    const r0 = A[0] + h, r1 = A[1] - h;
    pan([[A[0] - o, B[0] - o, eave], [A[1] + o, B[0] - o, eave], [r1, bm, ridge], [r0, bm, ridge]], [A[0] - o, B[0] - o, eave], [1, 0], [0, 1]);
    pan([[A[1] + o, B[1] + o, eave], [A[0] - o, B[1] + o, eave], [r0, bm, ridge], [r1, bm, ridge]], [A[1] + o, B[1] + o, eave], [-1, 0], [0, -1]);
    pan([[A[0] - o, B[1] + o, eave], [A[0] - o, B[0] - o, eave], [r0, bm, ridge]], [A[0] - o, B[1] + o, eave], [0, -1], [1, 0]);
    pan([[A[1] + o, B[0] - o, eave], [A[1] + o, B[1] + o, eave], [r1, bm, ridge]], [A[1] + o, B[0] - o, eave], [0, 1], [-1, 0]);
  } else if (cfg.type === '1p') {
    const lo = flip ? B[1] : B[0], hi = flip ? B[0] : B[1], s = flip ? -1 : 1, zh = zT + W * t, ol = (flip ? cB[1] : cB[0]) ? 0 : o, oh = (adj && cfg.dir === 'auto') || (flip ? cB[0] : cB[1]) ? 0 : o;
    eave = zT - ol * t; ridge = zh + oh * t; bm = hi;
    const a0 = A[0] - oa0, a1 = A[1] + oa1;
    pan([[a0, lo - s * ol, eave], [a1, lo - s * ol, eave], [a1, hi + s * oh, ridge], [a0, hi + s * oh, ridge]], [s > 0 ? a0 : a1, lo - s * ol, eave], [s, 0], [0, s]);
    for (const a of A) wall([[a, lo, zb], [a, hi, zh - th], [a, hi, zb]]);
    if (!oh || !adj) wall([[A[0], hi, zb], [A[1], hi, zb], [A[1], hi, zh - th], [A[0], hi, zh - th]]);
  } else {
    const zf = zb + .3, ac = .35; ridge = zf + ac; eave = zf;
    pan([[A[0], B[0], zf], [A[1], B[0], zf], [A[1], B[1], zf], [A[0], B[1], zf]], [A[0], B[0], zf], [1, 0], [0, 1]);
    for (const [a0, b0, a1, b1] of [[A[0], B[0], A[1], B[0]], [A[1], B[0], A[1], B[1]], [A[1], B[1], A[0], B[1]], [A[0], B[1], A[0], B[0]]]) wall([[a0, b0, zb], [a1, b1, zb], [a1, b1, zf + ac], [a0, b0, zf + ac]]);
  }
  const key = (p, q) => [p, q].map(v => v.map(n => n.toFixed(3)).join(',')).sort().join('|'), cnt = {};
  for (const f of pans) f.P.forEach((p, i) => { const k = key(p, f.P[(i + 1) % f.P.length]); cnt[k] = (cnt[k] || 0) + 1 });
  if (cfg.type !== 'plat') for (const f of pans) f.P.forEach((p, i) => { const q = f.P[(i + 1) % f.P.length]; if (cnt[key(p, q)] > 1) return; faces.push({ k: 'edge', P: [p, q, [q[0], q[1], q[2] - th], [p[0], p[1], p[2] - th]], r }) });
  // toit monté plus haut que les murs dessous (longère, grange) : murs prolongés jusqu'à sa base
  if (!M.length && o0.zw != null && zb - o0.zw > .02) { const z0 = o0.zw; for (const [p, q] of [[[x0, y0], [x1, y0]], [[x1, y0], [x1, y1]], [[x1, y1], [x0, y1]], [[x0, y1], [x0, y0]]]) faces.push({ k: 'wall', P: [[p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], zb], [p[0], p[1], zb]], r }) }
  return { faces, pans, along, A, B, o, t, th, zb, eave, ridge, top: ridge, bm, type: cfg.type, pente: deg, box, suit: M.length > 0, plus: M.length ? o0.plus : [] };
}

// ------------------------------------------------------------------ pans de toit (sections)
const area4 = x => (x.x1 - x.x0) * (x.y1 - x.y0);
const COTES = ['x0', 'x1', 'y0', 'y1'];
/** Réunit les rectangles qui se touchent : [{ rs : pièces, b }]. */
function groupes(R) {
  const G = R.map(r => ({ rs: [r], b: bboxOf(rpts(r)) })), near = (a, b) => a.x0 <= b.x1 + .35 && b.x0 <= a.x1 + .35 && a.y0 <= b.y1 + .35 && b.y0 <= a.y1 + .35;
  for (let m = true; m;) { m = false; for (let i = 0; i < G.length && !m; i++) for (let j = i + 1; j < G.length && !m; j++) if (near(G[i].b, G[j].b)) { G[i].rs.push(...G[j].rs); G[i].b = bboxOf([[G[i].b.x0, G[i].b.y0], [G[i].b.x1, G[i].b.y1], [G[j].b.x0, G[j].b.y0], [G[j].b.x1, G[j].b.y1]]); G.splice(j, 1); m = true } }
  return G;
}
/** Rectangle du dernier étage dans l'état courant (S.phase) ; av : celui d'avant travaux ({ lvl, b, vide }).
    Après travaux, un côté qui n'a pas bougé garde sa place, et une pièce créée qui dépasse a son propre toit (plus). */
function emprise(top, av) {
  const R = roomsOf(top.id).filter(r => r.type !== 'exterieur'), W = wallModel(top.id).outer, tout = [...R.flatMap(r => rpts(r)), ...W]; if (!tout.length) return null;
  const K = R.filter(r => r.ph !== 'neuf'), vide = b => (b.x1 - b.x0) * (b.y1 - b.y0) - contourMaison(top.id, b).reduce((a, P) => a + polyArea(P), 0), e = .7;
  if (!av || av.lvl !== top.id || !K.length) { const b = bboxOf(tout); return { lvl: top.id, b, vide: vide(b), plus: [] } }
  const k = bboxOf(K.flatMap(r => rpts(r))), P = W.filter(p => p[0] > k.x0 - e && p[0] < k.x1 + e && p[1] > k.y0 - e && p[1] < k.y1 + e), w = bboxOf([[k.x0, k.y0], [k.x1, k.y1], ...P]), b = {};
  for (const c of COTES) b[c] = Math.abs(k[c] - av.b[c]) < e ? av.b[c] : w[c];
  const Q = [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]], N = R.filter(r => r.ph === 'neuf' && coverRatio(r, [Q]) < .5);
  const plus = groupes(N).map(g => {
    const o = bboxOf([[g.b.x0, g.b.y0], [g.b.x1, g.b.y1], ...W.filter(p => p[0] > g.b.x0 - e && p[0] < g.b.x1 + e && p[1] > g.b.y0 - e && p[1] < g.b.y1 + e)]);
    // le bord posé contre la maison s'arrête juste derrière sa façade
    for (const [c, d, s] of [['x0', 'x1', -1], ['x1', 'x0', 1], ['y0', 'y1', -1], ['y1', 'y0', 1]]) if (Math.abs(o[c] - b[d]) < e) o[c] = b[d] + s * .07;
    return { rs: g.rs, b: o };
  });
  return { lvl: top.id, b, vide: vide(b), plus };
}
/** Un toit qui n'a pas la même emprise avant et après travaux : x0, x1, y0, y1 (et suit) valent pour l'un des deux états,
    `autre` = { p, b } garde ceux de l'état p. Corriger le toit dans un état laisse donc l'autre intact. Absent : même toit dans les deux. */
const pourEtat = x => {
  if (!x.autre || x.autre.p !== curPh()) return x;
  const b = {}; for (const c of Object.keys(x.autre.b)) b[c] = x[c] ?? '';
  return { ...x, ...x.autre.b, autre: { p: x.autre.p === 'projet' ? 'existant' : 'projet', b } };
};
/** Pans de toit déduits de la maison, avant et après travaux : toit principal + extensions, chacun à la place qu'il a dans l'état affiché. */
export function autoSecs() {
  const o = S.phase, E = { existant: {}, projet: {} }, c = roofCfg(), out = {}; let av = null;
  const ext = (x, a, ph) => { const k = annCfg(a.key), big = { id: a.key, n: a.n, ...a.b, type: k.type, dir: k.dir, flip: !!k.flip, pente: +k.pente, deb: +k.deb, mat: k.mat, matP: k.matP || '', adj: a.adj, ph: ph === 'existant' ? 'demol' : 'neuf', ext: true }; x[a.key] = { ...big, ...a.x } };
  try {
    for (const ph of ['existant', 'projet']) {
      S.phase = ph; const top = topLevel(), x = E[ph]; if (!top) continue;
      const m = emprise(top, av);
      if (m) {
        x.main = { id: 'main', n: 'Maison', ...m.b, type: c.type, dir: c.dir, flip: !!c.flip, pente: +c.pente, deb: +c.deb, mat: c.mat, matP: c.matP || '', ph: 'garde' };
        // une partie démolie laisse un vide sous le rectangle : le toit s'arrête aux murs qui restent
        if (av && av.lvl === m.lvl && c.type === '2p' && m.vide > av.vide + .5) x.main.suit = '1';
        for (const g of m.plus) { const r = g.rs.slice().sort((p, q) => (q.w * q.d || 0) - (p.w * p.d || 0))[0], own = ((meta().roof || {}).ann || {})[r.id]; ext(x, { key: r.id, n: g.rs.map(q => q.n).filter(Boolean).join(', ') || 'Extension', b: g.b, adj: null, x: own?.type ? {} : { type: 'plat', deb: .1, mat: 'membrane' } }, ph) }
        if (!av && ph === 'existant') av = m;
      }
      for (const a of annexes()) ext(x, { key: a.key, n: a.name, b: a.b, adj: a.adj }, ph);
    }
  } finally { S.phase = o }
  const ici = curPh(), la = ici === 'projet' ? 'existant' : 'projet';
  for (const k of new Set([...Object.keys(E.existant), ...Object.keys(E.projet)])) {
    const x = E[ici][k], y = E[la][k]; out[k] = { ...(x || y) }; if (!x || !y) continue; out[k].ph = 'garde';
    if (!COTES.some(c => Math.abs(x[c] - y[c]) > .02) && !x.suit === !y.suit) { if (ici === 'projet') for (const c of COTES) out[k][c] = y[c]; continue }
    const b = {}; for (const c of [...COTES, ...(x.suit || y.suit ? ['suit'] : [])]) b[c] = y[c] ?? '';
    out[k].autre = { p: la, b };
    // le faîtage ne tourne pas quand la maison raccourcit
    const e = E.existant[k]; if (e.type === '2p' && e.dir === 'auto' && !e.adj) out[k].dir = e.x1 - e.x0 >= e.y1 - e.y0 ? 'x' : 'y';
  }
  return Object.values(out);
}
/** Pans de toit : ceux dessinés (meta.roof.secs), sinon ceux déduits de la maison. */
/** Pans en cours de modification (glisser une poignée) : dessinés sans être enregistrés. */
export const ROOFLIVE = { secs: null, win: null };
export const roofSecs = () => { if (ROOFLIVE.secs) return ROOFLIVE.secs; const R = meta().roof; return R && Array.isArray(R.secs) ? R.secs.map(pourEtat) : autoSecs() };
export const roofDrawn = () => { const R = meta().roof; return !!(ROOFLIVE.secs || (R && Array.isArray(R.secs))) };
/** Le pan principal : le plus grand des pans existants. */
export function mainSec(SC = roofSecs()) { const L = SC.filter(x => x.ph !== 'neuf'); return (L.length ? L : SC).slice().sort((a, b) => area4(b) - area4(a))[0] || null }
/** Niveau qui porte un pan : le plus haut qui se trouve dessous (hors combles). */
export function porteur(b, L = levels()) {
  for (let i = L.length - 1; i >= 0; i--) {
    if (isAttic(L[i]) && atticH(L[i]) != null) continue;
    const l = L[i], P = [...roomsOf(l.id).filter(r => r.type !== 'exterieur').map(rpts)], W = wallModel(l.id).outer; if (W.length > 2) P.push(W); if (!P.length) continue;
    let n = 0, k = 0;
    for (let a = 0; a < 5; a++) for (let c = 0; c < 5; c++) { n++; const pt = [b.x0 + (b.x1 - b.x0) * (a + .5) / 5, b.y0 + (b.y1 - b.y0) * (c + .5) / 5]; if (P.some(Q => inPoly2(pt, Q))) k++ }
    if (k / n >= .3) return l;
  }
  return null;
}
/** Des combles montent-ils au-dessus du rectangle b ? Une annexe plus basse, à côté d'eux, n'est pas concernée. */
const sousCombles = (b, m) => roomsOf(m.id).some(r => { if (r.type === 'exterieur') return false; const q = bboxOf(rpts(r)); return Math.min(b.x1, q.x1) - Math.max(b.x0, q.x0) > .7 && Math.min(b.y1, q.y1) - Math.max(b.y0, q.y0) > .7 });
/** Hauteur où pose un pan : haut du niveau qui le porte, ou des murets des combles. */
export function baseZ(b) {
  const L = levels(), E = elevs(), l = porteur(b, L);
  if (l) { const top = !b.ext && l.id === topLevel()?.id, A = L.slice(L.indexOf(l) + 1).find(m => atticH(m) != null && (top || sousCombles(b, m))); return A ? (E[A.id] ?? 0) + atticH(A) : (E[l.id] ?? 0) + (+l.h || 2.5) }
  const g = L.find(l => l.ground) || L[0]; return g ? (E[g.id] ?? 0) + (+g.h || 2.5) : 2.5;
}
/** Côté d'un pan adossé à un autre pan plus haut (pour un appentis). */
function adjOf(x, SC, zb, Z) {
  const b = x, side = { x0: t => [b.x0 - .35, b.y0 + (b.y1 - b.y0) * t], x1: t => [b.x1 + .35, b.y0 + (b.y1 - b.y0) * t], y0: t => [b.x0 + (b.x1 - b.x0) * t, b.y0 - .35], y1: t => [b.x0 + (b.x1 - b.x0) * t, b.y1 + .35] };
  const O = SC.filter(y => y !== x && Z[y.id] > zb + .3).map(y => [[y.x0, y.y0], [y.x1, y.y0], [y.x1, y.y1], [y.x0, y.y1]]);
  let adj = null, best = 1; for (const [k, f] of Object.entries(side)) { const n = [.15, .35, .5, .65, .85].filter(t => O.some(Q => inPoly2(f(t), Q))).length; if (n > best) { best = n; adj = k } }
  return adj;
}
/** Côtés d'un pan qui touchent un autre pan (jonction : pas de débord de ce côté). */
function cutsOf(x, SC) {
  const c = {}, ov = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > .3, e = .06;
  for (const y of SC) { if (y === x) continue;
    if (ov(x.y0, x.y1, y.y0, y.y1)) { if (Math.abs(x.x1 - y.x0) < e) c.x1 = true; if (Math.abs(x.x0 - y.x1) < e) c.x0 = true }
    if (ov(x.x0, x.x1, y.x0, y.x1)) { if (Math.abs(x.y1 - y.y0) < e) c.y1 = true; if (Math.abs(x.y0 - y.y1) < e) c.y0 = true } }
  return c;
}
/** Parties plus basses que ce toit couvre aussi (x.avec : une pièce de chacune) : { M, z, a }. */
function sousAussi(x) {
  if (!x.suit || x.type !== '2p' || !x.avec?.length) return [];
  return annexes().filter(a => a.rs.some(r => x.avec.includes(r.id))).map(a => { const b = { ...a.b }; if (a.adj) b[a.adj] += a.adj[1] === '0' ? -.5 : .5; return { M: contourMaison(a.lvl, b), z: a.zb, a } }).filter(p => p.M.length);
}
/** Les fenêtres de toit se mesurent depuis le coin du pan. Quand l'emprise change après travaux, ce coin reste celui d'avant : elles ne bougent pas sur la maison. */
function repereAvant({ r, s, a, G }, SC, zb, zw) {
  if (s.autre?.p !== 'existant') return; const x = { ...s, ...s.autre.b }, A = rectRoof(x, zb, x, { r, adj: a.adj, zw, cut: cutsOf(x, SC.filter(y => y !== s && y.ph !== 'neuf')) });
  for (const pn of G.pans) { const o = A.pans.find(q => q.li === pn.li && q.D[0] === pn.D[0] && q.D[1] === pn.D[1]); if (o) pn.e0 = [o.e0[0], o.e0[1], zOn(pn, o.e0[0], o.e0[1])] }
}
/** Géométrie complète : pan principal (champs eave, ridge… de celui-ci) + autres pans ; faces et pans de tous. */
export function roofGeom() {
  const top = topLevel(); if (!top) return null;
  const SC = roofSecs().filter(x => inState(x.ph || 'garde', curPh()) && x.x1 - x.x0 > .2 && x.y1 - x.y0 > .2); if (!SC.length) return null;
  const Z = {}, ZA = {}; for (const x of SC) { ZA[x.id] = baseZ(x); Z[x.id] = x.zb != null && x.zb !== '' ? +x.zb : ZA[x.id] }
  const parts = SC.map(x => { const zb = Z[x.id], adj = x.type === '1p' && (x.dir || 'auto') === 'auto' ? (x.adj !== undefined && !roofDrawn() ? x.adj : adjOf(x, SC, zb, Z)) : null; return { r: x.id, n: x.n || 'Toit', s: x, a: { adj }, G: rectRoof(x, zb, x, { r: x.id, adj, zw: ZA[x.id], lid: x.suit && (porteur(x) || top).id, plus: sousAussi(x), cut: cutsOf(x, SC) }) } })
    .sort((p, q) => area4(q.s) - area4(p.s));
  for (const p of parts) repereAvant(p, SC, Z[p.r], ZA[p.r]);
  const M = parts[0].G, faces = parts.flatMap(p => p.G.faces), pans = parts.flatMap(p => p.G.pans); pans.forEach((p, i) => p.i = i);
  const box = { x0: Math.min(...parts.map(p => p.G.box.x0)), x1: Math.max(...parts.map(p => p.G.box.x1)), y0: Math.min(...parts.map(p => p.G.box.y0)), y1: Math.max(...parts.map(p => p.G.box.y1)) };
  return { ...M, top: Math.max(...parts.map(p => p.G.top)), faces, pans, box, parts, lvl: top.id };
}

/** Coordonnées locales (u le long de l'égout, v en remontant la pente) d'un point du plan sur un pan. */
export const toPan = (pn, x, y) => { const dx = x - pn.e0[0], dy = y - pn.e0[1], c = Math.cos(Math.atan(pn.t)); return [dx * pn.U[0] + dy * pn.U[1], (dx * pn.D[0] + dy * pn.D[1]) / c] };
/** Point 3D d'un pan à partir de (u, v). */
export const fromPan = (pn, u, v) => { const a = Math.atan(pn.t), h = v * Math.cos(a); return [pn.e0[0] + pn.U[0] * u + pn.D[0] * h, pn.e0[1] + pn.U[1] * u + pn.D[1] * h, pn.e0[2] + v * Math.sin(a)] };
export const inPoly2 = (pt, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c } return c };
/** Pan sous un point du plan (le plus haut). */
export function panAt(G, x, y) { let best = null, bz = -1e9; for (const pn of G.pans) if (inPoly2([x, y], pn.P)) { const z = zOn(pn, x, y); if (z > bz) { bz = z; best = pn } } return best }
export const zOn = (pn, x, y) => { const [, v] = toPan(pn, x, y); return pn.e0[2] + v * Math.sin(Math.atan(pn.t)) };
/** Coins 3D d'une fenêtre de toit (légèrement au-dessus du pan). */
export function winCorners(G, w) {
  const pn = G.pans.find(p => p.r === (w.r || 'main') && p.li === w.pan); if (!pn) return null;
  { const c = fromPan(pn, w.u, w.v); if (!inPoly2([c[0], c[1]], pn.P)) return null }
  const [ww, wh] = winDims(w), a = Math.atan(pn.t), n = [-pn.D[0] * Math.sin(a), -pn.D[1] * Math.sin(a), Math.cos(a)], e = .02;
  return [[-ww / 2, -wh / 2], [ww / 2, -wh / 2], [ww / 2, wh / 2], [-ww / 2, wh / 2]].map(([du, dv]) => { const p = fromPan(pn, w.u + du, w.v + dv); return [p[0] + n[0] * e, p[1] + n[1] * e, p[2] + n[2] * e] });
}
/** Hauteur du dessus de toit à la verticale d'un point (coupe), ou null hors toiture. */
export function roofZ(G, x, y) { const pn = panAt(G, x, y); return pn ? zOn(pn, x, y) : null }
/** Surface réelle de couverture (m²). */
export function roofArea(G = roofGeom()) {
  if (!G) return 0; let s = 0;
  for (const pn of G.pans) { let a = 0; const P = pn.P; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1] } s += Math.abs(a) / 2 / Math.cos(Math.atan(pn.t)) }
  return s;
}

// ------------------------------------------------------------------ combles calculés d'après le toit
/** roofGeom mémorisé tant que la maquette ne change pas (les hauteurs des combles l'appellent souvent). */
let GC = null;
/** Calcul en cours dans roofOnce : le toit y est vérifié une seule fois (audit passe 4, Q21). */
let ONCE = null;
/** Lance un calcul qui lit la maquette sans la modifier : la vérification du toit mémorisé, plus coûteuse que le calcul
    lui-même, n'y est faite qu'une fois au lieu d'une fois par point mesuré. */
export function roofOnce(fn) { if (ONCE) return fn(); ONCE = { ok: false }; try { return fn() } finally { ONCE = null } }
export function roofGeomC() {
  if (ONCE && ONCE.ok && ONCE.ph === S.phase) return ONCE.G;
  const R = C.rooms || {}, k = JSON.stringify([meta().roof || null, C.levels, C.walls, S.phase, ROOFLIVE.secs]) + Object.values(R).map(r => [r.lvl, r.x, r.y, r.w, r.d, r.poly ? JSON.stringify(r.poly) : '', r.type, r.ph, r.plaf, r.lo, r.rk, r.dr, r.col, r.nu ? JSON.stringify(r.nu) : ''].join(',')).join(';');
  if (!GC || GC.k !== k) GC = { k, G: roofGeom() };
  if (ONCE) Object.assign(ONCE, { ok: true, ph: S.phase, G: GC.G });
  return GC.G;
}
/** La pièce est-elle sous la toiture (sur un niveau de combles couvert par le toit) ? Ses hauteurs viennent alors du toit. */
export function underRoof(r) { const l = r && C.levels[r.lvl]; return !!(l && r.type !== 'exterieur' && atticH(l) != null && roofGeomC()) }
/** Hauteur libre sous la toiture en un point de la pièce (plafond plat éventuel : r.plafH). 0 hors du toit. */
export function roofCeil(r, x, y) {
  const G = roofGeomC(); if (!G) return 0; const z = roofZ(G, x, y); if (z == null) return 0;
  const E = ONCE ? ONCE.E || (ONCE.E = elevs()) : elevs(); let h = z - G.th - (E[r.lvl] ?? 0); if (+r.plafH > 0) h = Math.min(h, +r.plafH); return Math.max(0, h);
}
/** Lignes du plan où la hauteur sous toiture vaut h (limite des 1,80 m), dans le polygone P. */
export function roofIso(r, P, h = 1.8) {
  const G = roofGeomC(), out = []; if (!G || (+r.plafH > 0 && +r.plafH <= h)) return out; const E = elevs()[r.lvl] ?? 0;
  for (const pn of G.pans) { if (!(pn.t > 1e-3)) continue;
    const v = (E + h + G.th - pn.e0[2]) / Math.sin(Math.atan(pn.t)), sp = panSpan(pn, v); if (!sp || sp[1] - sp[0] < 1e-3) continue;
    const s1 = sp.map(u => fromPan(pn, u, v)), N = 120, at = t => [s1[0][0] + (s1[1][0] - s1[0][0]) * t, s1[0][1] + (s1[1][1] - s1[0][1]) * t]; let st = null;
    // parcours du segment : morceaux à l'intérieur de la pièce (même non convexe) et sous ce pan
    for (let i = 0; i <= N; i++) { const t = i / N, q = at(t), ok = i < N && inPoly2(at((i + .5) / N), P) && panAt(G, ...at((i + .5) / N)) === pn; if (ok && st == null) st = t; if (!ok && st != null) { if (t - st > 1e-3) out.push([at(st), q]); st = null } } }
  return out;
}

// ------------------------------------------------------------------ position des fenêtres de toit (cotes)
const panQ = pn => pn.P.map(p => { const dx = p[0] - pn.e0[0], dy = p[1] - pn.e0[1]; return [dx * pn.U[0] + dy * pn.U[1], dx * pn.D[0] + dy * pn.D[1]] });
/** Étendue [uMin, uMax] d'un pan à la hauteur v (mesurée le long de la pente). u : dans un toit qui suit la maison, seulement le morceau où il se trouve. */
export function panSpan(pn, v, u = null) {
  const h = v * Math.cos(Math.atan(pn.t)), Q = panQ(pn), us = [];
  for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length]; if (Math.abs(b[1] - a[1]) < 1e-9) { if (Math.abs(a[1] - h) < 1e-6) us.push(a[0], b[0]); continue } if ((a[1] - h) * (b[1] - h) <= 0) us.push(a[0] + (b[0] - a[0]) * (h - a[1]) / (b[1] - a[1])) }
  if (pn.suit && u != null) return morceau(us, u);
  return us.length ? [Math.min(...us), Math.max(...us)] : null;
}
/** Entre deux valeurs voisines qui entourent v. */
const morceau = (L, v) => { const A = L.filter(x => x <= v + 1e-6), B = L.filter(x => x > v + 1e-6); return A.length && B.length ? [Math.max(...A), Math.min(...B)] : null };
/** Bas (égout) et haut (faîtage ou arêtier) d'un pan, le long de la pente. (u, v) : dans un toit qui suit la maison, au droit de ce point. */
export function panV(pn, u = null, v = 0) {
  const c = Math.cos(Math.atan(pn.t)), Q = panQ(pn), hs = Q.map(q => q[1] / c);
  const L = pn.suit && u != null && morceau(Q.flatMap((a, i) => { const b = Q[(i + 1) % Q.length]; return a[0] > u !== b[0] > u ? [(a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0])) / c] : [] }), v);
  return L || [Math.min(...hs), Math.max(...hs)];
}
/** Cotes d'une fenêtre de toit sur son pan, en vraie grandeur (le long de la pente) :
 *  eave : de l'égout au bas de la fenêtre ; ridge : du haut de la fenêtre au faîtage ;
 *  left / right : jusqu'aux rives, vu de face depuis le bas de la pente. */
export function winPos(G, w) {
  const pn = G && G.pans.find(p => p.r === (w.r || 'main') && p.li === w.pan); if (!pn) return null;
  const [ww, wh] = winDims(w), [v0, v1] = panV(pn, w.u, w.v), sp = panSpan(pn, w.v, w.u) || [w.u, w.u], rs = pn.U[0] * -pn.D[1] + pn.U[1] * pn.D[0] > 0;
  const lo = w.u - ww / 2 - sp[0], hi = sp[1] - (w.u + ww / 2);
  return { pn, ww, wh, v0, v1, sp, rs, eave: w.v - wh / 2 - v0, ridge: v1 - (w.v + wh / 2), left: rs ? lo : hi, right: rs ? hi : lo };
}
/** Nouvelle position (u, v) d'une fenêtre d'après une cote saisie (k : eave, ridge, left, right ; d en m). */
export function winMove(G, w, k, d) {
  const P = winPos(G, w); if (!P) return null; let { u, v } = w;
  if (k === 'eave') v = P.v0 + d + P.wh / 2; else if (k === 'ridge') v = P.v1 - d - P.wh / 2;
  else { const sp = panSpan(P.pn, v, u) || P.sp, fromLo = (k === 'left') === P.rs; u = fromLo ? sp[0] + d + P.ww / 2 : sp[1] - d - P.ww / 2 }
  return { u: Math.round(u * 1000) / 1000, v: Math.round(v * 1000) / 1000 };
}
