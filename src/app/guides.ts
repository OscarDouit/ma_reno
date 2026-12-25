// @ts-nocheck
/* Outil Mètre (comme dans SketchUp) : mesurer une distance et tracer des repères.
   - Partir d'un mur ou d'un bord de pièce : on tire une ligne de repère parallèle, à la distance voulue.
   - Partir d'un point (angle, bout de mur, repère) : on pose un point de repère à la distance voulue.
   Les repères (par niveau, dans level.guides) servent de points d'accroche : murs, poutres, poteaux,
   pièces, portes et fenêtres s'y accrochent, ainsi qu'à leurs croisements avec les murs. */
import { show } from './display';
import { inState, opPh } from './phase';
import { commit, put, toast } from './save';
import { C, S, esc, fromU, unit, r3, roomsOf, rsides, uid } from './state';
import { V } from './vars';
import { cm, wallsOf } from './walls';
import { DEF, opBand, placed, thick, wallModel } from './thick';
import { isStair, itemsOf, stairOf } from './items';
import { beamW } from './struct';

/** Repères d'un niveau : { id, k:'l', p, u } (ligne infinie de direction u) ou { id, k:'p', p } (point). */
export const guidesOf = lid => (C.levels[lid] && Array.isArray(C.levels[lid].guides) ? C.levels[lid].guides : []);
function saveG(lid, G, msg) { const l = C.levels[lid]; if (l) commit(msg, () => put('levels', { ...l, guides: G })) }
export function clearGuides(lid = S.lvl) { if (guidesOf(lid).length) saveG(lid, [], 'Repères effacés') }
export function dropLastGuide(lid = S.lvl) { const G = guidesOf(lid); if (G.length) saveG(lid, G.slice(0, -1), 'Dernier repère retiré') }

const crs = (a, b) => a[0] * b[1] - a[1] * b[0];
const segDist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy) };
/** Segments du niveau : côtés des pièces et murs tracés. */
const segsOf = lid => [...roomsOf(lid).flatMap(r => rsides(r).map(s => [s.a, s.b])), ...wallsOf(lid).map(w => [w.a, w.b])];

/** Accroches apportées par les repères : points (repères, croisements entre repères et avec les murs) et lignes. */
export function guideSnap(lid) {
  const G = show('reperes') ? guidesOf(lid) : []; if (!G.length) return { pts: [], lines: [] };
  const Ls = G.filter(g => g.k === 'l'), pts = G.filter(g => g.k === 'p').map(g => g.p), lines = Ls.map(g => [[g.p[0] - g.u[0] * 500, g.p[1] - g.u[1] * 500], [g.p[0] + g.u[0] * 500, g.p[1] + g.u[1] * 500]]);
  for (let i = 0; i < Ls.length; i++) for (let j = i + 1; j < Ls.length; j++) { const a = Ls[i], b = Ls[j], d = crs(a.u, b.u); if (Math.abs(d) < 1e-6) continue; const t = crs([b.p[0] - a.p[0], b.p[1] - a.p[1]], b.u) / d; pts.push([a.p[0] + a.u[0] * t, a.p[1] + a.u[1] * t]) }
  for (const g of Ls) for (const [a, b] of segsOf(lid)) {
    const v = [b[0] - a[0], b[1] - a[1]], d = crs(g.u, v); if (Math.abs(d) < 1e-9) continue;
    const s = crs([a[0] - g.p[0], a[1] - g.p[1]], g.u) / d; if (s < -1e-6 || s > 1 + 1e-6) continue;
    pts.push([a[0] + v[0] * s, a[1] + v[1] * s]);
  }
  return { pts: pts.map(p => [r3(p[0]), r3(p[1])]), lines };
}
/** Positions accrochantes le long d'une ligne horizontale ('h', y = line) ou verticale : croisements des repères. */
export function guideCuts(lid, dir, line) {
  const out = [];
  for (const g of guidesOf(lid)) {
    if (g.k === 'p') { if (Math.abs((dir === 'h' ? g.p[1] : g.p[0]) - line) < .03) out.push(dir === 'h' ? g.p[0] : g.p[1]); continue }
    const k = dir === 'h' ? 1 : 0, uk = g.u[k]; if (Math.abs(uk) < 1e-6) continue;
    const t = (line - g.p[k]) / uk; out.push(dir === 'h' ? g.p[0] + g.u[0] * t : g.p[1] + g.u[1] * t);
  }
  return out;
}
/** Abscisses / ordonnées des repères droits (pour tracer une pièce). */
export function guideXY(lid) {
  const xs = [], ys = [];
  for (const g of guidesOf(lid)) { if (g.k === 'p') { xs.push(g.p[0]); ys.push(g.p[1]) } else if (Math.abs(g.u[0]) < 1e-6) xs.push(g.p[0]); else if (Math.abs(g.u[1]) < 1e-6) ys.push(g.p[1]) }
  return { xs, ys };
}


