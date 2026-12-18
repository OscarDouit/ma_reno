// @ts-nocheck
/* Toiture de la maison : un seul modèle pour la 3D, les façades, la coupe, les quantités et le plan de toiture.
   Réglages (meta.roof) : forme (2 pans, 4 pans, 1 pan, toit plat), sens du faîtage, pente, débord,
   couverture existante et projetée, fenêtres de toit (chacune avec son état : existante, à créer, à supprimer).
   La toiture couvre le rectangle du dernier niveau habité (murs extérieurs compris).
   Coordonnées : x, y du plan (mètres), z vers le haut ; « faces » = polygones 3D [x, y, z]. */
import { elevs, levels, meta, roomsOf, rpts, S } from './state';
import { wallModel } from './thick';
import { inState } from './phase';

const RAD = Math.PI / 180;
export const RTYPES = { '2p': '2 pans', '4p': '4 pans (croupes)', '1p': '1 pan (appentis)', plat: 'Toit plat' };
export const RMATS = { ardoise: ['Ardoise naturelle', '#3d4552'], tuile: ['Tuile terre cuite', '#a4553a'], tuilep: ['Tuile plate', '#8e4b35'], tuileb: ['Tuile béton', '#6f4a40'], zinc: ['Zinc', '#8c949b'], bac: ['Bac acier', '#4b5157'], membrane: ['Membrane (toit plat)', '#5d6168'], vegetal: ['Toiture végétalisée', '#6f8f4f'] };
export const RWIN = { '55x78': [.55, .78], '78x98': [.78, .98], '78x118': [.78, 1.18], '78x140': [.78, 1.4], '114x118': [1.14, 1.18], '134x98': [1.34, .98] };
const DEF = { type: '2p', dir: 'auto', flip: false, pente: 40, deb: .45, mat: 'ardoise', matP: '', win: [] };

export const roofCfg = () => { const r = { ...DEF, ...(meta().roof || {}) }; if (r.type === 'plat') r.deb = Math.min(r.deb, .1); return r };
/** Couverture dans l'état courant (ou ph). */
export const roofMat = (ph = S.phase) => { const c = roofCfg(); return ph === 'projet' && c.matP ? c.matP : c.mat };
const curPh = () => S.phase || 'existant';
/** Fenêtres de toit visibles dans l'état courant. */
export const roofWins = (ph = curPh()) => roofCfg().win.filter(w => inState(w.ph || 'garde', ph));
/** La toiture change-t-elle entre existant et projet ? */
export function roofChanges() {
  const c = roofCfg(), nw = c.win.filter(w => w.ph === 'neuf'), dw = c.win.filter(w => w.ph === 'demol');
  const am = Object.keys(c.ann || {}).some(k => { const a = annCfg(k); return a.matP && a.matP !== a.mat });
  const mat = !!(c.matP && c.matP !== c.mat) || am;
  return { neuf: nw, demol: dw, mat, main: !!(c.matP && c.matP !== c.mat), any: nw.length + dw.length > 0 || mat };
}

