// @ts-nocheck
/* Épaisseur réelle des murs.
   Une pièce est dessinée par ses côtés ; on en déduit les murs :
   - façade (côté qui ne touche aucune autre pièce intérieure) : le côté est la FACE INTÉRIEURE du mur,
     l'épaisseur de façade du niveau part vers l'extérieur (on mesure une pièce de l'intérieur) ;
   - mur entre deux pièces : centré sur le côté commun, épaisseur des murs intérieurs du niveau ;
   - mur tracé à la main posé sur un côté : centré, avec sa propre épaisseur (il remplace les deux cas ci-dessus).
   Enveloppe (level.shell, contours des faces intérieures des façades) : les façades suivent l'enveloppe et non plus
   les pièces. Une pièce qui donne sur un espace vide de l'enveloppe y a une cloison ; supprimer une pièce laisse la façade.
   On en tire : les bandes de mur à dessiner, le contour extérieur (cotes hors-tout), la position des baies
   dans l'épaisseur, et le contour net de chaque pièce (faces intérieures : cotes et surfaces réelles). */
import { inState, wPh } from './phase';
import { C, S, roomIn, roomsOf, rpts } from './state';
import { WT, wallsOf } from './walls';
import { inPoly, orient, polyArea, segDist, simplify } from './geom';

export const DEF = { ext: .3, int: .1 };
/** Épaisseurs du niveau : façades et murs intérieurs (m). */
export const thick = l => ({ ext: l && +l.ext > 0 ? +l.ext : DEF.ext, int: l && +l.int > 0 ? +l.int : DEF.int });

const EPS = .004;
const same = (p, q) => Math.abs(p[0] - q[0]) <= EPS && Math.abs(p[1] - q[1]) <= EPS;
const K = p => Math.round(p[0] * 200) + ',' + Math.round(p[1] * 200);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const crs = (a, b) => a[0] * b[1] - a[1] * b[0];
const wt = w => Math.max(+w.t || WT[w.k]?.t || .07, .02);

/** Côtés d'un contour orienté, coupés aux points posés dessus. n : normale vers l'intérieur de la pièce. */
function splitSides(P, pts) {
  const out = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < EPS) continue;
    const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1], u[0]], ts = [0, 1];
    for (const q of pts) if (segDist(q, a, b) <= EPS) { const t = ((q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1]) / L; if (t > 1e-6 && t < 1 - 1e-6) ts.push(t) }
    ts.sort((x, y) => x - y);
    for (let k = 0; k + 1 < ts.length; k++) if ((ts[k + 1] - ts[k]) * L > EPS) out.push({ a: [a[0] + (b[0] - a[0]) * ts[k], a[1] + (b[1] - a[1]) * ts[k]], b: [a[0] + (b[0] - a[0]) * ts[k + 1], a[1] + (b[1] - a[1]) * ts[k + 1]], u, n });
  }
  return out;
}
/** Mur tracé qui recouvre un morceau de côté (même direction, à 2 cm près). */
function coverWall(ws, s) {
  const m = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2];
  return ws.find(w => { const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); if (L < EPS) return false; const c = Math.abs(crs([(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], s.u)); return c < .02 && segDist(m, w.a, w.b) < .02 });
}
/** Intersection des droites (p + t·u) et (q + s·v) ; null si parallèles. */
function meet(p, u, q, v) { const d = crs(u, v); if (Math.abs(d) < 1e-6) return null; const t = crs(sub(q, p), v) / d; return [p[0] + u[0] * t, p[1] + u[1] * t] }
/** Point de départ (ou d'arrivée) d'une bande décalée de `o` le long de la normale `m`, raccordée au côté voisin décalé de `o2`. */
function joint(v, e, o, nb, o2, start) {
  const p = [v[0] + e.m[0] * o, v[1] + e.m[1] * o];
  if (!nb) return p;
  const q = [v[0] + nb.m[0] * o2, v[1] + nb.m[1] * o2], x = meet(p, e.u, q, nb.u);
  if (!x || Math.hypot(x[0] - v[0], x[1] - v[1]) > 3 * Math.max(Math.abs(o), Math.abs(o2), .05)) return p;
  return x;
}