/* ── Accroches du Mètre : faces intérieure et extérieure des murs, leur axe, contours des éléments ── */
const off2 = (a, b, n, d) => [[a[0] + n[0] * d, a[1] + n[1] * d], [b[0] + n[0] * d, b[1] + n[1] * d]];
export function metreGeo(lid) {
  const m = wallModel(lid), segs = [], pts = [], T = thick(C.levels[lid]);
  const band = (a, b, t) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .01) return; const n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; for (const d of [-t / 2, 0, t / 2]) { const sg = off2(a, b, n, d); segs.push(sg); pts.push(...sg) } };
  for (const f of m.fac) if (f.q) { const [q0, q1, q2, q3] = f.q, mid = [[(q0[0] + q3[0]) / 2, (q0[1] + q3[1]) / 2], [(q1[0] + q2[0]) / 2, (q1[1] + q2[1]) / 2]]; segs.push([q0, q1], [q3, q2], mid); pts.push(q0, q1, q2, q3, ...mid) }
  for (const w of m.inner) { const [x, y] = w.sh || [0, 0]; band([w.a[0] + x, w.a[1] + y], [w.b[0] + x, w.b[1] + y], w.t) }
  for (const w of wallsOf(lid).map(placed)) if (!m.couv.has(w.id)) band(w.a, w.b, Math.max(+w.t || .07, .02));
  // ouvertures : les deux tableaux, d'une face du mur à l'autre
  for (const o of Object.values(C.openings || {})) if (o.lvl === lid && inState(opPh(o))) {
    const B = opBand(o), c = B ? B.o : o, t = B ? B.T : T.int || DEF.int, h = o.dir === 'h', w = +o.w || .8;
    for (const e of [-w / 2, w / 2]) { const a = h ? [c.x + e, c.y - t / 2] : [c.x - t / 2, c.y + e], b = h ? [c.x + e, c.y + t / 2] : [c.x + t / 2, c.y + e]; segs.push([a, b]); pts.push(a, b, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]) }
  }
  // escaliers, poutres, poteaux : leur contour
  const rect = P => { for (let i = 0; i < 4; i++) { segs.push([P[i], P[(i + 1) % 4]]); pts.push(P[i]) } };
  for (const it of itemsOf(lid)) {
    if (isStair(it)) { const g = stairOf(it); rect([[g.x0, g.y0], [g.x1, g.y0], [g.x1, g.y1], [g.x0, g.y1]]) }
    else if (it.kind === 'poteau') { const c = (+it.c || .2) / 2; rect([[it.x - c, it.y - c], [it.x + c, it.y - c], [it.x + c, it.y + c], [it.x - c, it.y + c]]) }
    else if (it.a && it.b) { const L = Math.hypot(it.b[0] - it.a[0], it.b[1] - it.a[1]); if (L < .01) continue; const n = [-(it.b[1] - it.a[1]) / L, (it.b[0] - it.a[0]) / L], w = beamW(it) / 2, A = off2(it.a, it.b, n, -w), B = off2(it.a, it.b, n, w); rect([A[0], A[1], B[1], B[0]]); segs.push([it.a, it.b]) }
  }
  for (const r of roomsOf(lid)) for (const s of rsides(r)) { segs.push([s.a, s.b]); pts.push(s.a) }
  const G = guideSnap(lid); pts.push(...G.pts); segs.push(...G.lines);
  return { segs, pts };
}
/** Les mêmes accroches, calculées une fois par dessin du plan : elles ne changent pas pendant un survol (audit passe 4, Q47). */
let geo = null;
function geoNow(lid) {
  if (!V.drawn) return metreGeo(lid);
  if (!geo || geo.d !== V.drawn || geo.lid !== lid) geo = { d: V.drawn, lid, g: metreGeo(lid) };
  return geo.g;
}
/** Point accroché pour le Mètre : { x, y, k:'pt'|'on'|'grid', u (direction de la ligne visée) }. */
export function mSnap(p, u, from, free) {
  const tol = 12 * u, { segs, pts } = geoNow(S.lvl);
  // les points (angles, tableaux) accrochent de moins loin que les lignes : on peut partir d'une face près d'une fenêtre
  let best = null, bd = 7 * u;
  for (const q of pts) { const d = Math.hypot(q[0] - p.x, q[1] - p.y); if (d < bd) { bd = d; best = { x: r3(q[0]), y: r3(q[1]), k: 'pt' } } }
  if (best) return best;
  let x = p.x, y = p.y, lock = null;
  if (from && !free) { const dx = x - from[0], dy = y - from[1], a = Math.abs(Math.atan2(dy, dx) * 180 / Math.PI) % 90; if (a < 8 || a > 82) { if (Math.abs(dx) > Math.abs(dy)) { y = from[1]; lock = 'h' } else { x = from[0]; lock = 'v' } } }
  let on = null, od = tol, dir = null;
  for (const [a, b] of segs) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy; if (L2 < 1e-6) continue;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)), q = [a[0] + t * dx, a[1] + t * dy], d = Math.hypot(q[0] - x, q[1] - y);
    if (d < od) { od = d; on = q; const L = Math.sqrt(L2); dir = [dx / L, dy / L] }
  }
  if (on) {
    // verrou horizontal / vertical : on garde la coordonnée verrouillée et on coupe la ligne visée
    if (lock === 'h' && Math.abs(dir[1]) > 1e-6) on = [on[0] + (y - on[1]) * dir[0] / dir[1], y]; else if (lock === 'v' && Math.abs(dir[0]) > 1e-6) on = [x, on[1] + (x - on[0]) * dir[1] / dir[0]];
    return { x: r3(on[0]), y: r3(on[1]), k: 'on', u: dir };
  }
  return { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, k: 'grid' };
}