const topLevel = () => { const L = levels().filter(l => roomsOf(l.id).some(r => r.type !== 'exterieur')); return L[L.length - 1] || null };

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
    if (l.id === top.id || (E[l.id] ?? 0) < -.05) return;
    const U = L.slice(li + 1).flatMap(m => live(m).map(rpts)), R = live(l).filter(r => coverRatio(r, U) < .2);
    if (!R.length) return;
    // regroupe les pièces qui se touchent
    const G = R.map(r => ({ rs: [r], b: bboxOf(rpts(r)) })), near = (a, b) => a.x0 <= b.x1 + .35 && b.x0 <= a.x1 + .35 && a.y0 <= b.y1 + .35 && b.y0 <= a.y1 + .35;
    for (let m = true; m;) { m = false; for (let i = 0; i < G.length && !m; i++) for (let j = i + 1; j < G.length && !m; j++) if (near(G[i].b, G[j].b)) { G[i].rs.push(...G[j].rs); G[i].b = bboxOf([[G[i].b.x0, G[i].b.y0], [G[i].b.x1, G[i].b.y1], [G[j].b.x0, G[j].b.y0], [G[j].b.x1, G[j].b.y1]]); G.splice(j, 1); m = true } }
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
  const col = (RMATS[ph === 'projet' && cfg.matP ? cfg.matP : cfg.mat] || RMATS.ardoise)[1], r = o0.r || 'main', deg = cfg.type === 'plat' ? 0 : +cfg.pente;
  const faces = [], pans = [];
  const pan = (pts, e0, U, D) => { const pn = { k: 'pan', P: pts.map(q => P(...q)), e0: P(...e0), U: along ? U : [U[1], U[0]], D: along ? D : [D[1], D[0]], t, li: pans.length, r, col, deg }; pans.push(pn); faces.push(pn) };
  const wall = pts => faces.push({ k: 'wall', P: pts.map(q => P(...q)), r });
  const zT = zb + th;
  let ridge = zT, eave = zT - o * t, bm = (B[0] + B[1]) / 2;
  if (cfg.type === '2p') {
    ridge = zT + W / 2 * t;
    pan([[A[0] - o, B[0] - o, eave], [A[1] + o, B[0] - o, eave], [A[1] + o, bm, ridge], [A[0] - o, bm, ridge]], [A[0] - o, B[0] - o, eave], [1, 0], [0, 1]);
    pan([[A[1] + o, B[1] + o, eave], [A[0] - o, B[1] + o, eave], [A[0] - o, bm, ridge], [A[1] + o, bm, ridge]], [A[1] + o, B[1] + o, eave], [-1, 0], [0, -1]);
    for (const a of A) wall([[a, B[0], zb], [a, bm, ridge - th], [a, B[1], zb]]);
  } else if (cfg.type === '4p') {
    const h = Math.min(L, W) / 2; ridge = zT + h * t;
    const r0 = A[0] + h, r1 = A[1] - h;
    pan([[A[0] - o, B[0] - o, eave], [A[1] + o, B[0] - o, eave], [r1, bm, ridge], [r0, bm, ridge]], [A[0] - o, B[0] - o, eave], [1, 0], [0, 1]);
    pan([[A[1] + o, B[1] + o, eave], [A[0] - o, B[1] + o, eave], [r0, bm, ridge], [r1, bm, ridge]], [A[1] + o, B[1] + o, eave], [-1, 0], [0, -1]);
    pan([[A[0] - o, B[1] + o, eave], [A[0] - o, B[0] - o, eave], [r0, bm, ridge]], [A[0] - o, B[1] + o, eave], [0, -1], [1, 0]);
    pan([[A[1] + o, B[0] - o, eave], [A[1] + o, B[1] + o, eave], [r1, bm, ridge]], [A[1] + o, B[0] - o, eave], [0, 1], [-1, 0]);
  } else if (cfg.type === '1p') {
    const lo = flip ? B[1] : B[0], hi = flip ? B[0] : B[1], s = flip ? -1 : 1, zh = zT + W * t, oh = adj && cfg.dir === 'auto' ? 0 : o;
    ridge = zh + oh * t; bm = hi;
    pan([[A[0] - o, lo - s * o, eave], [A[1] + o, lo - s * o, eave], [A[1] + o, hi + s * oh, ridge], [A[0] - o, hi + s * oh, ridge]], [s > 0 ? A[0] - o : A[1] + o, lo - s * o, eave], [s, 0], [0, s]);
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
  return { faces, pans, along, A, B, o, t, th, zb, eave, ridge, top: ridge, bm, type: cfg.type, pente: deg, box: { x0: x0 - o, x1: x1 + o, y0: y0 - o, y1: y1 + o } };
}

/** Géométrie complète : toit principal (champs eave, ridge, top… de celui-ci) + toits des annexes ; faces et pans de tous. */
export function roofGeom(cfg = roofCfg()) {
  const top = topLevel(); if (!top) return null;
  const rs = roomsOf(top.id).filter(r => r.type !== 'exterieur'), ow = wallModel(top.id).outer, E = elevs();
  const pts = [...rs.flatMap(r => rpts(r)), ...ow]; if (!pts.length) return null;
  const M = rectRoof(bboxOf(pts), E[top.id] + (+top.h || 2.5), cfg, { r: 'main' });
  const parts = [{ r: 'main', n: 'Maison', G: M }];
  for (const a of annexes()) parts.push({ r: a.key, n: a.name, a, G: rectRoof(a.b, a.zb, annCfg(a.key), { r: a.key, adj: a.adj }) });
  const faces = parts.flatMap(p => p.G.faces), pans = parts.flatMap(p => p.G.pans); pans.forEach((p, i) => p.i = i);
  const box = { x0: Math.min(...parts.map(p => p.G.box.x0)), x1: Math.max(...parts.map(p => p.G.box.x1)), y0: Math.min(...parts.map(p => p.G.box.y0)), y1: Math.max(...parts.map(p => p.G.box.y1)) };
  return { ...M, faces, pans, box, parts, lvl: top.id };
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
  const [ww, wh] = RWIN[w.sz] || RWIN['78x98'], a = Math.atan(pn.t), n = [-pn.D[0] * Math.sin(a), -pn.D[1] * Math.sin(a), Math.cos(a)], e = .02;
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
