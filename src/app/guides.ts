// @ts-nocheck
/* Outil Mètre (comme dans SketchUp) : mesurer une distance et tracer des repères.
   - Partir d'un mur ou d'un bord de pièce : on tire une ligne de repère parallèle, à la distance voulue.
   - Partir d'un point (angle, bout de mur, repère) : on pose un point de repère à la distance voulue.
   Les repères (par niveau, dans level.guides) servent de points d'accroche : murs, poutres, poteaux,
   pièces, portes et fenêtres s'y accrochent, ainsi qu'à leurs croisements avec les murs. */
import { commit, put, toast } from './save';
import { C, S, fromU, r3, roomsOf, rsides, uid } from './state';
import { V } from './vars';
import { cm, wallsOf } from './walls';
import { DEF, opBand, thick, wallModel } from './thick';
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
  const G = guidesOf(lid); if (!G.length) return { pts: [], lines: [] };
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
  for (const w of m.inner) band(w.a, w.b, w.t);
  for (const w of wallsOf(lid)) if (!m.onFac.has(w.id)) band(w.a, w.b, Math.max(+w.t || .07, .02));
  // ouvertures : les deux tableaux, d'une face du mur à l'autre
  for (const o of Object.values(C.openings || {})) if (o.lvl === lid) {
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
/** Point accroché pour le Mètre : { x, y, k:'pt'|'on'|'grid', u (direction de la ligne visée) }. */
export function mSnap(p, u, from, free) {
  const tol = 12 * u, { segs, pts } = metreGeo(S.lvl);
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
export function metreMove(p, u, free) { if (!V.mt) { V.mth = snapAt(p, u, null, free); return } V.mt.t = track(p, u, free) }
function finish(t) {
  if (!t || t.d < .005) { V.mt = null; return }
  V.mtLast = t.d; V.mt = null;
  if (S.ro) { toast('Distance : ' + cm(t.d)); return }
  const g = t.line ? { id: uid('g'), k: 'l', p: t.line.p, u: t.line.u.map(x => r3(x * 1e6) / 1e6) } : { id: uid('g'), k: 'p', p: t.b };
  saveG(S.lvl, [...guidesOf(S.lvl), g], (t.line ? 'Repère tracé à ' : 'Point de repère à ') + cm(t.d));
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
      o += `<line x1="${m[0] - g.u[0] * R}" y1="${m[1] - g.u[1] * R}" x2="${m[0] + g.u[0] * R}" y2="${m[1] + g.u[1] * R}" stroke="${col}" stroke-opacity=".75" stroke-width="${1.2 * u}" stroke-dasharray="${8 * u} ${5 * u}"/>`;
    } else o += cross(g.p, u, col);
  }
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
  return o + '</g>';
}
const cross = (p, u, col) => { const r = 6 * u; return `<path d="M${p[0] - r} ${p[1] - r}L${p[0] + r} ${p[1] + r}M${p[0] - r} ${p[1] + r}L${p[0] + r} ${p[1] - r}" stroke="${col}" stroke-width="${2 * u}"/>` };

export function init() {
  document.addEventListener('keydown', e => {
    const t = e.target, ds = t.dataset || {};
    if (ds.mlen !== undefined) {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); typedMetre(t.value); t.value = ''; import('./tools').then(m => m.toolsUI()); import('./plan').then(m => m.drawPlan()) }
      else if (e.key === 'Escape') { e.preventDefault(); V.mt = null; import('./tools').then(m => m.toolsUI()); import('./plan').then(m => m.drawPlan()) }
      return;
    }
    // pendant une mesure, taper un chiffre ouvre la saisie de distance
    if (S.tool === 'metre' && V.mt && /^[0-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && !t.matches('input,select,textarea')) {
      const i = document.querySelector('[data-mlen]'); if (i) { e.preventDefault(); e.stopPropagation(); i.value = e.key; i.focus() }
    }
  }, true);
}