/* ── Outil ── */
const snapAt = (p, u, from, free) => mSnap(p, u, from, free);
/** Mesure en cours vers le point p (et Maj : angle libre) : { a, b, d, line } où line = ligne de repère prévue. */
function track(p, u, free) {
  const m = V.mt; if (!m) return null;
  if (m.u) {
    const n = [-m.u[1], m.u[0]], q = snapAt(p, u, null, true), raw = (q.x - m.a[0]) * n[0] + (q.y - m.a[1]) * n[1];
    const off = q.k === 'pt' ? raw : Math.round(raw * 100) / 100, b = [r3(m.a[0] + n[0] * off), r3(m.a[1] + n[1] * off)];
    return { a: m.a, b, d: Math.abs(off), off, n, line: { p: b, u: m.u } };
  }
  const q = snapAt(p, u, m.a, free), b = [q.x, q.y];
  return { a: m.a, b, d: Math.hypot(b[0] - m.a[0], b[1] - m.a[1]) };
}
export function metreDown(p, u, free) {
  if (!V.mt) {
    const q = snapAt(p, u, null, free), a = [q.x, q.y];
    V.mt = { a, u: q.k === 'on' ? q.u : null, h: a };
    return;
  }
  const t = track(p, u, free); finish(t);
}
export function metreMove(p, u, free) { V.cur = [p.x, p.y]; if (!V.mt) { V.mth = snapAt(p, u, null, free); return } V.mt.t = track(p, u, free) }
function finish(t) {
  if (!t || t.d < .005) { V.mt = null; return }
  V.mtLast = t.d; V.mt = null;
  if (S.ro) { toast('Distance : ' + cm(t.d)); return }
  const o = [r3(t.a[0]), r3(t.a[1])], g = t.line ? { id: uid('g'), k: 'l', p: t.line.p, u: t.line.u.map(x => r3(x * 1e6) / 1e6), o } : { id: uid('g'), k: 'p', p: t.b, o };
  saveG(S.lvl, [...guidesOf(S.lvl), g], (t.line ? 'Repère tracé à ' : 'Repère posé à ') + cm(t.d));
}
/** Distance tapée au clavier : le repère se pose à cette distance, du côté du curseur. */
export function typedMetre(v) {
  const L = fromU(v), m = V.mt; if (!m || !(L > 0)) return;
  const t = m.t;
  if (m.u) { const n = [-m.u[1], m.u[0]], s = t && t.off < 0 ? -1 : 1, b = [r3(m.a[0] + n[0] * s * L), r3(m.a[1] + n[1] * s * L)]; finish({ a: m.a, b, d: L, line: { p: b, u: m.u } }); return }
  if (!t || t.d < .01) { toast('Placez d\'abord le curseur dans la direction voulue', false); return }
  const k = L / t.d; finish({ a: m.a, b: [r3(m.a[0] + (t.b[0] - m.a[0]) * k), r3(m.a[1] + (t.b[1] - m.a[1]) * k)], d: L });
}
export const metreCancel = () => { const had = !!V.mt; V.mt = null; return had };