const memo = new Map();
/** Modèle des murs d'un niveau (mis en cache tant que pièces, murs et épaisseurs ne changent pas). */
/** Enveloppe de façades d'un niveau (liste de contours), ou []. */
export const shellOf = lid => { const l = C.levels[lid]; return l && Array.isArray(l.shell) ? l.shell.filter(P => Array.isArray(P) && P.length >= 3) : [] };
export function wallModel(lid, rs = roomsOf(lid), ws = wallsOf(lid), sh = shellOf(lid)) {
  const l = C.levels[lid], T = thick(l);
  const hidR = sh.length ? Object.values(C.rooms).filter(r => r.lvl === lid && !roomIn(r) && r.type !== 'exterieur').map(rpts) : [];
  // murs tracés absents de l'état affiché (démolis en projet, à construire en existant) : sur un côté de pièce, il n'y a pas de mur
  const hid = Object.values(C.walls || {}).filter(w => w.lvl === lid && !inState(wPh(w)));
  const key = JSON.stringify([T, rs.map(r => [r.id, r.type === 'exterieur', rpts(r)]), ws.map(w => [w.id, w.a, w.b, w.t, w.k]), hid.map(w => [w.id, w.a, w.b]), sh, hidR]);
  const hit = memo.get(lid); if (hit && hit.key === key) return hit.m;
  let m; try { m = build(rs, ws, T, hid, sh, hidR); m.free = freeShifts(m, rs, ws) } catch (e) { console.warn('Calcul des murs impossible', lid, e); m = plain(rs, T) }
  memo.set(lid, { key, m }); return m;
}
/** Repli si le calcul des murs échoue (audit passe 4, Q1) : chaque côté de pièce devient un mur simple, sans façade.
    La maison s'ouvre et se corrige toujours ; `failed` prévient l'utilisateur sur le plan. */
function plain(rs, T) {
  const inner = [], seen = new Set(), net = {}, outer = [];
  for (const r of rs) {
    if (r.type === 'exterieur') continue;
    const P = orient(rpts(r)); net[r.id] = P; outer.push(...P);
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = [K(a), K(b)].sort().join('|');
      if (!(L >= EPS) || seen.has(k)) continue; seen.add(k); inner.push({ a, b, t: T.int, u: [(b[0] - a[0]) / L, (b[1] - a[1]) / L], rid: r.id });
    }
  }
  return { T, fac: [], inner, onFac: new Set(), net, outer, all: [], free: new Map(), failed: true };
}