/* ── Dessin ── */
export function guidesSvg(lid, u, vb) {
  const G = guidesOf(lid), col = '#2f6fd6';
  let o = '<g pointer-events="none">';
  const [x0, y0, w, h] = vb, R = Math.hypot(w, h) * 2, c = [x0 + w / 2, y0 + h / 2];
  for (const g of G) {
    if (g.k === 'l') {
      const t = (c[0] - g.p[0]) * g.u[0] + (c[1] - g.p[1]) * g.u[1], m = [g.p[0] + g.u[0] * t, g.p[1] + g.u[1] * t];
      const on = annSel('g', g.id);
      o += `<line x1="${m[0] - g.u[0] * R}" y1="${m[1] - g.u[1] * R}" x2="${m[0] + g.u[0] * R}" y2="${m[1] + g.u[1] * R}" stroke="${on ? 'var(--acc)' : col}" stroke-opacity="${on ? 1 : .75}" stroke-width="${(on ? 2.5 : 1.2) * u}" stroke-dasharray="${8 * u} ${5 * u}"/>`;
    } else o += cross(g.p, u, annSel('g', g.id) ? 'var(--acc)' : col);
    o += pull(g, u, annSel('g', g.id) ? 'var(--acc)' : col);
  }
  return o + '</g>';
}
/** Aperçu du Mètre et de la valeur en cours de saisie. */
export function metreGhost(u, vb) {
  const col = '#2f6fd6', R = Math.hypot(vb[2], vb[3]) * 2;
  let o = '<g pointer-events="none">';
  if (S.tool === 'metre') {
    const m = V.mt, t = m && m.t;
    // survol : un rond sur un point, un trait sur la ligne visée (un repère parallèle partira de là)
    if (!m && V.mth) { const h = V.mth; o += h.k === 'on' && h.u ? `<line x1="${h.x - h.u[0] * 16 * u}" y1="${h.y - h.u[1] * 16 * u}" x2="${h.x + h.u[0] * 16 * u}" y2="${h.y + h.u[1] * 16 * u}" stroke="${col}" stroke-width="${4 * u}" stroke-linecap="round"/><circle cx="${h.x}" cy="${h.y}" r="${3 * u}" fill="${col}"/>` : `<circle cx="${h.x}" cy="${h.y}" r="${5 * u}" fill="${h.k === 'pt' ? col : 'none'}" stroke="${col}" stroke-width="${2 * u}"/>` }
    if (m) o += `<circle cx="${m.a[0]}" cy="${m.a[1]}" r="${5 * u}" fill="${col}"/>`;
    if (t && t.d > .005) {
      if (t.line) o += `<line x1="${t.b[0] - t.line.u[0] * R}" y1="${t.b[1] - t.line.u[1] * R}" x2="${t.b[0] + t.line.u[0] * R}" y2="${t.b[1] + t.line.u[1] * R}" stroke="${col}" stroke-width="${1.6 * u}" stroke-dasharray="${8 * u} ${5 * u}"/>`;
      else o += cross(t.b, u, col);
      const ang = Math.atan2(t.b[1] - t.a[1], t.b[0] - t.a[0]) * 180 / Math.PI, up = ang > 90 || ang < -90 ? ang + 180 : ang, mid = [(t.a[0] + t.b[0]) / 2, (t.a[1] + t.b[1]) / 2];
      o += `<line x1="${t.a[0]}" y1="${t.a[1]}" x2="${t.b[0]}" y2="${t.b[1]}" stroke="${col}" stroke-width="${2 * u}"/>`;
      o += `<text transform="translate(${mid[0]} ${mid[1]}) rotate(${up})" dy="${-8 * u}" text-anchor="middle" font-size="${14 * u}" font-weight="800" fill="${col}" stroke="var(--paper)" stroke-width="${4 * u}" paint-order="stroke">${cm(t.d)}</text>`;
    }
  }
  return o + typedSvg(u) + '</g>';
}
/** Bulle de la valeur en cours de saisie, à côté du curseur. */
function typedSvg(u) {
  const on = (S.tool === 'metre' && V.mt) || (S.tool === 'cote' && V.ct);
  if (!on || !V.typed || !V.cur) return '';
  const txt = esc(V.typed) + ' ' + unit(), w = (txt.length * 8 + 14) * u, x = V.cur[0] + 14 * u, y = V.cur[1] + 14 * u;
  return `<rect x="${x}" y="${y}" width="${w}" height="${22 * u}" rx="${5 * u}" fill="var(--ink)"/><text x="${x + w / 2}" y="${y + 15.5 * u}" text-anchor="middle" font-size="${13 * u}" font-weight="700" fill="var(--paper)">${txt}</text>`;
}
/** Distance tirée d'un repère : trait fin depuis son point de départ, flèches et cote. */
function pull(g, u, col) {
  if (!g.o) return '';
  const a = g.o, b = g.p, d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < .005) return '';
  const e = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], n = [-e[1], e[0]], h = 5 * u, w = 2.5 * u;
  const tip = (P, s) => `<path d="M${P[0]} ${P[1]}L${P[0] - s * e[0] * h + n[0] * w} ${P[1] - s * e[1] * h + n[1] * w}L${P[0] - s * e[0] * h - n[0] * w} ${P[1] - s * e[1] * h - n[1] * w}Z" fill="${col}"/>`;
  const ang = Math.atan2(e[1], e[0]) * 180 / Math.PI, up = ang > 90.5 || ang < -89.5 ? ang + 180 : ang, mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${col}" stroke-width="${1 * u}"/>` + tip(b, 1) + tip(a, -1)
    + `<text transform="translate(${mid[0]} ${mid[1]}) rotate(${up})" dy="${-5 * u}" text-anchor="middle" font-size="${11 * u}" font-weight="700" fill="${col}" stroke="var(--paper)" stroke-width="${3 * u}" paint-order="stroke">${cm(d)}</text>`;
}
const cross = (p, u, col) => { const r = 6 * u; return `<path d="M${p[0] - r} ${p[1] - r}L${p[0] + r} ${p[1] + r}M${p[0] - r} ${p[1] + r}L${p[0] + r} ${p[1] - r}" stroke="${col}" stroke-width="${2 * u}"/>` };

export function init() {
  // la valeur tapée suit le curseur dans le plan
  document.addEventListener('input', e => {
    if (e.target.dataset && e.target.dataset.mlen !== undefined) { V.typed = e.target.value; import('./plan').then(m => m.drawPlan()) }
  });
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-annotdel]') || S.v.k !== 'annot') return;
    const v = S.v; S.v = { k: 'home' }; delAnnots(v.lvl, v.g === 'g' ? [v.id] : [], v.g === 'd' ? [v.id] : []);
  });
  document.addEventListener('keydown', e => {
    const t = e.target, ds = t.dataset || {};
    if (ds.mlen !== undefined) {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); (S.tool === 'cote' ? typedCote : typedMetre)(t.value); t.value = ''; V.typed = ''; import('./tools').then(m => m.toolsUI()); import('./plan').then(m => m.drawPlan()) }
      else if (e.key === 'Escape') { e.preventDefault(); V.mt = null; V.ct = null; V.typed = ''; import('./tools').then(m => m.toolsUI()); import('./plan').then(m => m.drawPlan()) }
      return;
    }
    // pendant une mesure, taper un chiffre ouvre la saisie de distance
    if ((S.tool === 'metre' && V.mt || S.tool === 'cote' && V.ct) && /^[0-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && !t.matches('input,select,textarea')) {
      const i = document.querySelector('[data-mlen]'); if (i) { e.preventDefault(); e.stopPropagation(); i.value = e.key; i.focus() }
    }
  }, true);
}