function build(rs, ws, T, hid = [], sh = [], hidR = []) {
  const ins = rs.filter(r => r.type !== 'exterieur').map(r => ({ r, P: orient(simplify(rpts(r))) })).filter(x => x.P.length >= 3 && polyArea(x.P) > 1e-4);
  const SH = sh.map(P => orient(simplify(P))).filter(P => P.length >= 3 && polyArea(P) > 1e-4);
  const pts = [...ins.flatMap(x => x.P), ...ws.flatMap(w => [w.a, w.b]), ...SH.flat()];
  const all = [];
  for (const x of ins) for (const s of splitSides(x.P, pts)) all.push({ ...s, rid: x.r.id });
  if (SH.length) {
    // enveloppe : vide de l'enveloppe (hors pièces, hors parties démolies ou pas encore construites)
    const inSh = p => SH.some(P => inPoly(P, p[0], p[1])) && !hidR.some(P => inPoly(P, p[0], p[1])), inRm = p => ins.some(x => inPoly(x.P, p[0], p[1]));
    const mid = s => [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2], off = (p, n, d) => [p[0] + n[0] * d, p[1] + n[1] * d];
    const own = new Set(all.map(s => K(s.a) + '>' + K(s.b)));
    // façades de l'enveloppe là où aucune pièce ne les longe
    for (const P of SH) for (const s of splitSides(P, pts)) { if (own.has(K(s.a) + '>' + K(s.b))) continue; const q = off(mid(s), s.n, .01); if (!inSh(q) || inRm(q)) continue; all.push({ ...s, rid: null, sh: true }) }
    // côté de pièce qui donne sur le vide de l'enveloppe : le vide est « en face », c'est donc une cloison
    const dirs = new Set(all.map(s => K(s.a) + '>' + K(s.b)));
    for (const s of all.slice()) { if (s.rid == null || dirs.has(K(s.b) + '>' + K(s.a))) continue; const q = off(mid(s), s.n, -.01); if (inSh(q) && !inRm(q)) all.push({ a: s.b, b: s.a, u: [-s.u[0], -s.u[1]], n: [-s.n[0], -s.n[1]], rid: null, sh: true }) }
  }
  // un morceau de côté parcouru en sens inverse par une autre pièce est un mur intérieur ; sinon c'est une façade
  const dir = new Map(); for (const s of all) dir.set(K(s.a) + '>' + K(s.b), s);
  for (const s of all) { s.out = !dir.has(K(s.b) + '>' + K(s.a)); s.m = [-s.n[0], -s.n[1]]; s.w = coverWall(ws, s); s.gap = !s.out && !s.w && !!coverWall(hid, s) }
  // bandes de façade : de o0 à o1 le long de la normale extérieure m
  const fac0 = all.filter(s => s.out);
  // en bord de maison, tout mur part vers l'extérieur depuis le bord de la pièce : le mur tracé avec son épaisseur, sinon celle des façades
  for (const s of fac0) { s.o0 = 0; s.o1 = s.w ? wt(s.w) : T.ext }
  // morceaux alignés de même épaisseur : un seul tronçon (pas de couture dans les hachures)
  const nxt = new Map(), prv = new Map(); for (const s of fac0) { nxt.set(K(s.a), s) }
  const joinable = (p, s) => p && s && p !== s && Math.abs(crs(p.u, s.u)) < 1e-6 && p.u[0] * s.u[0] + p.u[1] * s.u[1] > 0 && Math.abs(p.o0 - s.o0) < 1e-6 && Math.abs(p.o1 - s.o1) < 1e-6 && p.w === s.w;
  for (const s of fac0) { const n = nxt.get(K(s.b)); if (joinable(s, n)) prv.set(n, s) }
  const fac = [];
  for (const s of fac0) {
    if (prv.has(s) && prv.get(s) !== s) { let p = prv.get(s), g = 0; while (prv.has(p) && p !== s && g++ < 999) p = prv.get(p); if (p !== s) continue }
    const m = { ...s }; let n = nxt.get(K(m.b)), g = 0;
    while (joinable(m, n) && n !== s && g++ < 999) { m.b = n.b; n = nxt.get(K(m.b)) }
    fac.push(m);
  }
  const from = new Map(); for (const s of fac) from.set(K(s.a), s);
  const to = new Map(); for (const s of fac) to.set(K(s.b), s);
  for (const s of fac) {
    const pv = to.get(K(s.a)), nx = from.get(K(s.b));
    s.q = [joint(s.a, s, s.o0, pv, pv && pv.o0, 1), joint(s.b, s, s.o0, nx, nx && nx.o0, 0), joint(s.b, s, s.o1, nx, nx && nx.o1, 0), joint(s.a, s, s.o1, pv, pv && pv.o1, 1)];
  }
  // murs intérieurs (une seule fois par côté commun), hors murs tracés qui se dessinent eux-mêmes
  const inner = [], seen = new Set();
  for (const s of all) if (!s.out && !s.w && !s.gap) { const k = [K(s.a), K(s.b)].sort().join('|'); if (seen.has(k)) continue; seen.add(k); inner.push({ a: s.a, b: s.b, t: T.int, u: s.u, rid: s.rid }) }
  // murs tracés posés sur une façade : ils font partie de la bande de façade
  const onFac = new Set(fac.filter(s => s.w).map(s => s.w.id));
  // contour net de chaque pièce : chaque côté recule vers l'intérieur de la demi-épaisseur qui lui revient
  const net = {};
  for (const x of ins) {
    const S = all.filter(s => s.rid === x.r.id).map(s => ({ ...s, d: s.out ? -s.o0 : s.w ? wt(s.w) / 2 : s.gap ? 0 : T.int / 2 }));
    const P = [];
    for (let i = 0; i < S.length; i++) {
      const p = S[(i + S.length - 1) % S.length], s = S[i];
      const a = [s.a[0] + s.n[0] * s.d, s.a[1] + s.n[1] * s.d], pa = [p.a[0] + p.n[0] * p.d, p.a[1] + p.n[1] * p.d];
      const x2 = meet(pa, p.u, a, s.u);
      if (x2) P.push(x2); else { P.push([s.a[0] + p.n[0] * p.d, s.a[1] + p.n[1] * p.d]); if (Math.abs(p.d - s.d) > 1e-4) P.push(a) }
    }
    net[x.r.id] = simplify(P);
  }
  // contour extérieur : points des bandes (pour les cotes hors-tout)
  const outer = fac.flatMap(s => [s.q[2], s.q[3]]);
  return { T, fac, inner, onFac, net, outer, all };
}