/* ── Cotes (outil Cote) : { id, a, b, o } par niveau (level.dims) ; o : décalage de la ligne de cote le long de la normale ── */
export const dimsOf = lid => (C.levels[lid] && Array.isArray(C.levels[lid].dims) ? C.levels[lid].dims : []);
export function dimGeo(d) {
  const L = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]) || 1, u = [(d.b[0] - d.a[0]) / L, (d.b[1] - d.a[1]) / L], n = [-u[1], u[0]], o = +d.o || 0;
  return { L, u, n, A: [d.a[0] + n[0] * o, d.a[1] + n[1] * o], B: [d.b[0] + n[0] * o, d.b[1] + n[1] * o] };
}
/** Clics de l'outil Cote : 1er point, 2e point, puis position de la ligne de cote. */
export function coteDown(p, u, free) {
  const c = V.ct;
  if (!c) {
    // sur la valeur d'une cote déjà posée : on la choisit, pour la changer
    const d = !S.ro && show('cotes') && dimsOf(S.lvl).find(d => { const g = dimGeo(d); return Math.hypot(p.x - (g.A[0] + g.B[0]) / 2, p.y - (g.A[1] + g.B[1]) / 2) < 14 * u });
    if (d) { S.tool = 'select'; S.v = { k: 'annot', lvl: S.lvl, g: 'd', id: d.id }; V.mth = null; import('./panels').then(m => m.renderAll()); return }
    const q = mSnap(p, u, null, free); V.ct = { a: [q.x, q.y] }; return }
  if (!c.b) { const q = mSnap(p, u, c.a, free), b = [q.x, q.y]; if (Math.hypot(b[0] - c.a[0], b[1] - c.a[1]) < .01) return; c.b = b; c.o = 0; return }
  coteEnd(coteOff(c, p));
}
function coteEnd(o) {
  const c = V.ct, d = { id: uid('d'), a: c.a, b: c.b, o }; V.ct = null;
  if (S.ro) return;
  const l = C.levels[S.lvl]; if (l) S.v = { k: 'annot', lvl: S.lvl, g: 'd', id: d.id }; // sa valeur se change tout de suite
  if (l) commit('Cote ajoutée · ' + cm(dimGeo(d).L), () => put('levels', { ...l, dims: [...dimsOf(S.lvl), d] }));
}
const coteOff = (c, p) => { const g = dimGeo({ a: c.a, b: c.b, o: 0 }); return Math.round(((p.x - c.a[0]) * g.n[0] + (p.y - c.a[1]) * g.n[1]) * 100) / 100 };
export function coteMove(p, u, free) {
  V.cur = [p.x, p.y];
  const c = V.ct; if (!c) { V.mth = mSnap(p, u, null, free); return }
  if (!c.b) c.h = (q => [q.x, q.y])(mSnap(p, u, c.a, free)); else c.o = coteOff(c, p);
}
/** Valeur tapée pendant une cote : longueur mesurée (2e point dans la direction du curseur), puis écart de la ligne de cote. */
export function typedCote(v) {
  const L = fromU(v), c = V.ct; if (!c || !(L > 0)) return;
  if (!c.b) {
    const h = c.h, d = h && Math.hypot(h[0] - c.a[0], h[1] - c.a[1]);
    if (!d || d < .01) { toast('Placez d\'abord le curseur dans la direction voulue', false); return }
    c.b = [r3(c.a[0] + (h[0] - c.a[0]) / d * L), r3(c.a[1] + (h[1] - c.a[1]) / d * L)]; c.o = 0; return;
  }
  coteEnd((c.o < 0 ? -1 : 1) * Math.round(L * 1000) / 1000);
}
export const coteCancel = () => { const had = !!V.ct; V.ct = null; return had };

/** Dessin d'une cote : lignes d'attache, ligne de cote, traits obliques aux bouts, valeur. */
export function dimSvg(d, u, col = '#16171b') {
  const g = dimGeo(d), s = (+d.o || 0) >= 0 ? 1 : -1, gap = 4 * u, ext = 6 * u, tk = 5 * u;
  const ang = Math.atan2(g.u[1], g.u[0]) * 180 / Math.PI, up = ang > 90 || ang < -90 ? ang + 180 : ang, mid = [(g.A[0] + g.B[0]) / 2, (g.A[1] + g.B[1]) / 2];
  const ex = (p, P) => { const k = Math.abs(+d.o || 0) > gap ? 1 : 0; return k ? `<line x1="${p[0] + g.n[0] * s * gap}" y1="${p[1] + g.n[1] * s * gap}" x2="${P[0] + g.n[0] * s * ext}" y2="${P[1] + g.n[1] * s * ext}" stroke="${col}" stroke-width="${u}"/>` : '' };
  const tick = P => `<line x1="${P[0] - (g.u[0] + g.n[0]) * tk}" y1="${P[1] - (g.u[1] + g.n[1]) * tk}" x2="${P[0] + (g.u[0] + g.n[0]) * tk}" y2="${P[1] + (g.u[1] + g.n[1]) * tk}" stroke="${col}" stroke-width="${2 * u}"/>`;
  const sd = up === ang ? -1 : 1; // texte du côté opposé aux pièces si possible
  return ex(d.a, g.A) + ex(d.b, g.B) + `<line x1="${g.A[0] - g.u[0] * ext}" y1="${g.A[1] - g.u[1] * ext}" x2="${g.B[0] + g.u[0] * ext}" y2="${g.B[1] + g.u[1] * ext}" stroke="${col}" stroke-width="${1.2 * u}"/>` + tick(g.A) + tick(g.B)
    + `<text transform="translate(${mid[0]} ${mid[1]}) rotate(${up})" dy="${(s * sd > 0 ? 15 : -6) * u}" text-anchor="middle" font-size="${12.5 * u}" font-weight="700" fill="${col}" stroke="var(--paper)" stroke-width="${3.5 * u}" paint-order="stroke">${cm(g.L)}</text>`;
}
export function dimsSvg(lid, u) {
  let o = '<g pointer-events="none">';
  for (const d of dimsOf(lid)) o += dimSvg(d, u, annSel('d', d.id) ? 'var(--acc)' : '#16171b');
  return o + '</g>';
}
/** Aperçu de l'outil Cote. */
export function coteGhost(u) {
  const c = S.tool === 'cote' && V.ct, col = '#2f6fd6';
  let o = '<g pointer-events="none">';
  if (S.tool === 'cote' && !c && V.mth) o += `<circle cx="${V.mth.x}" cy="${V.mth.y}" r="${5 * u}" fill="${V.mth.k === 'pt' ? col : 'none'}" stroke="${col}" stroke-width="${2 * u}"/>`;
  if (c) { o += `<circle cx="${c.a[0]}" cy="${c.a[1]}" r="${4 * u}" fill="${col}"/>`; if (c.b) o += dimSvg(c, u, col); else if (c.h) o += dimSvg({ a: c.a, b: c.h, o: 0 }, u, col) }
  return o + '</g>';
}