/** Contour net (faces intérieures) d'une pièce. */
export function netPts(r) { if (r.type === 'exterieur') return rpts(r); const m = wallModel(r.lvl); return m.net[r.id] && m.net[r.id].length >= 3 ? m.net[r.id] : rpts(r) }
/** Surface nette (entre faces intérieures des murs). */
export function netArea(r) { return polyArea(netPts(r)) }
/** Position d'une baie dans l'épaisseur du mur : { o (ouverture recalée au milieu du mur), T (épaisseur) } ou null (mur intérieur). */
export function opBand(o) {
  const m = wallModel(o.lvl), h = o.dir === 'h';
  for (const s of m.fac) {
    if (h ? Math.abs(s.u[1]) > .01 : Math.abs(s.u[0]) > .01) continue;
    if (segDist([o.x, o.y], s.a, s.b) > .02) continue;
    const c = (s.o0 + s.o1) / 2;
    return { o: { ...o, x: o.x + s.m[0] * c, y: o.y + s.m[1] * c }, T: s.o1 - s.o0, n: s.m };
  }
  if (m.free.size) for (const w of wallsOf(o.lvl)) { const s = m.free.get(w.id); if (!s || (h ? Math.abs(w.a[1] - w.b[1]) : Math.abs(w.a[0] - w.b[0])) > .002 || segDist([o.x, o.y], w.a, w.b) > .02) continue; const t = wt(w); return { o: { ...o, x: o.x + s[0], y: o.y + s[1] }, T: t, n: [s[0] * 2 / t, s[1] * 2 / t] } }
  return null;
}
/** Bandes et murs intérieurs au plan de l'app. `hp` : motif des porteurs (hachures), u : taille d'un pixel. */
export function bodySvg(lid, u, rs, ws, col = '#16171b', fill = 'url(#hpw)', lw, sh) {
  const m = wallModel(lid, rs, ws, sh || shellOf(lid)), w0 = lw ?? 1.2 * u;
  let o = '';
  for (const s of m.inner) o += `<line x1="${s.a[0]}" y1="${s.a[1]}" x2="${s.b[0]}" y2="${s.b[1]}" stroke="${col}" stroke-width="${Math.max(s.t, 2 * u)}" stroke-linecap="square"/>`;
  for (const s of m.fac) o += `<path d="M${s.q.map(p => p.join(' ')).join('L')}Z" fill="${s.w && s.w.k !== 'porteur' ? col : fill}"/>`;
  // traits de contour : faces intérieure et extérieure des façades
  let d = '';
  for (const s of m.fac) d += `M${s.q[0].join(' ')}L${s.q[1].join(' ')}M${s.q[3].join(' ')}L${s.q[2].join(' ')}`;
  if (d) o += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w0}" stroke-linecap="square"/>`;
  return o;
}
/** Un trait [a, b] prolonge-t-il une façade, vers l'extérieur de la maison ? Son épaisseur part alors du même côté qu'elle : { m } ou null. */
function carryOn(m, P, [a, b]) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) return null; const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  for (const [e, s] of [[a, 1], [b, -1]]) { const q = [e[0] + u[0] * s * .05, e[1] + u[1] * s * .05];
    for (const f of m.fac) for (const [z, k] of [[f.b, 1], [f.a, -1]]) {
      if (Math.abs(crs(f.u, u)) > .01 || (f.u[0] * u[0] + f.u[1] * u[1]) * s * k < 0) continue; const d = sub(e, z), o = d[0] * f.m[0] + d[1] * f.m[1];
      if (Math.abs(d[0] * f.u[0] + d[1] * f.u[1]) > .01 || o < -.01 || o > f.o1 + .01) continue;
      if (P.some(p => inPoly(p, q[0] - f.m[0] * .01, q[1] - f.m[1] * .01) || inPoly(p, q[0] + f.m[0] * .01, q[1] + f.m[1] * .01))) continue; // vers l'intérieur : c'est une cloison
      return { m: f.m };
    } }
  return null;
}
/** À l'angle, le mur suivant (sens v) garde son épaisseur du même côté que le précédent (sens d, normale n). */
function turn(d, n, v) { const h = Math.sign(crs(d, n)), l = Math.hypot(v[0], v[1]) || 1; return [-v[1] / l * h, v[0] / l * h] }
/** Murs tracés qui prolongent une façade sans fermer encore de pièce : { id : décalage }. Le mur suivant, à l'angle, garde le même côté. */
function freeShifts(m, rs, ws) {
  const out = new Map(), P = rs.filter(r => r.type !== 'exterieur').map(rpts), used = new Set(m.all.filter(s => s.w).map(s => s.w.id)), W = ws.filter(w => !used.has(w.id)), Q = [];
  const add = (w, n) => { out.set(w.id, [n[0] * wt(w) / 2, n[1] * wt(w) / 2]); Q.push([w, n]) };
  for (const w of W) { const c = carryOn(m, P, [w.a, w.b]); if (c) add(w, c.m) }
  while (Q.length) { const [w, n] = Q.shift(); for (const e of ['a', 'b']) { const L = W.filter(x => x !== w && (same(x.a, w[e]) || same(x.b, w[e]))); if (L.length !== 1 || out.has(L[0].id)) continue;
    const x = L[0], o = w[e === 'a' ? 'b' : 'a'], d = sub(w[e], o), far = same(x.a, w[e]) ? x.b : x.a; add(x, turn(d, n, sub(far, w[e]))) } }
  return out;
}
/** Raccords dans l'épaisseur : le bout d'un mur posé au centre ou au ras d'une face, relié au bout de mur qu'il prolonge.
    Sans eux, l'espace fermé par ces murs ne deviendrait pas une pièce. */