/* ── Sélection d'un repère ou d'une cote ── */
export const annSel = (k, id) => (S.v.k === 'annot' && S.v.g === k && S.v.id === id) || (S.v.k === 'multi' && S.multi && (k === 'g' ? S.multi.guides : S.multi.dims).includes(id));
/** Repère ou cote sous le point (à quelques pixels), sinon null. */
export function annotAt(lid, p, u) {
  const P = [p.x, p.y]; let best = null, bd = 6 * u;
  for (const d of show('cotes') ? dimsOf(lid) : []) { const g = dimGeo(d), dd = Math.min(segDist(P, g.A, g.B), Math.hypot(P[0] - (g.A[0] + g.B[0]) / 2, P[1] - (g.A[1] + g.B[1]) / 2) - 10 * u); if (dd < bd) { bd = dd; best = { g: 'd', id: d.id } } }
  for (const g of show('reperes') ? guidesOf(lid) : []) { const dd = g.k === 'p' ? Math.hypot(P[0] - g.p[0], P[1] - g.p[1]) - 3 * u : Math.abs(crs([P[0] - g.p[0], P[1] - g.p[1]], g.u)), dp = g.o ? Math.min(segDist(P, g.o, g.p), Math.hypot(P[0] - (g.o[0] + g.p[0]) / 2, P[1] - (g.o[1] + g.p[1]) / 2) - 10 * u) : 1e9; const dm = Math.min(dd, dp); if (dm < bd) { bd = dm; best = { g: 'g', id: g.id } } }
  return best;
}
/** Supprimer des repères et des cotes (dans le geste en cours si within). */
export function delAnnots(lid, gIds, dIds, within) {
  const l = C.levels[lid]; if (!l || (!gIds.length && !dIds.length)) return;
  const f = () => put('levels', { ...l, guides: guidesOf(lid).filter(g => !gIds.includes(g.id)), dims: dimsOf(lid).filter(d => !dIds.includes(d.id)) });
  if (within) f(); else commit(gIds.length + dIds.length > 1 ? 'Repères et cotes supprimés' : gIds.length ? 'Repère supprimé' : 'Cote supprimée', f);
}
export function vAnnot(v) {
  const d = v.g === 'd' && dimsOf(v.lvl).find(x => x.id === v.id), g = v.g === 'g' && guidesOf(v.lvl).find(x => x.id === v.id);
  if (!d && !g) return '';
  const back = `<button class="back" data-back><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>Plan</button>`;
  return `${back}<p class="kick">${d ? 'Cote' : 'Repère'}</p><h2>${d ? cm(dimGeo(d).L) : g.k === 'l' ? 'Repère en ligne' : 'Repère ponctuel'}</h2>
  <p class="note">${d ? 'Cote posée avec l\'outil Cote : elle mesure la distance entre ses deux points. Tapez une autre valeur : le mur se déplace et la pièce s\'étire.' : 'Repère tracé avec le Mètre : les murs, poutres, pièces, portes et fenêtres s\'y accrochent.'} Suppr pour l'effacer.</p>`;
}