export function bridges(lid) {
  const m = wallModel(lid), ws = wallsOf(lid), out = [];
  const go = (e, z, u, n, lo, hi) => { const d = sub(e, z), o = d[0] * n[0] + d[1] * n[1]; if (Math.abs(d[0] * u[0] + d[1] * u[1]) < .005 && Math.abs(o) > .004 && o > lo - .005 && o < hi + .005) out.push([e, z]) };
  for (const w of ws) for (const e of [w.a, w.b]) {
    for (const f of m.fac) if (f.w !== w) { go(e, f.a, f.u, f.m, 0, f.o1); go(e, f.b, f.u, f.m, 0, f.o1) }
    for (const x of ws) if (x !== w) { const L = Math.hypot(x.b[0] - x.a[0], x.b[1] - x.a[1]); if (L < .05) continue; const u = [(x.b[0] - x.a[0]) / L, (x.b[1] - x.a[1]) / L], t = wt(x) / 2; go(e, x.a, u, [-u[1], u[0]], -t, t); go(e, x.b, u, [-u[1], u[0]], -t, t) }
  }
  return out;
}
/** Décalage d'un trait en cours de tracé, ou null. `last` : le mur qu'on vient de poser dans la même suite. */
export function openShift(s, t, last, lid = S.lvl) { const f = last && freeShift(last); if (f) { const n = turn(sub(last.b, last.a), f, sub(s[1], s[0])); return [n[0] * t / 2, n[1] * t / 2] } const c = carryOn(wallModel(lid), roomsOf(lid).filter(r => r.type !== 'exterieur').map(rpts), s); return c && [c.m[0] * t / 2, c.m[1] * t / 2] }
/** Mur tracé posé en bord de maison : décalage de son trait vers l'extérieur (il part du bord de la pièce), sinon null. */
export function wallShift(w, rs, ws) {
  const m = wallModel(w.lvl, rs, ws), S = m.fac.filter(s => s.w && s.w.id === w.id); if (!S.length) return null;
  const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), on = S.reduce((a, s) => a + Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), 0);
  if (on < .9 * L) return null;
  const t = wt(w); return [S[0].m[0] * t / 2, S[0].m[1] * t / 2];
}
/** Mur tracé qui prolonge une façade sans fermer de pièce : son décalage, sinon null. Il se dessine lui-même, contrairement à ceux du bord. */
export const freeShift = (w, rs, ws) => wallModel(w.lvl, rs, ws).free.get(w.id) || null;
/** Le mur à l'endroit où on le voit : décalé s'il prolonge une façade. */
export function placed(w) { const s = freeShift(w); return s ? { ...w, a: [w.a[0] + s[0], w.a[1] + s[1]], b: [w.b[0] + s[0], w.b[1] + s[1]] } : w }
export function init() {}
