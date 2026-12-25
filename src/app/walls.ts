// @ts-nocheck
/* Murs tracés trait par trait (cloisons et murs porteurs).
   Un mur : { id, lvl, a:[x,y], b:[x,y], k:'cloison'|'porteur', t: épaisseur en m }.
   Les extrémités s'accrochent aux autres murs (bouts et milieu de trait) et aux angles des pièces :
   c'est ce qui permet de les relier. */
import { show } from './display';
import { PH_W, COL_DEMOL, COL_NEUF, demolWalls, inState, keepAsDemol, newPh, opPh, phase, wPh } from './phase';
import { renderAll, sheet } from './panels';
import { GRID } from './ref';
import { commit, del, put } from './save';
import { $, C, S, esc, fromU, mm, r3, rArea, roomsOf, rpts, rsides, uid } from './state';
import { toast } from './save';
import { drawPlan, mag, pu } from './plan';
import { toolsUI } from './tools';
import { V } from './vars';
import { autoRooms, delRoom, mergeRooms } from './rooms';
import { wallKindRule } from './rules';
import { askLen } from './saisie';
import { freeShift, murVu, shellOf, thick, turn, wallEnds, wallShift, wallModel } from './thick';
import { freezeShell } from './shell';
import { guideSnap } from './guides';
import { fromPoly, isPoly } from './state';
import { followOpens } from './follow';
import { inPoly, polyArea, signedArea, simplify } from './geom';
/** Changement de murs : si des murs se referment, la pièce qu'ils entourent est créée dans le même geste (une seule annulation). */
function wcommit(msg, fn, lid = S.lvl) { let made = 0; commit('', () => { fn(); made = autoRooms(lid) }); toast(made ? `${msg} · ${made > 1 ? made + ' pièces créées' : 'pièce créée'}` : msg) }

export const WT = { cloison: { n: 'Cloison', t: .07 }, porteur: { n: 'Mur porteur', t: .2 } };
/** Épaisseur du prochain mur : celle tapée la dernière fois pour ce type ; sinon, un porteur prend celle des façades du niveau. */
const CLE_T = 'mareno-epaisseur-murs';
let epais = {}; try { epais = JSON.parse(localStorage.getItem(CLE_T) || '{}') || {} } catch { /* valeurs d'origine */ }
export const wallT = (k = S.wallKind || 'cloison') => +epais[k] > 0 ? +epais[k] : k === 'porteur' ? thick(C.levels[S.lvl]).ext : WT[k].t;
export function setWallT(k, t) { epais = { ...epais, [k]: t }; try { localStorage.setItem(CLE_T, JSON.stringify(epais)) } catch { /* retenue jusqu'à la fermeture */ } }
export const wallsOf = lid => Object.values(C.walls || {}).filter(w => w.lvl === lid && inState(wPh(w)));
export const wlen = w => Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < .002;
/** Pas d'accroche à la souris : 1 cm (les murs se règlent au centimètre). */
export const wStep = u => .01;
const gs = (v, st = GRID) => r3(Math.round(v / st) * st);
export const cm = mm; // longueur dans l'unité choisie
function proj(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0;
  return [a[0] + t * dx, a[1] + t * dy];
}
const roomSegs = lid => roomsOf(lid).flatMap(r => rsides(r).map(sd => [sd.a, sd.b, r.type !== 'exterieur']));

/** Point accroché : bout de mur / angle de pièce, sinon point sur un mur, sinon pas de 1 cm.
    `from` : point de départ du trait (pour garder l'horizontale / la verticale), `free` : Maj enfoncée, `skip` : murs ignorés. */
/** Axe des façades (milieu de leur épaisseur), pour poser une poutre dans le mur : [a, b, milieu]. */
function facAxes(lid) {
  return wallModel(lid).fac.filter(f => f.q).map(f => { const a = [(f.q[0][0] + f.q[3][0]) / 2, (f.q[0][1] + f.q[3][1]) / 2], b = [(f.q[1][0] + f.q[2][0]) / 2, (f.q[1][1] + f.q[2][1]) / 2]; return [a, b, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]] });
}
export function wSnap(p, u, from, free, skip, beam) {
  const tol = 14 * u, ws = wallsOf(S.lvl).filter(w => !skip || !skip.has(w.id));
  // j : le point appartient à un mur (ou au départ de la chaîne) : y arriver termine la chaîne
  const pts = [], mur = S.tool === 'wall' && !beam && !skip, B = mur ? corps() : [], faces = B.flatMap(({ q }) => [[q[0], q[1]], [q[3], q[2]]]);
  if (!mur) for (const w of ws) pts.push([w.a, 1], [w.b, 1]);
  // angle de pièce : y arriver termine aussi la chaîne (audit passe 6, T3), sauf en longeant un côté pour tourner à l'angle
  const RS = mur ? roomsOf(S.lvl).filter(r => r.type === 'exterieur').flatMap(r => rsides(r).map(sd => [sd.a, sd.b])) : roomSegs(S.lvl), joins = q => !from || !(mur ? faces.map(f => [...f, 1]) : RS).some(([a, b, j]) => j && segD(from, a, b) < .002 && segD(q, a, b) < .002);
  for (const r of roomsOf(S.lvl)) if (!mur || r.type === 'exterieur') for (const q of rpts(r)) pts.push([q, r.type !== 'exterieur' && joins(q)]);
  // pour un mur : les coins des murs tels qu'ils sont dessinés, jamais les bouts de leur trait
  if (mur) for (const { q } of sommets()) pts.push([q, joins(q)]);
  if (V.wc) pts.push([V.wc.s, 1]);
  const GS = guideSnap(S.lvl); for (const q of GS.pts) pts.push([q]);
  const FA = beam ? facAxes(S.lvl) : [];
  for (const [a, b, m] of FA) pts.push([a], [b], [m]);
  // bout de mur ou angle de façade : le nouveau mur le prolonge, au centre ou au ras d'une face (audit passe 6)
  if (mur && from && V.wc) { V.wc.p = p; if (V.wc.ang != null) { if (V.wc.cap && !V.wc.last) from = axeCap(p, from); return angSnap(p, from, u) } }
  if (mur && (!free || !from)) { if (!from) { const c = departAt(p, u); if (c) return c } else { if (V.wc?.cap && !V.wc.last) from = axeCap(p, from); const c = arrive(p, from, u); if (c) return c } }
  else if (mur && from) { const c = arrive(p, from, u, true); if (c) return c }
  let best = null, bd = tol;
  for (const [q, j] of pts) { const d = Math.hypot(q[0] - p.x, q[1] - p.y); if (d < bd - 1e-9 || (j && d <= bd + 1e-9 && best && !best.j)) { bd = d; best = { x: r3(q[0]), y: r3(q[1]), k: 'pt', j: !!j } } }
  if (best) { if (mur) best.n = best.j && V.wc && near([best.x, best.y], V.wc.s) ? 'Refermer' : ws.some(w => near(w.a, [best.x, best.y]) || near(w.b, [best.x, best.y])) ? 'Bout de mur' : best.j ? 'Angle' : ''; return best }
  // poutre : une extrémité dans l'épaisseur d'une façade, ou qui la traverse (jusqu'à 1 m dehors), se pose sur l'axe du mur
  if (beam) for (const f of wallModel(S.lvl).fac) {
    const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]), om = (f.o0 + f.o1) / 2;
    const tt = (p.x - f.a[0]) * f.u[0] + (p.y - f.a[1]) * f.u[1], oo = (p.x - f.a[0]) * f.m[0] + (p.y - f.a[1]) * f.m[1];
    if (tt < -f.o1 || tt > L + f.o1 || oo < f.o0 - 2 * u || oo > f.o1 + 1) continue;
    let q = [f.a[0] + f.u[0] * tt + f.m[0] * om, f.a[1] + f.u[1] * tt + f.m[1] * om];
    // depuis le départ de la poutre : on garde sa direction (droite si elle l'est presque) et elle s'arrête sur l'axe
    if (from) {
      let dx = p.x - from[0], dy = p.y - from[1];
      if (!free) { if (Math.abs(dy) < .14 * Math.abs(dx)) dy = 0; else if (Math.abs(dx) < .14 * Math.abs(dy)) dx = 0 }
      const den = dx * f.m[0] + dy * f.m[1];
      if (Math.abs(den) > 1e-6) { const k = ((f.a[0] + f.m[0] * om - from[0]) * f.m[0] + (f.a[1] + f.m[1] * om - from[1]) * f.m[1]) / den; if (k > 0) q = [from[0] + dx * k, from[1] + dy * k] }
    }
    return { x: r3(q[0]), y: r3(q[1]), k: 'on', j: false };
  }
  let x = p.x, y = p.y, lock = null;
  if (from && !free) {
    const dx = x - from[0], dy = y - from[1], a = Math.abs(Math.atan2(dy, dx) * 180 / Math.PI) % 90;
    if (a < 8 || a > 82) { if (Math.abs(dx) > Math.abs(dy)) { y = from[1]; lock = 'h' } else { x = from[0]; lock = 'v' } }
  }
  let on = null, od = tol, oj = false, onW = false;
  for (const [a, b, j] of [...(mur ? faces.map(f => [...f, 2]) : ws.map(w => [w.a, w.b, 1])), ...FA.map(([a, b]) => [a, b]), ...RS, ...GS.lines]) {
    const q = proj([x, y], a, b), d = Math.hypot(q[0] - x, q[1] - y);
    if (mur && lock && Math.abs(lock === 'h' ? q[1] - y : q[0] - x) > .003) continue; // il passe à côté
    if (d < od) { od = d; on = q; oj = !!j; onW = j === 1 }
  }
  // dans l'épaisseur d'un mur, même loin de son trait : on s'accroche à lui
  if (!on && mur) { const b = bandAt([x, y]); if (b) { on = b; oj = true } }
  if (on) { const x1 = r3(lock === 'v' ? x : on[0]), y1 = r3(lock === 'h' ? y : on[1]); return { x: x1, y: y1, k: 'on', j: oj && (onW || joins([x1, y1])), n: mur && oj ? 'Mur' : '' } }
  // aligné avec un angle ou un bout de mur plus loin : une ligne le montre
  if (mur && !free) {
    const al = i => { let b = null, bd = 8 * u; const v = i ? y : x; for (const [q] of [...roomsOf(S.lvl).filter(r => r.type === 'exterieur').flatMap(rpts), ...corps().flatMap(c => c.q), ...(V.wc ? [V.wc.s] : [])].map(q => [q])) { const d = Math.abs(q[i] - v); if (d < bd && !(from && Math.abs(q[i] - from[i]) < .002)) { bd = d; b = q[i] } } return b };
    const X = lock === 'v' ? null : al(0), Y = lock === 'h' ? null : al(1);
    if (X != null || Y != null) return { x: X ?? (lock === 'v' ? r3(x) : gs(x)), y: Y ?? (lock === 'h' ? r3(y) : gs(y)), k: 'grid', n: 'Aligné', al: [X, Y] };
  }
  // longueur arrondie au pas depuis le point de départ (une cloison de 2,37 m reste à 2,37 m même si le départ est hors grille)
  const st = wStep(u);
  if (lock === 'h') return { x: r3(from[0] + gs(x - from[0], st)), y: r3(y), k: 'grid' };
  if (lock === 'v') return { x: r3(x), y: r3(from[1] + gs(y - from[1], st)), k: 'grid' };
  return { x: gs(x, st), y: gs(y, st), k: 'grid' };
}

/** Bouts à prolonger : façades (à un angle saillant) et murs libres. { p : bout, u : sens, m : normale, T : épaisseur, w } */
function caps() {
  const m = wallModel(S.lvl), ws = wallsOf(S.lvl), out = [], RS = roomSegs(S.lvl), inR = q => roomsOf(S.lvl).some(r => r.type !== 'exterieur' && inPoly(rpts(r), q[0], q[1]));
  const go = (p, u, n, T, w) => { if (!inR([p[0] + u[0] * .05 + n[0] * .01, p[1] + u[1] * .05 + n[1] * .01]) && !inR([p[0] + u[0] * .05 - n[0] * .01, p[1] + u[1] * .05 - n[1] * .01])) out.push({ p, u, m: n, T, w }) };
  for (const f of m.fac) if (!f.net) { go(f.q[1], f.u, f.m, f.o1 - f.o0); go(f.q[0], [-f.u[0], -f.u[1]], f.m, f.o1 - f.o0) } // de sa face intérieure, là où elle est dessinée, à sa face extérieure
  for (const w of ws) if (!m.couv.has(w.id)) for (const [e, o] of [['a', 'b'], ['b', 'a']]) {
    if (ws.some(x => x !== w && segD(w[e], x.a, x.b) < .01) || RS.some(([a, b, j]) => j && segD(w[e], a, b) < .01)) continue;
    const L = wlen(w); if (L < .05) continue; const v = [(w[e][0] - w[o][0]) / L, (w[e][1] - w[o][1]) / L]; const f = m.free.get(w.id), lf = f && Math.hypot(...f), sh = f || [0, 0], c = [w[e][0] + sh[0] + v[0] * .02, w[e][1] + sh[1] + v[1] * .02];
    if (corps().some(x => x.w !== w && dedans(x.q, c))) continue; // il s'appuie contre un autre mur : ce n'est pas un bout libre
    // son épaisseur part d'un côté : il se prolonge comme une façade
    out.push(f ? { p: w[e], u: v, m: [f[0] / lf, f[1] / lf], T: +w.t || .07, src: w } : { p: w[e], u: v, m: [-v[1], v[0]], T: +w.t || .07, w });
  }
  return out;
}
/** Points de départ à ce bout de mur : face intérieure, centre, face extérieure ; et l'angle extérieur, là où deux façades se croisent.
    Le mur part exactement du point choisi : sa ligne est la face intérieure, celle qu'on mesure ; son épaisseur va vers l'extérieur (sideOf). */
function capPts(L) {
  const at = (c, d) => [r3(c.p[0] + c.m[0] * d), r3(c.p[1] + c.m[1] * d)], out = [];
  for (const c of L) { const F = c.w ? -c.T / 2 : 0;
    for (const [k, d, n] of [['i', 0, c.w ? 'Face du mur' : 'Face intérieure'], ['c', c.T / 2, 'Centre du mur'], ['e', c.T, c.w ? 'Face du mur' : 'Face extérieure']]) { const q = at(c, F + d); if (!out.some(o => near(o.q, q))) out.push({ q, k, c, n }) } }
  const [a, b] = L; if (a && b && !a.w && !b.w && Math.abs(a.m[0] * b.m[0] + a.m[1] * b.m[1]) < .01) out.push({ q: at(a, 0).map((v, i) => r3(v + (a.m[i] * a.T + b.m[i] * b.T) / 2)), k: 'c', c: a, n: 'Centre de l\'angle' }, { q: at(a, 0).map((v, i) => r3(v + a.m[i] * a.T + b.m[i] * b.T)), k: 'a', c: a, n: 'Angle extérieur' });
  return out;
}
/** Bout de mur sous le curseur : le point le plus proche sur son épaisseur. */
function capAt(p, u) {
  let best = null, bd = 14 * u; const C0 = caps();
  for (const c of C0) {
    const x = (p.x - c.p[0]) * c.u[0] + (p.y - c.p[1]) * c.u[1], y = (p.x - c.p[0]) * c.m[0] + (p.y - c.p[1]) * c.m[1] + (c.w ? c.T / 2 : 0), ex = c.w ? 0 : c.T;
    const d = Math.max(0, x - ex, -x - 4 * u) + Math.max(0, -y, y - c.T); if (d < bd) { bd = d; best = c }
  }
  if (!best) return null;
  const L = C0.filter(o => near(o.p, best.p)), D = capPts(L), r = q => Math.hypot(q[0] - p.x, q[1] - p.y), z = D.reduce((a, o, i) => r(o.q) < r(D[a].q) - 1e-6 ? i : a, 0), o = D[z];
  return { x: o.q[0], y: o.q[1], k: 'pt', j: true, n: o.n, D: D.map(x => x.q), z, cap: { ...o, L } };
}
/** Départ au centre d'un bout de mur : le mur qui le prolonge reste centré sur lui. */
function axeCap(p, from) {
  const { c: c0, k, q, L } = V.wc.cap, dx = p.x - q[0], dy = p.y - q[1], l = Math.hypot(dx, dy), dans = c => l > .02 && (dx * c.u[0] + dy * c.u[1]) / l > .95, c = L.find(dans) || c0; if (k !== 'c' || c.w) return from;
  const d = dans(c) ? -wallT() / 2 : 0;
  V.wc.a = V.wc.s = [r3(q[0] + c.m[0] * d), r3(q[1] + c.m[1] * d)]; return V.wc.a;
}
/** Départ le long d'un mur, tel qu'il est dessiné : sur l'une de ses faces ou à son centre s'il est assez gros à l'écran pour viser, sinon sur sa face intérieure.
    Au ras de son bout, le coin lui-même. */
function faceAt(P, u) {
  const B = corps(); let best = null, bd = 6 * u, bc = 0;
  for (const s of B) {
    const T = s.t, x = P[0] - s.A[0], y = P[1] - s.A[1], t = x * s.v[0] + y * s.v[1], o = x * s.n[0] + y * s.n[1], d = Math.max(0, s.lo - o, o - s.hi); if (t < s.x0 || t > s.x1 || d >= bd + 1e-6) continue;
    const at = k => [r3(s.A[0] + s.v[0] * t + s.n[0] * k), r3(s.A[1] + s.v[1] * t + s.n[1] * k)], gros = T >= 14 * u, k0 = s.f || !s.m ? s.lo : s.m[0] * s.n[0] + s.m[1] * s.n[1] > 0 ? s.lo : s.hi;
    const z = o < s.lo + T / 3 ? 0 : o > s.hi - T / 3 ? 2 : 1, n = s.n, [qx, qy] = at(gros ? [s.lo, (s.lo + s.hi) / 2, s.hi][z] : s.m || s.f ? k0 : (s.lo + s.hi) / 2);
    // deux murs l'un sur l'autre : le point le plus proche, jamais une face cachée dans l'autre mur
    const c = Math.hypot(qx - P[0], qy - P[1]) + (B.some(e => e !== s && dedans(e.q, [qx, qy])) ? 9 : 0); if (best && d > bd - 1e-6 && c >= bc) continue;
    bd = d; bc = c;
    best = gros ? { x: qx, y: qy, k: 'on', j: true, n: z === 1 ? 'Mur, au centre' : s.f ? z ? 'Mur, face extérieure' : 'Mur, face intérieure' : 'Mur, sur sa face', D: [s.lo, (s.lo + s.hi) / 2, s.hi].map(at), z, face: { v: s.v, m: z === 1 ? null : s.f || z ? n : [-n[0], -n[1]] } }
      : { x: qx, y: qy, k: 'on', j: true, n: 'Mur', face: { v: s.v, m: s.m || (s.f ? n : null) } };
  }
  return best;
}
const COINS = new WeakMap();
/** Les coins qu'on voit : là où le contour du dessin tourne. [{ q, s : mur, i : sommet }] */
function sommets() {
  const B = corps(); let L = COINS.get(B); if (L) return L;
  // tout autour du point, la part pleine : la moitié sur une face, plus ou moins à un angle
  const tourne = q => { let n = 0; for (let k = 0; k < 24; k++) { const a = (k + .5) * Math.PI / 12, x = q[0] + Math.cos(a) * .004, y = q[1] + Math.sin(a) * .004; if (B.some(o => inPoly(o.q, x, y))) n++ } return n > 0 && n < 24 && Math.abs(n - 12) > 1 };
  COINS.set(B, L = B.flatMap(s => [s.q, ...(s.i?.qs || [])].flatMap(Q => Q.map((q, i) => ({ q, s, i })))).filter((x, i, T) => T.findIndex(y => near(y.q, x.q)) === i && tourne(x.q)));
  return L;
}
/** Accroche au départ : un coin qu'on voit passe avant tout ; puis les points d'un bout de mur ou d'un angle ; puis la face ou le centre du mur survolé. */
function departAt(p, u, points) {
  const r = q => Math.hypot(q[0] - p.x, q[1] - p.y), pose = q => capAt(q, u) || coinAt(q, u), c = pose(p);
  const v = sommets().reduce((a, x) => { const d = r(x.q); return d < 9 * u && (!a || d < a.d - 1e-6) ? { ...x, d } : a }, null);
  if (v && (!c || v.d < 6 * u || v.d < r([c.x, c.y]) - 1e-6) && !(c && Math.hypot(c.x - v.q[0], c.y - v.q[1]) < .003)) {
    const [x, y] = v.q, e = pose({ x, y }); if (e && Math.hypot(e.x - x, e.y - y) < .003) return e;
    const D = [...(c?.D || []), v.q.map(r3)], n = v.s.n;
    return { x: r3(x), y: r3(y), k: 'pt', j: true, n: 'Coin du mur', D, z: D.length - 1, face: { v: v.s.v, m: v.s.f || v.i < 2 ? n : [-n[0], -n[1]] } };
  }
  if (points || c && r([c.x, c.y]) < 24 * u) return c;
  const f = faceAt([p.x, p.y], u); if (!c || !f) return c || f; // loin de ses points, dans un gros mur : sa face, sous le curseur
  const D = [...(f.D || [[f.x, f.y]]), ...c.D]; return { ...f, D, z: f.D ? f.z : 0 };
}
/** Vraiment dans un contour, pas seulement sur son bord. */
const dedans = (Q, p) => inPoly(Q, p[0], p[1]) && Q.every((a, i) => segD(p, a, Q[(i + 1) % Q.length]) > .003);
/** Emprise au sol de chaque mur du niveau : { q : contour, t : épaisseur }. */
const CORPS = new WeakMap();
/** Chaque mur comme il est dessiné : son contour q, son épaisseur t, et sa bande depuis sa ligne (A, sens v, normale n) : de lo à hi en travers, de x0 à x1 en long.
    `m` : côté où part son épaisseur, null s'il est centré. `f` : façade d'une pièce ; `w` : mur tracé. */
export function corps(lid = S.lvl) {
  const m = wallModel(lid), ws = wallsOf(lid); let out = CORPS.get(m); if (out) return out;
  CORPS.set(m, out = []);
  const go = (a, b, n, lo, hi, o, q) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .01) return; const v = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], [ea, eb] = o.e || [0, 0]; n = n || [-v[1], v[0]];
    q = q || [[-ea, hi], [l + eb, hi], [l + eb, lo], [-ea, lo]].map(([x, y]) => [a[0] + v[0] * x + n[0] * y, a[1] + v[1] * x + n[1] * y]);
    const X = q.map(p => (p[0] - a[0]) * v[0] + (p[1] - a[1]) * v[1]), c = (lo + hi) / 2;
    out.push({ ...o, A: a, v, n, lo, hi, t: hi - lo, q, x0: Math.min(...X), x1: Math.max(...X), m: Math.abs(c) < 1e-3 ? null : [n[0] * Math.sign(c), n[1] * Math.sign(c)] });
  };
  for (const f of m.fac) go(f.a, f.b, f.m, f.o0, f.o1, { f }, f.q);
  const dec = (a, b, t, sh, o) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = sh ? (-(b[1] - a[1]) * sh[0] + (b[0] - a[0]) * sh[1]) / l : 0; go(a, b, null, k - t / 2, k + t / 2, o) };
  for (const x of m.inner) dec(x.a, x.b, x.t, x.sh, { i: x });
  for (const w of ws) if (!m.couv.has(w.id)) { const sh = m.free.get(w.id); dec(w.a, w.b, +w.t || .07, sh, { w, e: wallEnds(w, sh, lid, ws).map(e => e.x) }) }
  return out;
}
/** Angle ou jonction de deux murs près du curseur, de n'importe quel côté, dans leur épaisseur comprise : son coin intérieur, son centre, son coin extérieur,
    et les deux autres coins. Le plus proche du curseur est pris. */
function coinAt(p, u, tol = 14 * u) {
  const B = corps(); let best = null, bd = tol, bc = 0;
  for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
    const a = B[i], b = B[j], k = a.n[0] * b.n[1] - a.n[1] * b.n[0]; if (Math.abs(k) < .2) continue;
    const oa = a.A[0] * a.n[0] + a.A[1] * a.n[1], ob = b.A[0] * b.n[0] + b.A[1] * b.n[1];
    const at = (x, y) => { const X = oa + x, Y = ob + y; return [(X * b.n[1] - Y * a.n[1]) / k, (Y * a.n[0] - X * b.n[0]) / k] };
    const Q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => at(x ? a.hi : a.lo, y ? b.hi : b.lo)), le = (z, q) => (q[0] - z.A[0]) * z.v[0] + (q[1] - z.A[1]) * z.v[1];
    const ext = z => { const X = Q.map(q => le(z, q)), l = Math.min(...X), h = Math.max(...X); return l > z.x1 + .02 || h < z.x0 - .02 ? null : [z.x0 < l - .02, z.x1 > h + .02] }, ea = ext(a), eb = ext(b); if (!ea || !eb) continue;
    const P = [p.x, p.y], d = inPoly(Q, p.x, p.y) ? 0 : Math.min(...Q.map((q, i) => segD(P, q, Q[(i + 1) % 4]))), C = at((a.lo + a.hi) / 2, (b.lo + b.hi) / 2), dc = Math.hypot(C[0] - p.x, C[1] - p.y);
    if (d > bd || best && d > bd - 1e-6 && dc >= bc) continue;
    bd = d; bc = dc; best = { a, b, Q, C, ea, eb, le };
  }
  if (!best) return null;
  const { a, b, Q, C, ea, eb, le } = best, plein = (z, e, q) => e[+(le(z, q) > le(z, C))];
  // coin intérieur : les deux murs continuent de ce côté ; extérieur : aucun
  const L = Q.map((q, i) => { const n = +plein(a, ea, q) + +plein(b, eb, q); return { q, r: [1, 3, 0][n], n: ['Coin extérieur', 'Au ras du mur', 'Coin intérieur'][n], ka: i === 1 || i === 2 ? 'e' : 'i', kb: i > 1 ? 'e' : 'i' } });
  for (let i = 4; i--;) if (corps().some(o => o !== a && o !== b && dedans(o.q, L[i].q))) L.splice(i, 1); // caché dans un troisième mur
  L.push({ q: C, r: 2, n: 'Centre de l\'angle', ka: 'c', kb: 'c' }); L.sort((x, y) => x.r - y.r);
  const D = L.filter((x, i) => !L.slice(0, i).some(y => Math.hypot(x.q[0] - y.q[0], x.q[1] - y.q[1]) < 6 * u)); // trop serrés à l'écran : les plus utiles restent
  const r = q => Math.hypot(q[0] - p.x, q[1] - p.y), z = D.reduce((k, x, i) => r(x.q) < r(D[k].q) - 1e-6 ? i : k, 0), o = D[z];
  const cap = (y, e, k) => ({ p: o.q, u: e[1] ? [-y.v[0], -y.v[1]] : y.v, m: y.m || y.n, T: y.t, w: !y.m, k, sans: 1 }), G = [cap(a, ea, o.ka), cap(b, eb, o.kb)];
  return { x: r3(o.q[0]), y: r3(o.q[1]), k: 'pt', j: true, n: o.n, D: D.map(x => x.q.map(r3)), z, cap: { q: o.q.map(r3), k: o.ka, c: G[0], L: G, n: o.n } };
}
/** Arrivée d'un trait parti de `from` dans la direction d, le curseur à la distance t : le premier mur rencontré l'arrête.
    Mêmes points qu'au départ, aussi faciles à prendre : sa première face dès qu'on l'approche (la cote est l'espace libre), son centre, son autre face.
    Ils se montrent un peu avant (V.wc.vue). */
function arret(from, d, t, u) {
  // on regarde du côté intérieur du trait : le long d'une face, c'est lui qui compte
  V.wc.vue = null; const cal = sideOf(from, [from[0] + d[0], from[1] + d[1]]), o = [from[0] + d[1] * cal * .004, from[1] - d[0] * cal * .004], I = [];
  for (const { q: Q, t: T } of corps()) {
    const X = []; Q.forEach((p, i) => { const q = Q[(i + 1) % Q.length], f = c => (c[0] - o[0]) * d[1] - (c[1] - o[1]) * d[0], g = c => (c[0] - o[0]) * d[0] + (c[1] - o[1]) * d[1], x = f(p), y = f(q); if (x > 0 !== y > 0) X.push(g(p) + (g(q) - g(p)) * x / (x - y)) });
    if (X.length > 1) I.push([Math.min(...X), Math.max(...X), T]);
  }
  I.sort((a, b) => a[0] - b[0]);
  const M = []; for (const x of I) { const l = M.at(-1); if (l && x[0] < l[1] + .006) { l[1] = Math.max(l[1], x[1]); l[2] = Math.max(l[2], x[2]) } else M.push([...x]) } // murs qui se touchent : un seul
  for (const [a, b, T] of M) {
    if (a < .02 || t < a - 70 * u || t > b + 14 * u) continue;
    const L = [a], gros = T >= 14 * u;
    if (gros && b - a < 2.5 * T) L.push((a + b) / 2, b); // sinon le trait longe ce mur : seulement son bout
    else if (gros) { const c = capAt({ x: from[0] + d[0] * t, y: from[1] + d[1] * t }, u); for (const q of c ? c.D : []) { const x = (q[0] - from[0]) * d[0] + (q[1] - from[1]) * d[1]; if (Math.abs((q[0] - from[0]) * d[1] - (q[1] - from[1]) * d[0]) < .01 && x > a + .02 && !L.some(y => Math.abs(x - y) < .01)) L.push(x) } }
    L.sort((x, y) => x - y); if (L.length < 3 && t > b + 2 * u && b - a > 2.5 * T) continue;
    const z = L.reduce((k, x, i) => Math.abs(x - t) < Math.abs(L[k] - t) ? i : k, 0), at = x => [r3(from[0] + d[0] * x), r3(from[1] + d[1] * x)], D = L.map(at);
    if (t < a - 18 * u) { V.wc.vue = D; return null }
    return { x: D[z][0], y: D[z][1], k: 'on', j: true, n: !z ? 'Au ras du mur' : z === L.length - 1 ? 'Autre face du mur' : 'Centre du mur', D, z };
  }
  return null;
}
function arrive(p, from, u, free) {
  const W = V.wc; if (W) W.vue = null; if (!W || W.last && Math.hypot(p.x - W.s[0], p.y - W.s[1]) < 14 * u) return null; // refermer au point de départ
  const dx = p.x - from[0], dy = p.y - from[1], l = Math.hypot(dx, dy); if (l < .02) return null;
  const a = Math.abs(Math.atan2(dy, dx) * 180 / Math.PI) % 90;
  if (!free && (a < 8 || a > 82)) { const h = Math.abs(dx) > Math.abs(dy); const r = arret(from, h ? [Math.sign(dx), 0] : [0, Math.sign(dy)], h ? Math.abs(dx) : Math.abs(dy), u); if (!r && !W.vue) W.vue = coinAt(p, u)?.D; return r }
  // trait en biais vers un angle ou un bout de mur : c'est lui qu'on vise
  const c = departAt(p, u, true); if (c && c.k === 'pt' && Math.hypot(c.x - p.x, c.y - p.y) < 14 * u && Math.hypot(c.x - from[0], c.y - from[1]) > .05) { const { cap, face, ...q } = c; return q }
  return arret(from, [dx / l, dy / l], l, u);
}
// ---------- outil angle : le trait suivant fait l'angle demandé avec le mur d'où il part ----------
/** Directions, vues du départ, des murs avec lesquels se compte l'angle : le mur qu'on vient de tracer, sinon ceux de l'accroche, sinon l'horizontale. */
function refs() {
  const W = V.wc; if (W.last && W.dir) return [[-W.dir[0], -W.dir[1]]];
  if (W.cap) return W.cap.L.map(c => [-c.u[0], -c.u[1]]);
  const v = W.face?.v || [1, 0]; return [v, [-v[0], -v[1]]];
}
/** Directions possibles pour l'angle demandé : de part et d'autre de chaque mur de référence. */
function dirs() {
  const r = V.wc.ang * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  return refs().flatMap(v => [1, -1].map(k => [v[0] * c - k * v[1] * s, k * v[0] * s + v[1] * c]));
}
/** Point du trait à l'angle demandé, le plus près du curseur : le curseur choisit le côté et la longueur, un mur rencontré l'arrête. */
function angSnap(p, from, u) {
  const dx = p.x - from[0], dy = p.y - from[1], d = dirs().reduce((a, c) => c[0] * dx + c[1] * dy > a[0] * dx + a[1] * dy + 1e-9 ? c : a), t = Math.max(0, d[0] * dx + d[1] * dy);
  return arret(from, d, t, u) || { x: r3(from[0] + d[0] * gs(t, wStep(u))), y: r3(from[1] + d[1] * gs(t, wStep(u))), k: 'grid' };
}
/** Angle demandé pour le prochain trait, en degrés ; vide : à main levée. */
export function setAngle(v) {
  const W = V.wc; if (!W) return true; const n = parseFloat(String(v).replace(',', '.')); if (String(v).trim() && !(n > 0 && n < 360)) return false;
  W.ang = Number.isNaN(n) ? null : n > 180 ? 360 - n : n;
  const p = W.p || { x: W.a[0], y: W.a[1] };
  if (W.ang != null && Math.hypot(p.x - W.a[0], p.y - W.a[1]) < .05) { const d = dirs()[0]; W.p = { x: W.a[0] + d[0], y: W.a[1] + d[1] } } // au doigt : pas de curseur, on montre une direction
  V.whov = wSnap(W.p || p, pu(), W.a, false); drawPlan(); return true;
}
/** Arc et valeur de l'angle, au départ du trait : toujours si on l'a demandé, sinon dès qu'il n'est pas droit. */
function angSvg(a, v, u) {
  const deg = r => Math.acos(Math.max(-1, Math.min(1, r[0] * v[0] + r[1] * v[1]))) * 180 / Math.PI, L = refs(), W = V.wc;
  const r = L.reduce((x, y) => (W.ang != null ? Math.abs(deg(y) - W.ang) < Math.abs(deg(x) - W.ang) - 1e-6 : deg(y) < deg(x) - 1e-6) ? y : x), g = deg(r); if (g < .5 || W.ang == null && (Math.abs(g - 90) < .3 || g > 179.7)) return '';
  const R0 = 30 * u, p = k => [a[0] + k[0] * R0, a[1] + k[1] * R0], [A, B] = [p(r), p(v)], sw = r[0] * v[1] - r[1] * v[0] > 0 ? 1 : 0; let m = [r[0] + v[0], r[1] + v[1]]; const l = Math.hypot(...m); m = l < .05 ? [-v[1], v[0]] : [m[0] / l, m[1] / l];
  return `<path d="M${A[0]} ${A[1]}A${R0} ${R0} 0 0 ${sw} ${B[0]} ${B[1]}" fill="none" stroke="var(--acc)" stroke-width="${1.8 * u}" pointer-events="none"/><text data-angle="1" x="${a[0] + m[0] * 52 * u}" y="${a[1] + m[1] * 52 * u}" text-anchor="middle" dominant-baseline="middle" font-size="${14 * u}" font-weight="800" fill="var(--acc-t)" stroke="var(--paper)" stroke-width="${4 * u}" paint-order="stroke" pointer-events="none">${String(Math.round(g * 10) / 10).replace('.', ',')}°</text>`;
}
/** Côté où part l'épaisseur d'un trait de a vers b : 1 (à droite), -1 (à gauche), 0 (centré). La ligne tracée est la face intérieure :
    l'épaisseur va vers l'extérieur de la maison. V.wc.cote : le côté demandé pendant le tracé passe avant. */
function sideOf(a, b) {
  const W = V.wc; if (!W) return 0; if (W.cote != null) return W.cote;
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .02) return 0;
  const d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], hand = m => Math.sign(Math.round((d[0] * m[1] - d[1] * m[0]) * 1e3)), par = v => Math.abs(d[0] * v[1] - d[1] * v[0]) < .01;
  if (W.cal != null) {
    // premier mur sansRepere : on ne connaissait pas l'intérieur, le premier angle le montre
    if (W.libre && W.dir) { const t = W.dir[0] * d[1] - W.dir[1] * d[0]; if (Math.abs(t) > .05) return t > 0 ? -1 : 1 }
    return W.cal;
  }
  if (W.cap) {
    const { c, k, L } = W.cap, o = L.find(o => par(o.u) && o.u[0] * d[0] + o.u[1] * d[1] > 0) || L.find(o => par(o.u));
    if (o) { const kk = o.k || k; return o.w ? kk === 'c' ? 0 : hand(o.m) * (kk === 'e' ? -1 : 1) : hand(o.m) }
    if (c.src) return hand(turn(c.u, c.m, d)); // il tourne au bout d'un mur déjà posé : même côté
  }
  if (W.face && par(W.face.v)) return W.face.m ? hand(W.face.m) : 0;
  const M = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], R = roomsOf(S.lvl).filter(r => r.type !== 'exterieur');
  if (R.some(r => inPoly(rpts(r), M[0], M[1]))) return 0; // cloison dans une pièce : centrée, elle la partage
  if (R.length) {
    const c = R.map(r => { const P = rpts(r), X = P.map(p => p[0]), Y = P.map(p => p[1]); return [(Math.min(...X) + Math.max(...X)) / 2, (Math.min(...Y) + Math.max(...Y)) / 2] }).reduce((a, c) => Math.hypot(c[0] - W.a[0], c[1] - W.a[1]) < Math.hypot(a[0] - W.a[0], a[1] - W.a[1]) ? c : a), v = [M[0] - c[0], M[1] - c[1]];
    if (Math.abs(d[0] * v[1] - d[1] * v[0]) > .3) return hand(v);
  }
  return -1;
}
/** Vrai si rien n'indiquait l'extérieur au départ : le premier angle le décidera. */
const sansRepere = () => !V.wc.cap && !V.wc.face && V.wc.cote == null && !roomsOf(S.lvl).some(r => r.type !== 'exterieur');
/** Change le côté de l'épaisseur pendant le tracé : l'autre côté, puis centré. Les murs déjà posés dans la même suite suivent. */
export function flipSide() {
  const W = V.wc, h = V.whov; if (!W) return; const c = h && Math.hypot(h.x - W.a[0], h.y - W.a[1]) > .02 ? sideOf(W.a, [h.x, h.y]) : W.cote ?? W.cal ?? -1;
  W.cote = c === 0 ? W.d0 || -1 : c === (W.d0 ??= c) ? -c : 0;
  const L = (W.ids || []).map(id => C.walls[id]).filter(Boolean); if (L.length) wcommit('Épaisseur de l\'autre côté', () => { for (const w of L) put('walls', { ...w, cal: W.cote }) });
  toolsUI(); drawPlan();
}
const shiftOf = (a, b, t, cal) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l * cal * t / 2, (b[0] - a[0]) / l * cal * t / 2] };
/** Point posé dans l'épaisseur d'un mur, ramené sur son trait ; sinon null. */
function bandAt(P) {
  const s = corps().find(s => inPoly(s.q, P[0], P[1])); if (!s) return null;
  const t = (P[0] - s.A[0]) * s.v[0] + (P[1] - s.A[1]) * s.v[1]; return [s.A[0] + s.v[0] * t, s.A[1] + s.v[1] * t];
}

/** Mur (horizontal ou vertical) sur lequel est posée une ouverture. */
export function wallUnder(o) {
  const h = o.dir === 'h', W = wallsOf(o.lvl);
  // à défaut d'être sur son trait, l'ouverture est dans l'épaisseur du mur
  return W.find(w => {
    if (h ? Math.abs(w.a[1] - w.b[1]) > .002 || Math.abs(w.a[1] - o.y) > .02 : Math.abs(w.a[0] - w.b[0]) > .002 || Math.abs(w.a[0] - o.x) > .02) return false;
    const c = h ? o.x : o.y, a0 = Math.min(h ? w.a[0] : w.a[1], h ? w.b[0] : w.b[1]), a1 = Math.max(h ? w.a[0] : w.a[1], h ? w.b[0] : w.b[1]);
    return c > a0 - .01 && c < a1 + .01;
  }) || W.find(w => (h ? Math.abs(w.a[1] - w.b[1]) : Math.abs(w.a[0] - w.b[0])) < .002 && inPoly(murVu(w, .06).q, o.x, o.y));
}
/** Ouvertures d'un mur, en distance depuis son extrémité a : [{t0,t1,sill,h}]. */
export function wallOpens(w) {
  const L = wlen(w); if (L < .01) return [];
  const ux = (w.b[0] - w.a[0]) / L, uy = (w.b[1] - w.a[1]) / L;
  return Object.values(C.openings).filter(o => o.lvl === w.lvl && inState(opPh(o)) && wallUnder(o) === w).map(o => {
    const c = (o.x - w.a[0]) * ux + (o.y - w.a[1]) * uy, ow = +o.w || .8;
    return { t0: Math.max(0, c - ow / 2), t1: Math.min(L, c + ow / 2), sill: +o.sill || 0, h: +o.h || 2.04 };
  }).filter(q => q.t1 > q.t0).sort((a, b) => a.t0 - b.t0);
}

/** Motif des murs porteurs (à mettre dans les <defs> du plan). */
export const wallDefs = u => `<pattern id="hpw" width="${7 * u}" height="${7 * u}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${7 * u}" height="${7 * u}" fill="#26282e"/><path d="M0 0V${7 * u}" stroke="#9a9ca2" stroke-width="${1.6 * u}"/></pattern>`;

/** Contour d'un mur choisi : le même pour tous, façade, mur intérieur, mur tracé ou cloison ; le mur garde ses hachures. */
export const choisi = (q, u, at = '') => `<polygon data-choisi="1" ${at}points="${q.map(p => p.join(',')).join(' ')}" fill="none" stroke="var(--acc)" stroke-width="${3 * u}" stroke-linejoin="round" pointer-events="none"/>`;
/** Contour d'un côté de pièce tel qu'il est dessiné, élargi de k. */
export function contourCote(v, lid, k = 0) {
  if (v.wid && C.walls[v.wid]) return murVu(C.walls[v.wid], k).q;
  const f = v.out && wallModel(lid).fac.find(s => !s.w && near(s.a, v.a) && near(s.b, v.b)), L = wlen(v) || 1, x = [(v.b[0] - v.a[0]) / L, (v.b[1] - v.a[1]) / L], n = [-x[1], x[0]], c = v.sh || v.mid || [0, 0];
  const q = f ? f.q : [[v.a, 1], [v.b, 1], [v.b, -1], [v.a, -1]].map(([p, s]) => [p[0] + c[0] + n[0] * s * v.t / 2, p[1] + c[1] + n[1] * s * v.t / 2]);
  const m = [0, 1].map(i => q.reduce((a, p) => a + p[i], 0) / 4); // élargi des quatre côtés, en long et en travers
  return q.map(p => [x, n].reduce((o, d) => { const s = Math.sign((p[0] - m[0]) * d[0] + (p[1] - m[1]) * d[1]) * k; return [o[0] + d[0] * s, o[1] + d[1] * s] }, p));
}
/** Longueur d'un mur tel qu'il est dessiné, d'un bout à l'autre de son contour : mur tracé, ou côté de pièce. Seule longueur montrée d'un mur choisi. */
export function longVue(v, lid = v.lvl) {
  if (v.id && C.walls[v.id]) return murVu(v).long;
  const q = contourCote(v, lid), m = (i, j) => [(q[i][0] + q[j][0]) / 2, (q[i][1] + q[j][1]) / 2]; return wlen({ a: m(0, 3), b: m(1, 2) });
}
/** Dessin des murs d'un niveau. `ghost` : calque (pas de sélection, pas de clic). */
export function wallsSvg(lid, u, ghost) {
  const ws = wallsOf(lid).map(w => !ghost && V.drag && V.drag.ws && V.drag.ws[w.id] ? V.drag.ws[w.id] : w)
    .sort((a, b) => (a.k === 'porteur') - (b.k === 'porteur'));
  // Même trait de contour que les façades (bodySvg) : 1,2 px, à cheval sur la face du mur.
  // Les murs se rejoignent d'un seul tenant : tous les contours d'abord, les hachures ensuite, par-dessus les contours qu'elles croisent.
  const D = ws.map(w => {
    const t = Math.max(+w.t || WT[w.k]?.t || .07, 2 * u), sh = wallShift(w, undefined, ws), fr = sh || freeShift(w, undefined, ws), dx = fr ? fr[0] : 0, dy = fr ? fr[1] : 0;
    // les bouts : jusqu'à l'angle qu'il forme avec un autre mur ; un bout libre s'arrête net, à la longueur tapée
    const E = wallEnds(w, fr, lid, ws), l = wlen(w) || 1, v = [(w.b[0] - w.a[0]) / l, (w.b[1] - w.a[1]) / l], ln = (f) => { const [p, q] = E.map(f); return `x1="${w.a[0] + dx - v[0] * p}" y1="${w.a[1] + dy - v[1] * p}" x2="${w.b[0] + dx + v[0] * q}" y2="${w.b[1] + dy + v[1] * q}"` };
    return { w, t, sh, P: w.k === 'porteur', ink: !ghost && phase() === 'projet' && wPh(w) === 'neuf' && show('travaux') ? COL_NEUF : '#16171b', L: ln(e => e.x), LO: ln(e => e.x + .6 * u), LH: ln(e => Math.min(e.touch ? e.x + 2 * u : Math.max(0, e.x - .6 * u), e.lim - .6 * u)) };
  }), nu = f => `<g pointer-events="none">${f}</g>`;
  let o = nu(D.filter(d => !d.sh).map(({ P, ink, L, LO, t }) => `<line ${P ? LO : L} stroke="${ink}" stroke-width="${P ? t + 1.2 * u : t}"/>`).join(''));
  if (D.some(d => !d.sh)) o += nu(wallModel(lid, undefined, ws).fac.filter(f => !f.w || f.w.k === 'porteur').map(f => `<path d="M${f.q.map(p => p.join(' ')).join('L')}Z" fill="url(#hpw)"/>`).join(''));
  for (const { w, t, sh, P, ink, L, LO, LH } of D) {
    // en bord de maison, le mur part vers l'extérieur : son épaisseur est dessinée avec les façades (thick.ts)
    o += `<g${ghost ? '' : ` data-wall="${esc(w.id)}" style="cursor:${S.tool === 'select' ? 'move' : 'inherit'}"`}>`;
    if (!ghost) o += `<line ${L} stroke="transparent" stroke-width="${Math.max(t, 16 * u)}"/>`;
    // une cloison se dessine comme les murs des pièces (trait plein) ; un porteur garde ses hachures
    if (!sh) o += P ? `<line ${LH} stroke="url(#hpw)" stroke-width="${Math.max(u, t - 1.2 * u)}"/>` : '';
    else if (ink !== '#16171b') o += `<line ${L} stroke="${ink}" stroke-opacity=".55" stroke-width="${Math.max(t, 2 * u)}"/>`;
    o += '</g>';
  }
  // en projet : murs à démolir, en jaune (convention des plans de travaux), toujours cliquables
  if (!ghost && phase() === 'projet' && show('travaux')) for (const w of demolWalls(lid)) {
    const t = Math.max(+w.t || WT[w.k]?.t || .07, 2 * u), [dx, dy] = shiftOf(w.a, w.b, +w.t || .07, w.cal || 0), L = `x1="${w.a[0] + dx}" y1="${w.a[1] + dy}" x2="${w.b[0] + dx}" y2="${w.b[1] + dy}" stroke-linecap="butt"`;
    o += `<g data-wall="${esc(w.id)}" style="cursor:pointer"><line ${L} stroke="transparent" stroke-width="${Math.max(t, 16 * u)}"/><line ${L} stroke="${COL_DEMOL}" stroke-opacity=".9" stroke-width="${t}"/><line ${L} stroke="#16171b" stroke-width="${1.2 * u}" stroke-dasharray="${6 * u} ${4 * u}"/></g>`;
    if (w.id === S.selW) o += choisi(contourCote({ a: w.a, b: w.b, t, sh: [dx, dy] }, lid, 1.5 * u), u);
  }
  const s = !ghost && S.selW && ws.find(w => w.id === S.selW);
  if (s) o += choisi(murVu(s, 1.5 * u, ws).q, u);
  if (s && S.tool === 'select') {
    const r = 7 * u, W = murVu(s, 0, ws), m = [(W.fa[0] + W.fb[0]) / 2, (W.fa[1] + W.fb[1]) / 2], ang = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]) * 180 / Math.PI, up = ang > 90 || ang < -90 ? ang + 180 : ang;
    o += `<text transform="translate(${m[0]} ${m[1]}) rotate(${up})" dy="${-Math.max(+s.t || .07, 2 * u) / 2 - 7 * u}" text-anchor="middle" font-size="${13 * u}" font-weight="800" fill="var(--acc)" stroke="var(--paper)" stroke-width="${4 * u}" paint-order="stroke" pointer-events="none">${cm(W.long)}</text>`; // ronds, contour et longueur : le même mur dessiné
    for (const [e, F] of [['a', W.fa], ['b', W.fb]]) o += `<g data-wh="${e}" style="cursor:grab"><circle cx="${F[0]}" cy="${F[1]}" r="${r * 2}" fill="transparent"/><circle cx="${F[0]}" cy="${F[1]}" r="${r}" fill="#fff" stroke="var(--acc)" stroke-width="${2.5 * u}"/></g>`;
  }
  return o;
}

/** Points d'accroche visibles, celui qui est pris et son nom. */
function pointsSvg(h, u) {
  // choix possibles sur l'épaisseur : le point plein est celui qui sera pris
  let o = ''; const D = h.D || h.vue || h.k === 'grid' && V.wc?.vue, Z = h.D ? h.z : -1;
  if (D) o += D.map((q, i) => `<circle cx="${q[0]}" cy="${q[1]}" r="${(i === Z ? 5 : 3.5) * u}" fill="${i === Z ? 'var(--acc)' : 'var(--paper)'}" stroke="${i === Z ? 'var(--paper)' : 'var(--acc)'}" stroke-width="${2 * u}" pointer-events="none"/>`).join('');
  if (h.n) o += `<text data-accroche="1" x="${h.x + 14 * u}" y="${h.y - 14 * u}" font-size="${13 * u}" font-weight="800" fill="var(--acc-t)" stroke="var(--paper)" stroke-width="${4 * u}" paint-order="stroke" pointer-events="none">${h.n}</text>`;
  if (!h.D) o += h.k === 'pt' ? `<circle cx="${h.x}" cy="${h.y}" r="${8 * u}" fill="none" stroke="var(--acc)" stroke-width="${2.5 * u}" pointer-events="none"/>`
    : h.k === 'on' ? `<rect x="${h.x - 6 * u}" y="${h.y - 6 * u}" width="${12 * u}" height="${12 * u}" fill="none" stroke="var(--acc)" stroke-width="${2.5 * u}" transform="rotate(45 ${h.x} ${h.y})" pointer-events="none"/>`
    : `<path d="M${h.x - 7 * u} ${h.y}h${14 * u}M${h.x} ${h.y - 7 * u}v${14 * u}" stroke="var(--acc)" stroke-width="${1.8 * u}" pointer-events="none"/>`;
  return o;
}
/** Aligné avec un coin plus loin : la ligne va jusqu'à lui. */
const alignSvg = (h, u) => {
  if (!h.al) return ''; const [vx, vy, vw, vh] = V.vbP, st = `stroke="var(--acc)" stroke-width="${1.4 * u}" stroke-dasharray="${5 * u} ${4 * u}" pointer-events="none"`;
  return (h.al[0] != null ? `<line x1="${h.x}" x2="${h.x}" y1="${vy}" y2="${vy + vh}" ${st}/>` : '') + (h.al[1] != null ? `<line y1="${h.y}" y2="${h.y}" x1="${vx}" x2="${vx + vw}" ${st}/>` : '');
};
/** Aperçu pendant le tracé : trait en cours, longueur, point accroché. */
export function wallPreview(u) {
  if (V.drag?.mode === 'wend') { const h = V.drag.hov; return h && (h.D || h.al || h.vue) ? alignSvg(h, u) + (h.D || h.vue ? pointsSvg(h, u) : '') : '' } // bout de mur qu'on tire
  if (S.tool !== 'wall' || !V.whov) return '';
  const h = V.whov, t = wallT();
  let o = '';
  o += alignSvg(h, u);
  // bout de mur : l'amorce du mur à venir, dans son épaisseur, dans chaque sens où il peut prolonger
  if (!V.wc && h.cap) { const l = Math.max(.4, 34 * u); for (const c of h.cap.L) { if (c.sans) continue; const e = c.w ? h.cap.k === 'c' ? 0 : h.cap.k === 'e' ? -t / 2 : t / 2 : h.cap.k === 'c' && c === h.cap.c ? 0 : t / 2, A = [h.x + c.m[0] * e, h.y + c.m[1] * e]; o += `<line x1="${A[0]}" y1="${A[1]}" x2="${A[0] + c.u[0] * l}" y2="${A[1] + c.u[1] * l}" stroke="var(--acc)" stroke-opacity=".4" stroke-width="${Math.max(t, 2 * u)}" pointer-events="none"/>` } }
  if (V.wc) {
    const a = V.wc.a, q = [h.x, h.y], L = Math.hypot(h.x - a[0], h.y - a[1]), cal = sideOf(a, q), sh = shiftOf(a, q, t, cal), m = [(a[0] + h.x) / 2, (a[1] + h.y) / 2];
    const v = L > .02 ? [(q[0] - a[0]) / L, (q[1] - a[1]) / L] : [0, 0], [ea, eb] = L > .02 ? wallEnds({ id: '_', a, b: q, t, cal }, sh, S.lvl).map(e => e.x) : [0, 0];
    o += `<line x1="${a[0] + sh[0] - v[0] * ea}" y1="${a[1] + sh[1] - v[1] * ea}" x2="${h.x + sh[0] + v[0] * eb}" y2="${h.y + sh[1] + v[1] * eb}" stroke="#26282e" stroke-opacity=".7" stroke-width="${Math.max(t, 5 * u)}" pointer-events="none"/>
    <line x1="${a[0]}" y1="${a[1]}" x2="${h.x}" y2="${h.y}" stroke="var(--acc)" stroke-width="${1.5 * u}" stroke-dasharray="${6 * u} ${4 * u}" pointer-events="none"/>`;
    if (L > .02) o += angSvg(a, v, u);
    // la cote part du point choisi, comme la longueur tapée
    if (L > .02) o += `<text data-cote-trait="1" x="${m[0]}" y="${m[1]}" dy="${-12 * u}" text-anchor="middle" font-size="${14 * u}" font-weight="800" fill="var(--acc)" stroke="var(--paper)" stroke-width="${4 * u}" paint-order="stroke" pointer-events="none">${cm(L)}</text>`;
    o += `<circle cx="${a[0]}" cy="${a[1]}" r="${4 * u}" fill="var(--acc)" pointer-events="none"/>`;
  }
  return o + pointsSvg(h, u);
}

/** Pose un trait de V.wc.a jusqu'à q. Renvoie vrai si la chaîne doit s'arrêter (bouclée ou raccordée à un mur existant). */
export function addWall(q) {
  const a = V.wc.a, b = [q.x, q.y];
  if (Math.hypot(b[0] - a[0], b[1] - a[1]) < .005) return true;
  // cal : le côté de sa ligne où part son épaisseur (1 : à droite de a vers b, -1 : à gauche, 0 : centré)
  const k = S.wallKind || 'cloison', id = uid('w'), W = V.wc, cal = sideOf(a, b), avant = W.last && W.cal !== cal && W.cote == null ? W.ids.map(i => C.walls[i]).filter(Boolean) : [];
  if (W.cal == null) W.libre = sansRepere();
  const joined = !!q.j; // rejoint un autre mur ou le point de départ : la chaîne s'arrête
  wcommit(k === 'porteur' ? 'Mur porteur ajouté' : 'Cloison ajoutée', () => { for (const w of avant) put('walls', { ...w, cal }); put('walls', { id, lvl: S.lvl, a: [r3(a[0]), r3(a[1])], b: [r3(b[0]), r3(b[1])], k, t: wallT(k), cal, ph: newPh() }) });
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (W.last) W.libre = false;
  W.cal = cal; W.ang = null; W.p = null; W.dir = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; W.ids = [...(W.ids || []), id];
  V.wc.a = b; V.wc.last = id;
  return joined;
}
/** Longueur tapée au clavier pendant le tracé (dans l'unité choisie) : nouveau trait vers le curseur,
    ou, sans direction (au doigt, juste après un point), le dernier trait remis à cette longueur. */
export function typedLen(v) {
  const L = fromU(v); if (!V.wc || !(L >= .01)) return;
  const a = V.wc.a, h = V.whov, d = h ? Math.hypot(h.x - a[0], h.y - a[1]) : 0, last = V.wc.last && C.walls[V.wc.last];
  if (d > .02) {
    const b = [r3(a[0] + (h.x - a[0]) / d * L), r3(a[1] + (h.y - a[1]) / d * L)];
    const j = wallsOf(S.lvl).some(w => segD(b, w.a, w.b) < .005) || near(b, V.wc.s) || roomSegs(S.lvl).some(([p, q, x]) => x && segD(b, p, q) < .005 && segD(a, p, q) >= .005);
    if (addWall({ x: b[0], y: b[1], k: 'grid', j })) endChain();
    V.whov = { x: b[0], y: b[1], k: 'grid' };
  } else if (last && near(last.b, a)) {
    const l0 = wlen(last) || 1, b = [r3(last.a[0] + (last.b[0] - last.a[0]) / l0 * L), r3(last.a[1] + (last.b[1] - last.a[1]) / l0 * L)];
    wcommit('Mur à ' + cm(L), () => put('walls', { ...last, b })); V.wc.a = b; V.whov = { x: b[0], y: b[1], k: 'grid' };
  } else { toast('Placez d\'abord le curseur dans la direction du mur', false); return }
  toolsUI(); drawPlan();
  const i = $('[data-wlen]'); if (i) i.focus();
}
export function endChain() { if (!V.wc) return false; V.wc = null; return true }

/* ── Côté de pièce : un mur « implicite » (contour d'une pièce, sans mur tracé dessus).
   Un clic dessus le sélectionne seul ; dès qu'on change son type ou son épaisseur, il devient un mur tracé à part entière. */
const segD = (p, a, b) => { const q = proj(p, a, b); return Math.hypot(q[0] - p[0], q[1] - p[1]) };
/** Côté de pièce sous le point p (façade dans son épaisseur, mur intérieur à ± t/2), hors murs tracés. */
export function sideAt(lid, p, u) {
  const m = wallModel(lid), tol = 4 * u, P = [p.x, p.y];
  let best = null, bd = Infinity;
  for (const s of m.fac) {
    if (s.w) continue;
    const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]); if (L < .01) continue;
    const t = (P[0] - s.a[0]) * s.u[0] + (P[1] - s.a[1]) * s.u[1], o = (P[0] - s.a[0]) * s.m[0] + (P[1] - s.a[1]) * s.m[1];
    if (t < -tol || t > L + tol || o < s.o0 - tol || o > s.o1 + tol) continue;
    const d = Math.abs(o - (s.o0 + s.o1) / 2); if (d < bd) { bd = d; best = { a: s.a, b: s.b, out: 1, t: s.o1 - s.o0 } }
  }
  for (const s of m.inner) {
    const [x, y] = s.sh || [0, 0], d = segD([P[0] - x, P[1] - y], s.a, s.b); if (d > s.t / 2 + tol || d >= bd) continue;
    bd = d; best = { a: s.a, b: s.b, out: 0, t: s.t, sh: s.sh };
  }
  if (!best) return null;
  // pièces bordées par ce côté
  const rids = [...new Set(m.all.filter(x => x.out === !!best.out && segD([(x.a[0] + x.b[0]) / 2, (x.a[1] + x.b[1]) / 2], best.a, best.b) < .01 && Math.abs(crs2(x.u, best)) < .02).map(x => x.rid).filter(Boolean))];
  return { k: 'side', lvl: lid, a: best.a.map(r3), b: best.b.map(r3), out: best.out, t: r3(best.t), rids, ...(best.sh ? { sh: best.sh } : {}) };
}
/** Côtés de pièce d'un niveau, sans mur tracé dessus, tels qu'un clic les prend. */
export function sidesOf(lid) { const m = wallModel(lid); return [...m.fac.filter(s => !s.w).map(s => ({ a: s.a, b: s.b, out: 1, t: s.o1 - s.o0 })), ...m.inner.map(s => ({ a: s.a, b: s.b, out: 0, t: s.t }))].filter(s => wlen(s) > .01) }
/** Repère d'un côté dans une sélection de plusieurs murs : ses deux bouts. */
export const sideKey = s => [...s.a, ...s.b].map(r3).join(',');
/** Ce qui se trouve aujourd'hui à la place d'un côté : { side } s'il est toujours là, { wall } si un mur tracé l'a remplacé, sinon null. */
export function sideNow(key, lid) {
  const [x0, y0, x1, y1] = key.split(',').map(Number), a = [x0, y0], b = [x1, y1], c = [(x0 + x1) / 2, (y0 + y1) / 2], m = wallModel(lid), l = wlen({ a, b }); if (!(l > .01)) return null;
  const on = m.all.filter(s => Math.abs(crs2(s.u, { a, b })) < .02 && segD(c, s.a, s.b) < .01), s = on[0]; if (!s || s.gap) return null;
  if (s.w) return { wall: s.w.id };
  const i = !s.out && m.inner.find(q => segD(c, q.a, q.b) < .01 && Math.abs(crs2(q.u, { a, b })) < .02), t = s.out ? s.o1 - s.o0 : m.T.int;
  return { side: { k: 'side', lvl: lid, a, b, out: s.out ? 1 : 0, t: r3(t), rids: [...new Set(m.all.filter(q => q.rid && Math.abs(crs2(q.u, { a, b })) < .02 && segD([(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2], a, b) < .01).map(q => q.rid))], ...(i && i.sh ? { sh: i.sh } : {}), mid: s.out ? s.m.map(k => k * (s.o0 + s.o1) / 2) : i && i.sh || [0, 0] } };
}
/** Murs qui entourent une pièce : { w } mur tracé, ou { side } côté sans mur tracé ; out : il donne dehors. */
export function mursDe(r) {
  if (!r || r.type === 'exterieur') return [];
  const m = wallModel(r.lvl), out = [], S0 = m.all.filter(s => s.rid === r.id && !s.gap);
  for (const s of S0) {
    if (s.w) { const x = out.find(q => q.w && q.w.id === s.w.id); if (x) x.out = x.out && s.out; else out.push({ w: s.w, out: s.out, t: +s.w.t || WT[s.w.k].t }); continue }
    // un côté coupé en morceaux par une cloison d'à côté reste un seul mur
    const p = out.find(q => q.side && q.out === s.out && near(q.side.b, s.a) && Math.abs(crs2(s.u, q.side)) < 1e-6), n = out.find(q => q !== p && q.side && q.out === s.out && near(q.side.a, s.b) && Math.abs(crs2(s.u, q.side)) < 1e-6);
    if (p) { p.side.b = n ? n.side.b : s.b; if (n) out.splice(out.indexOf(n), 1) } else if (n) n.side.a = s.a;
    else { const t = s.out ? s.o1 - s.o0 : m.T.int; out.push({ side: { k: 'side', lvl: r.lvl, a: s.a, b: s.b, out: s.out ? 1 : 0, t }, out: s.out, t }) }
  }
  return out;
}
/** Deux côtés posés l'un sur l'autre, en entier ou en partie. */
export function memeCote(p, q) { const [s, l] = wlen(p) <= wlen(q) ? [p, q] : [q, p], L = wlen(s) || 1; return segD([(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2], l.a, l.b) < .01 && Math.abs(crs2([(s.b[0] - s.a[0]) / L, (s.b[1] - s.a[1]) / L], l)) < .02 }
/** Murs de plusieurs pièces, chaque mur commun compté une fois (son plus long morceau). */
export function mursDesPieces(rs) {
  const out = [];
  for (const q of rs.flatMap(mursDe).sort((p, q) => wlen(q.w || q.side) - wlen(p.w || p.side))) if (!out.some(o => q.w ? o.w && o.w.id === q.w.id : o.side && !o.out === !q.out && memeCote(o.side, q.side))) out.push(q);
  return out;
}
/** Pièces voisines dont un mur est commun avec celles-ci. */
export function voisinesDe(rs) { const ids = new Set(rs.map(r => r.id)); return [...new Set(rs.flatMap(r => wallModel(r.lvl).all.filter(s => s.rid === r.id && !s.out && s.v && s.v.rid && !ids.has(s.v.rid)).map(s => s.v.rid)))].map(id => C.rooms[id]).filter(Boolean) }
/** Même épaisseur pour tous les murs de ces pièces (ou seulement ceux qui donnent dehors, ou dedans), en une annulation. */
function murerPieces(rs, quoi, t) {
  const V0 = mursDesPieces(rs).filter(q => quoi === 'tous' || (quoi === 'ext') === !!q.out), L = V0.filter(q => Math.abs(q.t - t) > 1e-4); if (!L.length) return;
  const N = quoi === 'ext' ? [] : voisinesDe(rs).map(r => r.n).filter(Boolean);
  void import('./releve-placer').then(m => {
    const P = m.epaissirMurs(rs[0].lvl, L, t), d = N.length ? '' : m.mesuresChangees(rs[0].lvl, P);
    commit(`${V0.length > 1 ? V0.length + ' murs' : 'Mur'} à ${cm(t)}${N.length ? ` · ${N.length > 2 ? N.length + ' pièces voisines changent' : N.join(' et ') + (N.length > 1 ? ' changent' : ' change')} aussi` : d ? ' · ' + d : ''}`, () => m.ecrire(P), { label: 'Épaisseur des murs' });
  });
}
function crs2(u, s) { const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) || 1; return u[0] * (s.b[1] - s.a[1]) / L - u[1] * (s.b[0] - s.a[0]) / L }
/** Surbrillance du côté sélectionné. */
export function sideSvg(lid, u) {
  let v = S.v; if (v.k !== 'side' || v.lvl !== lid) return '';
  const v0 = v; if (v.sh) v = { ...v, a: [v.a[0] + v.sh[0], v.a[1] + v.sh[1]], b: [v.b[0] + v.sh[0], v.b[1] + v.sh[1]] }; // là où le mur se voit
  if (V.drag && V.drag.mode === 'side' && V.drag.off) {
    const L = wlen(v), n = [-(v.b[1] - v.a[1]) / L, (v.b[0] - v.a[0]) / L], f = V.drag.off, q = contourCote(v0, lid, 1.5 * u).map(p => [p[0] + n[0] * f, p[1] + n[1] * f]), c = [0, 1].map(i => q.reduce((a, p) => a + p[i], 0) / 4), col = V.drag.bad ? '#d8322a' : 'var(--acc)';
    return `<g pointer-events="none"><polygon points="${q.map(p => p.join(',')).join(' ')}" fill="${col}" fill-opacity=".7"/><text x="${c[0]}" y="${c[1]}" dy="${-12 * u}" text-anchor="middle" font-size="${13 * u}" font-weight="800" fill="${col}" stroke="var(--paper)" stroke-width="${4 * u}" paint-order="stroke">${f > 0 ? '+' : '−'}${cm(Math.abs(f))}</text></g>`;
  }
  const q = contourCote(v0, lid, 1.5 * u), c = [0, 1].map(i => q.reduce((a, p) => a + p[i], 0) / 4);
  const ang = Math.atan2(v.b[1] - v.a[1], v.b[0] - v.a[0]) * 180 / Math.PI, up = ang > 90 || ang < -90 ? ang + 180 : ang;
  let o = '<g pointer-events="none">' + choisi(q, u);
  o += `<text transform="translate(${c[0]} ${c[1]}) rotate(${up})" dy="${-v.t / 2 - 8 * u}" text-anchor="middle" font-size="${13 * u}" font-weight="800" fill="var(--acc)" stroke="var(--paper)" stroke-width="${4 * u}" paint-order="stroke">${cm(longVue(v0, lid))}</text>`;
  return o + '</g>';
}
export const sideKind = v => v.out ? 'porteur' : 'cloison';
/** Mur entre deux pièces : le supprimer réunit les deux pièces en une seule (en projet, une cloison existante se démolit). */
export function mergeBtn(v) {
  if (S.ro || v.out || v.wid) return '';
  if (v.rids.length === 1 && shellOf(v.lvl).length) {
    // cloison entre une pièce et un espace sans pièce : elle n'existe que par la pièce
    const r = C.rooms[v.rids[0]]; if (!r) return '';
    if (phase() === 'projet' && (r.ph || 'garde') !== 'neuf') return '<p class="note">Pour supprimer cette cloison existante, choisissez « Le démolir » dans le panneau.</p>';
    return `<p class="note" style="margin-top:12px">Ce mur sépare « ${esc(r.n)} » d'un espace sans pièce. Le supprimer retire la pièce : son espace redevient libre (les autres murs restent).</p><button class="b w" data-sidefree>Supprimer ce mur et la pièce « ${esc(r.n)} »</button>`;
  }
  if (v.rids.length !== 2) return '';
  const [a, b] = v.rids.map(id => C.rooms[id]); if (!a || !b) return '';
  if (phase() === 'projet' && (a.ph || 'garde') !== 'neuf' && (b.ph || 'garde') !== 'neuf') return '<p class="note">Pour supprimer cette cloison existante, choisissez « Le démolir » dans le panneau.</p>';
  return `<button class="b w" data-sidemerge style="margin-top:12px">Supprimer ce mur : réunir « ${esc(a.n)} » et « ${esc(b.n)} »</button>`;
}
/** Déplacer un côté de pièce de `off` (m) le long de sa normale : les sommets posés dessus suivent, dans toutes les pièces du niveau.
    Une pièce dont le côté ne coïncide qu'en partie reçoit un décroché. Suivent aussi les ouvertures du côté et les murs tracés accrochés.
    Renvoie { rooms, walls, openings } (objets modifiés) ou { err }.
    `src` : résultat d'un premier côté déjà déplacé (coin d'une pièce), à compléter. */
export function moveSide(v, off, src = null) {
  const cur = (k, L) => src && src[k].length ? L.map(x => src[k].find(y => y.id === x.id) || x) : L, merge = (k, L) => src ? [...src[k].filter(x => !L.some(y => y.id === x.id)), ...L] : L;
  const L = wlen(v); if (L < .01) return { err: 'Mur trop court.' };
  const u = [(v.b[0] - v.a[0]) / L, (v.b[1] - v.a[1]) / L], n = [-u[1], u[0]], d = [n[0] * off, n[1] * off], E = .002;
  const mv = q => [r3(q[0] + d[0]), r3(q[1] + d[1])];
  const onLine = q => Math.abs((q[0] - v.a[0]) * n[0] + (q[1] - v.a[1]) * n[1]) < E;
  const tOf = q => (q[0] - v.a[0]) * u[0] + (q[1] - v.a[1]) * u[1];
  const onSeg = q => onLine(q) && tOf(q) > -E && tOf(q) < L + E;
  const rooms = [], walls = [], openings = [];
  for (const r of cur('rooms', roomsOf(v.lvl))) {
    const P0 = rpts(r);
    // un angle sur le côté, ou un côté plus long qui le longe (audit passe 6, T4)
    if (!carried(P0, v)) continue;
    // 1. les bouts du côté qui tombent au milieu d'une arête alignée deviennent des sommets
    const P = [];
    for (let i = 0; i < P0.length; i++) {
      const X = P0[i], Y = P0[(i + 1) % P0.length]; P.push(X);
      if (onLine(X) && onLine(Y)) { const tx = tOf(X), ty = tOf(Y); for (const t of (tx < ty ? [0, L] : [L, 0])) if ((t - tx) * (t - ty) < -1e-6) P.push(t ? v.b : v.a) }
    }
    // 2. sommets sur le côté : déplacés ; si l'arête voisine alignée sort du côté, un sommet fixe reste (décroché)
    const Q = [];
    for (let i = 0; i < P.length; i++) {
      const V0 = P[i]; if (!onSeg(V0)) { Q.push(V0); continue }
      const pr = P[(i + P.length - 1) % P.length], nx = P[(i + 1) % P.length];
      if (onLine(pr) && !onSeg(pr)) Q.push(V0);
      Q.push(mv(V0));
      if (onLine(nx) && !onSeg(nx)) Q.push(V0);
    }
    const R = simplify(Q);
    if (R.length < 3 || polyArea(R) < .25 || Math.sign(signedArea(R)) !== Math.sign(signedArea(P0))) return { err: `${r.n || 'Une pièce'} deviendrait trop petite.` };
    const n1 = { ...r, ...fromPoly(R) }; if (!isPoly(n1) && Math.min(n1.w, n1.d) < .3) return { err: `${r.n || 'Une pièce'} deviendrait trop petite.` };
    rooms.push(n1);
  }
  for (const w of cur('walls', wallsOf(v.lvl))) { const a = onSeg(w.a), b = onSeg(w.b); if (a || b) walls.push({ ...w, a: a ? mv(w.a) : w.a, b: b ? mv(w.b) : w.b }) }
  for (const o of cur('openings', Object.values(C.openings || {}))) if (o.lvl === v.lvl && inState(opPh(o)) && onSeg([o.x, o.y]) && (o.dir === 'h') === (Math.abs(u[0]) > Math.abs(u[1]))) { const q = mv([o.x, o.y]); openings.push({ ...o, x: q[0], y: q[1] }) }
  // mur voisin raccourci : ses portes et fenêtres restent dedans
  for (const r of rooms) { const r0 = cur('rooms', [C.rooms[r.id]])[0]; for (const o of followOpens(r0, r, Object.fromEntries(cur('openings', Object.values(C.openings || {})).map(o => [o.id, o]))).ops) if (!openings.some(x => x.id === o.id)) openings.push(o) }
  // poutre logée dans ce mur : elle suit
  const items = cur('items', Object.values(C.items || {})).filter(x => x.lvl === v.lvl && x.kind === 'poutre' && x.a && onLine(x.a) && onLine(x.b) && Math.min(tOf(x.a), tOf(x.b)) < L && Math.max(tOf(x.a), tOf(x.b)) > 0).map(x => ({ ...x, a: mv(x.a), b: mv(x.b) }));
  // enveloppe de façades : ses sommets posés sur le côté suivent aussi
  const SH = src?.shell || shellOf(v.lvl); let shell = src?.shell || null;
  if (SH.some(P => P.some(onSeg))) shell = SH.map(P => { const Q = []; for (let i = 0; i < P.length; i++) { const V0 = P[i]; if (!onSeg(V0)) { Q.push(V0); continue } const pr = P[(i + P.length - 1) % P.length], nx = P[(i + 1) % P.length]; if (onLine(pr) && !onSeg(pr)) Q.push(V0); Q.push(mv(V0)); if (onLine(nx) && !onSeg(nx)) Q.push(V0) } return simplify(Q) }).filter(P => P.length >= 3 && polyArea(P) > .25);
  return { rooms: merge('rooms', rooms), walls: merge('walls', walls), openings: merge('openings', openings), items: merge('items', items), shell };
}
/** Le contour P est-il porté par le côté v : un angle dessus, ou un côté qui le recouvre ? */
function carried(P, v) {
  const L = wlen(v), u = [(v.b[0] - v.a[0]) / L, (v.b[1] - v.a[1]) / L], E = .002, c = q => Math.abs((q[0] - v.a[0]) * u[1] - (q[1] - v.a[1]) * u[0]) < E, t = q => (q[0] - v.a[0]) * u[0] + (q[1] - v.a[1]) * u[1];
  return P.some((A, i) => { const B = P[(i + 1) % P.length]; return c(A) && (t(A) > -E && t(A) < L + E || c(B) && Math.min(t(A), t(B)) < L - E && Math.max(t(A), t(B)) > E) });
}
/** Premier bord de pièce rencontré par le côté v sur son chemin : le mur s'y arrête au lieu de passer par-dessus (audit passe 6, T4). */
function sideStop(v, off) {
  const L = wlen(v), u = [(v.b[0] - v.a[0]) / L, (v.b[1] - v.a[1]) / L], n = [-u[1], u[0]], E = .002;
  const c = q => (q[0] - v.a[0]) * n[0] + (q[1] - v.a[1]) * n[1], t = q => (q[0] - v.a[0]) * u[0] + (q[1] - v.a[1]) * u[1], on = Math.sign(off);
  let best = null;
  for (const r of roomsOf(v.lvl)) {
    if (r.okOver || carried(rpts(r), v)) continue;
    for (const s of rsides(r)) {
      const ca = c(s.a); if (Math.abs(ca - c(s.b)) > E || ca * on < -E || Math.abs(ca) > Math.abs(off) || (s.n[0] * n[0] + s.n[1] * n[1]) * on < 0) continue;
      if (Math.max(t(s.a), t(s.b)) < E || Math.min(t(s.a), t(s.b)) > L - E) continue;
      if (!best || Math.abs(ca) < Math.abs(best.off)) best = { off: r3(ca), n: r.n || 'la pièce voisine' };
    }
  }
  return best;
}
/** Bords de pièces voisines parallèles au côté v, qui le chevauchent : le décalage le plus proche de off (à tol près), ou null. */
function sideSnap(v, off, tol) {
  const L = wlen(v), u = [(v.b[0] - v.a[0]) / L, (v.b[1] - v.a[1]) / L], n = [-u[1], u[0]], E = .002;
  const c = q => (q[0] - v.a[0]) * n[0] + (q[1] - v.a[1]) * n[1], t = q => (q[0] - v.a[0]) * u[0] + (q[1] - v.a[1]) * u[1];
  let best = null;
  for (const r of roomsOf(v.lvl)) {
    const P = rpts(r); if (carried(P, v)) continue; // pièce portée par ce côté
    for (let i = 0; i < P.length; i++) {
      const A = P[i], B = P[(i + 1) % P.length], ca = c(A); if (Math.abs(ca - c(B)) > E || Math.abs(ca) < E) continue;
      if (Math.max(t(A), t(B)) < E || Math.min(t(A), t(B)) > L - E) continue;
      const d = Math.abs(ca - off); if (d <= tol && (!best || d < best.d)) best = { d, off: r3(ca), n: r.n || 'la pièce voisine' };
    }
  }
  return best;
}
/** Poignée d'une pièce : le même geste que saisir son mur, sur le côté entier ; un angle déplace ses deux côtés (audit passe 6, T4). */
export function gripStart(r, h, p) {
  const P = { n: [[r.x, r.y], [r.x + r.w, r.y]], s: [[r.x, r.y + r.d], [r.x + r.w, r.y + r.d]], w: [[r.x, r.y], [r.x, r.y + r.d]], e: [[r.x + r.w, r.y], [r.x + r.w, r.y + r.d]] };
  return { mode: 'side', room: r.id, vs: [...h].map(k => ({ lvl: r.lvl, a: P[k][0], b: P[k][1], k })), p, off: 0 };
}
/** Décalage du côté v : au centimètre, aimanté sur les bords proches, arrêté par la première pièce rencontrée. */
function sideOff(v, dx, dy, G = null) {
  const L = wlen(v), n = [-(v.b[1] - v.a[1]) / L, (v.b[0] - v.a[0]) / L];
  let off = Math.round((dx * n[0] + dy * n[1]) * 100) / 100, sn = sideSnap(v, off, 14 * pu()); if (sn) off = sn.off;
  // poignée : aussi les bords alignés plus loin et les repères
  if (!sn && G) { const h = Math.abs(n[1]) > .5, l = h ? v.a[1] : v.a[0], s = h ? n[1] : n[0], m = mag(l + off * s, (h ? G.ys : G.xs).filter(x => Math.abs(x - l) > .002)); if (m != null) off = r3((m - l) * s) }
  const st = off && sideStop(v, off); if (st) { off = st.off; sn = st }
  return { off, d: [n[0] * off, n[1] * off], n: sn ? sn.n : null };
}
function gripMove(dr, p) {
  const O = dr.vs.map(v => sideOff(v, p.x - dr.p.x, p.y - dr.p.y, dr.E)), key = O.map(o => o.off).join();
  if (key === dr.key) return false; dr.key = key;
  let m = null;
  for (let i = 0; i < O.length; i++) {
    if (!O[i].off) continue; let v = dr.vs[i];
    if (i && O[0].off) { const w = dr.vs[0], e = near(v.a, w.a) || near(v.a, w.b) ? 'a' : 'b'; v = { ...v, [e]: [r3(v[e][0] + O[0].d[0]), r3(v[e][1] + O[0].d[1])] } }
    m = moveSide(v, O[i].off, m); if (m.err) break;
  }
  dr.off = O.some(o => o.off) ? 1 : 0; dr.bad = m?.err || null; dr.snap = O.map(o => o.n).find(Boolean) || null;
  if (!dr.bad) setLive(dr, dr.m = m || { rooms: [], walls: [], openings: [], items: [], shell: null });
  return true;
}
/** Aperçu pendant le geste : ce que drawPlan dessine à la place des objets enregistrés. */
const setLive = (dr, m) => { dr.rs = Object.fromEntries(m.rooms.map(r => [r.id, r])); dr.ws = Object.fromEntries(m.walls.map(w => [w.id, w])); dr.os = Object.fromEntries(m.openings.map(o => [o.id, o])); dr.is = Object.fromEntries(m.items.map(o => [o.id, o])); dr.sh = m.shell };
const putSide = (m, lid) => { for (const r of m.rooms) put('rooms', r); for (const w of m.walls) put('walls', w); for (const o of m.openings) put('openings', o); for (const x of m.items) put('items', x); if (m.shell) put('levels', { ...C.levels[lid], shell: m.shell }) };
export const sideDragMove = (dr, p) => {
  if (dr.vs) return gripMove(dr, p);
  // aimant : le côté vient se poser sur le bord d'une pièce voisine (mur commun, fusion possible ensuite)
  const { off, n: sn } = sideOff(dr.v, p.x - dr.p.x, p.y - dr.p.y); dr.snap = sn;
  if (off === dr.off) return false;
  const m = moveSide(dr.v, off); dr.off = off;
  if (m.err) { dr.bad = m.err; return true }
  dr.bad = null; setLive(dr, m);
  return true;
};
export function sideDragEnd(dr) {
  if (!dr.off) { drawPlan(); return }
  if (dr.bad) { toast(dr.bad, false); drawPlan(); return }
  if (dr.vs) {
    const nb = dr.m.rooms.filter(r => r.id !== dr.room).map(r => r.n).filter(Boolean);
    commit(dr.snap ? `Pièce redimensionnée, collée à « ${dr.snap} »` : 'Pièce redimensionnée' + (nb.length ? ` · ${nb.length > 2 ? nb.length + ' pièces voisines suivent' : nb.join(' et ') + (nb.length > 1 ? ' suivent' : ' suit')}` : ''), () => putSide(dr.m, dr.vs[0].lvl), { label: 'Pièce redimensionnée' }); return
  }
  const m = moveSide(dr.v, dr.off); if (m.err) { toast(m.err, false); drawPlan(); return }
  const L = wlen(dr.v), n = [-(dr.v.b[1] - dr.v.a[1]) / L, (dr.v.b[0] - dr.v.a[0]) / L], sh = q => [r3(q[0] + n[0] * dr.off), r3(q[1] + n[1] * dr.off)];
  if (dr.v.wid) { S.selW = dr.v.wid; S.v = { k: 'wall', id: dr.v.wid }; commit(dr.snap ? 'Mur collé à « ' + dr.snap + ' » : les deux pièces partagent ce mur' : 'Mur déplacé de ' + cm(Math.abs(dr.off)), () => putSide(m, dr.v.lvl)); return }
  S.v = { ...dr.v, a: sh(dr.v.a), b: sh(dr.v.b) };
  commit(dr.snap ? 'Mur collé à « ' + dr.snap + ' » : les deux pièces partagent ce mur' : 'Mur déplacé de ' + cm(Math.abs(dr.off)), () => putSide(m, dr.v.lvl));
  // le côté a pu changer d'étendue (décroché) : on le relit au même endroit
  const c = [(S.v.a[0] + S.v.b[0]) / 2, (S.v.a[1] + S.v.b[1]) / 2], sd = sideAt(dr.v.lvl, { x: c[0] - n[0] * (dr.v.out ? dr.v.t / 2 : 0), y: c[1] - n[1] * (dr.v.out ? dr.v.t / 2 : 0) }, .001);
  if (sd) S.v = sd; sheet();
}

/** Mur tracé qui prend la place d'un côté de pièce. */
export function sideWall(v, k, t, ph) {
  // un mur tracé est déjà posé dans l'axe de ce côté : c'est lui qu'on convertit (jamais un second mur par-dessus)
  const L = wlen(v), ux = (v.b[0] - v.a[0]) / L, uy = (v.b[1] - v.a[1]) / L;
  const old = wallsOf(v.lvl).find(w => { const l = wlen(w); if (l < .05) return false; const par = Math.abs((w.b[0] - w.a[0]) / l * uy - (w.b[1] - w.a[1]) / l * ux) < .05, m = [(v.a[0] + v.b[0]) / 2, (v.a[1] + v.b[1]) / 2]; return par && segD(m, w.a, w.b) < Math.max(+w.t || .07, t) / 2 + .15 });
  const w = old ? { ...old, k, t: r3(t) } : { id: uid('w'), lvl: v.lvl, a: v.a, b: v.b, k, t: r3(t) }; if (ph) w.ph = ph;
  return w;
}
/** Le côté devient un mur tracé, puis sa fiche s'ouvre. */
function sideToWall(v, k, t, ph) {
  const w = sideWall(v, k, t, ph);
  if (k === 'cloison') { const no = wallKindRule(w, k); if (no) { toast(no, false); return } }
  if (ph && !inState(ph)) { S.selW = null; S.v = { k: 'home' }; toast(ph === 'demol' ? 'Mur à démolir. Il s\'affiche en jaune dans « Après travaux ».' : 'Mur à construire. Il s\'affiche en rouge dans « Après travaux ».', true) }
  else { S.selW = w.id; S.sel = null; S.v = { k: 'wall', id: w.id } }
  commit(ph ? 'Mur ' + PH_W[ph].toLowerCase() : k === 'porteur' ? 'Mur porteur créé sur le côté' : 'Cloison créée sur le côté', () => put('walls', w));
}

/** Épaisseur tapée du mur choisi : elle part du côté choisi dans le menu, vers l'extérieur par défaut (sens-mur.ts). */
const epaissir = t => { import('./sens-mur').then(m => m.epaissirChoix(r3(t)), () => toast('Ce réglage n\'a pas pu se charger. Vérifiez la connexion, puis réessayez.', false)) };

/** Le mur tracé est posé sur un côté de pièce (il en fixe le type et l'épaisseur) : le côté correspondant, sinon null. */
export function wallSide(w) {
  const m = wallModel(w.lvl), S0 = m.all.filter(s => s.w && s.w.id === w.id); if (!S0.length) return null;
  const on = S0.reduce((a, s) => a + Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), 0); if (on < .5 * wlen(w)) return null;
  return { k: 'side', lvl: w.lvl, a: w.a, b: w.b, out: S0.some(s => s.out) ? 1 : 0, t: +w.t || WT[w.k].t, rids: [...new Set(S0.map(s => s.rid))], wid: w.id, ...(m.free.has(w.id) ? { sh: m.free.get(w.id) } : {}) };
}
export function delWall(id) { const w = C.walls[id]; S.selW = null; S.v = { k: 'home' }; if (w && keepAsDemol(w)) { commit('Mur à démolir (en jaune)', () => put('walls', { ...w, ph: 'demol' })); return } commit('Mur supprimé', () => del('walls', id)) }

export function init() {
  document.addEventListener('click', e => {
    if (e.target.closest('[data-sidefree]') && !S.ro && S.v.k === 'side') { const id = S.v.rids[0]; if (C.rooms[id]) { delRoom(id); renderAll() } return }
    if (e.target.closest('[data-sidemerge]') && !S.ro && S.v.k === 'side') { const [a, b] = S.v.rids.map(id => C.rooms[id]); if (a && b) { const [k, o] = rArea(a) >= rArea(b) ? [a, b] : [b, a]; mergeRooms(k.id, o.id); renderAll() } return }
    const sk = e.target.closest('[data-sk]');
    const sp = e.target.closest('[data-sph]');
    if (sp && !S.ro && S.v.k === 'side') { const v = S.v, k = sideKind(v), ph = sp.dataset.sph; if (ph !== 'garde') sideToWall(v, k, v.out ? v.t : WT[k].t, ph); return }
    if (sk && !S.ro && S.v.k === 'side') { const v = S.v, k = sk.dataset.sk; if (k !== sideKind(v)) sideToWall(v, k, v.out ? v.t : WT[k].t); return }
    const b = e.target.closest('[data-wk],[data-wdel],[data-wph]'); if (!b || S.ro) return; const d = b.dataset, w = C.walls[S.selW];
    if (d.wph && w && wPh(w) !== d.wph) { commit('Mur ' + PH_W[d.wph].toLowerCase(), () => put('walls', { ...w, ph: d.wph })); if (!inState(d.wph)) { S.selW = null; S.v = { k: 'home' } } import('./panels').then(m => m.sheet()); import('./plan').then(m => m.drawPlan()); return }
    if (d.wdel) { delWall(d.wdel); return }
    if (d.wk && w && w.k !== d.wk) { const no = wallKindRule(w, d.wk); if (no) { toast(no, false); return } }
    if (d.wk && w && w.k !== d.wk) commit(d.wk === 'porteur' ? 'Mur passé en porteur' : 'Mur passé en cloison', () => put('walls', { ...w, k: d.wk, t: WT[d.wk].t }));
  });
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset && el.dataset.rmur && !S.ro) {
      const rs = (S.v.k === 'multi' && S.multi ? S.multi.rooms : [S.v.id]).map(id => C.rooms[id]).filter(Boolean), t = rs.length ? askLen(el, 'Épaisseur', .02, 1.2) : null;
      if (t !== null) murerPieces(rs, el.dataset.rmur, t); return;
    }
    if (el.dataset && el.dataset.sf && !S.ro && S.v.k === 'side') { const v = S.v, t = askLen(el, 'Épaisseur', .02, 1.2); if (t !== null && Math.abs(t - v.t) > 1e-4) epaissir(t); return }
    const k = el.dataset && el.dataset.wf, w = C.walls[S.selW]; if (!k || !w || S.ro) return;
    if (k === 't') { const t = askLen(el, 'Épaisseur', .02, 1.2); if (t !== null) epaissir(t); return }
    const L = askLen(el, 'Longueur', .01, 50); if (L === null) return; const l0 = wlen(w) || 1, ux = (w.b[0] - w.a[0]) / l0, uy = (w.b[1] - w.a[1]) / l0, l1 = L - longVue(w) + l0; // la longueur tapée est celle du mur dessiné
    if (!(l1 > .005)) { toast('Trop court : ce mur traverse un angle plus long que ça', false); return }
    const nb = [r3(w.a[0] + ux * l1), r3(w.a[1] + uy * l1)];
    // les murs accrochés à l'extrémité qui bouge suivent
    // les murs accrochés à l'extrémité qui bouge suivent : décalés tels quels si leur autre bout est libre, sinon étirés
    const dx = nb[0] - w.b[0], dy = nb[1] - w.b[1], all = wallsOf(w.lvl);
    wcommit('Mur à ' + cm(L), () => { for (const x of all) { if (x.id === w.id) continue; for (const en of ['a', 'b']) if (near(x[en], w.b)) {
      const oe = en === 'a' ? 'b' : 'a', tied = all.some(y => y.id !== x.id && y.id !== w.id && (near(y.a, x[oe]) || near(y.b, x[oe])));
      put('walls', tied ? { ...C.walls[x.id], [en]: nb } : { ...C.walls[x.id], [en]: nb, [oe]: [r3(x[oe][0] + dx), r3(x[oe][1] + dy)] }) } } put('walls', { ...w, b: nb }) });
  });
  document.addEventListener('input', e => { if (e.target.dataset?.wang !== undefined) setAngle(e.target.value) });
  document.addEventListener('keydown', e => {
    const t = e.target, ds = t.dataset || {};
    if (e.key === 'Enter' && (ds.wf || ds.sf)) { e.preventDefault(); t.blur(); return }
    if (ds.wlen !== undefined) {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); typedLen(t.value); t.value = '' }
      else if (e.key === 'Escape') { e.preventDefault(); t.blur(); endChain(); toolsUI(); drawPlan() }
      return;
    }
    if (ds.wang !== undefined) {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); if (setAngle(t.value)) $('[data-wlen]')?.focus(); else toast('Tapez un angle entre 1 et 359 degrés', false) }
      else if (e.key === 'Escape') { e.preventDefault(); t.value = ''; setAngle(''); t.blur() }
      return;
    }
    if (S.tool === 'wall' && V.wc && e.key.toLowerCase() === 'a' && !e.ctrlKey && !e.metaKey && !e.altKey && !t.matches('input,select,textarea')) { const i = $('[data-wang]'); if (i) { e.preventDefault(); e.stopPropagation(); i.focus(); i.select() } return }
    if (S.tool === 'wall' && V.wc && e.key.toLowerCase() === 'x' && !e.ctrlKey && !e.metaKey && !e.altKey && !t.matches('input,select,textarea')) { e.preventDefault(); e.stopPropagation(); flipSide(); return }
    // pendant un tracé, taper un chiffre ouvre la saisie de longueur
    if (S.tool === 'wall' && V.wc && /^[0-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && !t.matches('input,select,textarea')) {
      const i = $('[data-wlen]'); if (i) { e.preventDefault(); e.stopPropagation(); i.value = e.key; i.focus() }
    }
  }, true);
}

/** Bout d'un mur qu'on allonge ou raccourcit, son trait visé en p : les mêmes points qu'au tracé. Il garde sa direction et s'aligne sur les faces
    et le centre des murs dessinés qu'il touche ou longe ; plus loin, sur leurs coins. */
function boutAt(d, p, u, free) {
  const [fx, fy] = d.from, w = d.w0, L0 = wlen(w); if (L0 > .01) p = { x: p.x - (w[d.end][0] - fx) / L0 * d.ext, y: p.y - (w[d.end][1] - fy) / L0 * d.ext };
  const dx = p.x - fx, dy = p.y - fy, l = Math.hypot(dx, dy), l0 = L0, v0 = [(w[d.end][0] - fx) / l0, (w[d.end][1] - fy) / l0];
  if (free || l < .05 || !(l0 > .01)) return wSnap(p, u, d.from, free, d.skip);
  const a = Math.abs(Math.atan2(dy, dx) * 180 / Math.PI) % 90, droit = v0.some(k => Math.abs(k) < .002);
  const v = !droit && (dx * v0[0] + dy * v0[1]) / l > .99 ? v0 : a < 8 || a > 82 ? Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)] : null;
  const B = corps().filter(s => (s.w || s.f?.w)?.id !== d.id), lie = s => d.skip.has((s.w || s.f?.w)?.id), r = q => Math.hypot(q[0] - p.x, q[1] - p.y);
  if (!v) { // il change de direction : les coins qu'on voit, sinon les accroches ordinaires
    const c = sommets().filter(x => B.includes(x.s) && !lie(x.s)).reduce((m, x) => r(x.q) < 14 * u && (!m || r(x.q) < r(m.q)) ? x : m, null), q = wSnap(p, u, d.from, free, d.skip);
    return c && !(q.k === 'pt' && r([q.x, q.y]) <= r(c.q)) ? { x: r3(c.q[0]), y: r3(c.q[1]), k: 'pt', n: 'Coin du mur', D: [c.q], z: 0 } : q;
  }
  const n = [-v[1], v[0]], T = +w.t || .07, k0 = (-v0[1] * d.sh[0] + v0[0] * d.sh[1]), t = dx * v[0] + dy * v[1], at = (x, y = 0) => [r3(fx + v[0] * x + n[0] * y), r3(fy + v[1] * x + n[1] * y)];
  const lo = k0 - T / 2 - .03, hi = k0 + T / 2 + .03, L = [];
  for (const s of B) {
    // la part de ce mur dans la bande du nôtre, à 3 cm près : ses faces en long, sa hauteur en travers
    let Q = s.q.map(q => [(q[0] - fx) * v[0] + (q[1] - fy) * v[1], (q[0] - fx) * n[0] + (q[1] - fy) * n[1]]);
    for (const [b, g] of [[lo, 1], [hi, -1]]) Q = Q.flatMap((q, i) => { const e = Q[(i + 1) % Q.length], x = (q[1] - b) * g, y = (e[1] - b) * g, m = x >= 0 !== y >= 0 ? [[q[0] + (e[0] - q[0]) * x / (x - y), b]] : []; return x >= 0 ? [q, ...m] : m });
    if (Q.length < 3) continue;
    const X = Q.map(q => q[0]), Y = Q.map(q => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y = Math.max(Math.min(...Y), Math.min(Math.max(...Y), k0));
    const go = (x, n) => { const o = L.find(o => Math.abs(o.x - x) < .002); if (o) o.s &&= lie(s); else if (x > .05) L.push({ x, q: at(x, y), n, s: lie(s) }) };
    go(x0, 'Au ras du mur'); go(x1, 'Autre face du mur'); if (s.t >= 14 * u && x1 - x0 < 2.5 * s.t) go((x0 + x1) / 2, 'Centre du mur');
  }
  const tv = t + d.ext, vus = L.filter(o => Math.abs(o.x - tv) < 70 * u).sort((a, b) => a.x - b.x), D = vus.map(o => o.q), z = vus.reduce((k, o, i) => Math.abs(o.x - tv) < Math.abs(vus[k].x - tv) ? i : k, 0), o = vus[z], [x, y] = at(o ? o.x : t);
  if (o && v[0] * v0[0] + v[1] * v0[1] > .9999 && Math.abs(o.x - tv) < 14 * u && Math.abs(o.x - l0 - d.ext) < .003) return { x: w[d.end][0], y: w[d.end][1], k: 'on', j: true, n: o.n, D, z }; // il y est déjà : rien ne change
  if (o && Math.abs(o.x - tv) < 14 * u) return { x, y, k: 'on', j: true, n: o.n, D, z, seul: o.s };
  const vue = D.length ? D : null;
  if (v !== v0) { // aligné avec un coin plus loin
    const i = v[0] ? 0 : 1, c = B.filter(s => !lie(s)).flatMap(s => s.q).reduce((m, q) => { const e = Math.abs((q[i] - d.from[i]) * v[i] - t); return e < 8 * u && (!m || e < m.e) ? { e, k: q[i] } : m }, null);
    if (c) { const q = i ? [fx, r3(c.k)] : [r3(c.k), fy]; return { x: q[0], y: q[1], k: 'grid', n: 'Aligné', al: i ? [null, c.k] : [c.k, null], vue } }
    return { ...wSnap({ x: fx + v[0] * t, y: fy + v[1] * t }, u, d.from, free, new Set(wallsOf(S.lvl).map(w => w.id))), n: '', vue };
  }
  const e = at(gs(t, wStep(u))); return { x: e[0], y: e[1], k: 'grid', vue };
}
/** Début d'un déplacement : extrémité (les murs reliés suivent) ou mur entier. */
export function wDragStart(id, end, p) {
  const w = C.walls[id]; if (!w) return null;
  if (end) {
    const pt0 = w[end], links = [{ id, end }];
    for (const x of wallsOf(w.lvl)) if (x.id !== id) for (const en of ['a', 'b']) if (near(x[en], pt0)) links.push({ id: x.id, end: en });
    return { mode: 'wend', id, links, p, ws: {}, ext: murVu(w)[end === 'a' ? 'ea' : 'eb'], skip: new Set(links.map(l => l.id)), sh: murVu(w).sh, w0: w, end, from: w[end === 'a' ? 'b' : 'a'], moved: false };
  }
  return { mode: 'wmove', id, o: JSON.parse(JSON.stringify(w)), p, ws: {}, moved: false };
}
export function wDragMove(d, p, u, free) {
  if (!d.moved && Math.hypot(p.x - d.p.x, p.y - d.p.y) < .04) return;
  d.moved = true;
  if (d.mode === 'wend') {
    const q = d.hov = boutAt(d, { x: p.x - d.sh[0], y: p.y - d.sh[1] }, u, free); // la poignée est au bout du mur dessiné, au milieu de son épaisseur ; son trait est sur sa face
    d.ws = {};
    // aligné sur un mur relié à lui : celui-ci reste en place ; sinon les murs reliés suivent
    for (const l of d.links) if (!q.seul || l.id === d.id) d.ws[l.id] = { ...(d.ws[l.id] || C.walls[l.id]), [l.end]: [q.x, q.y] }; V.whov = null;
  } else {
    const st = wStep(u), dx = gs(p.x - d.p.x, st), dy = gs(p.y - d.p.y, st), o = d.o;
    d.ws[d.id] = { ...o, a: [r3(o.a[0] + dx), r3(o.a[1] + dy)], b: [r3(o.b[0] + dx), r3(o.b[1] + dy)] };
  }
}
export function wDragEnd(d) {
  const ch = Object.values(d.ws).filter(w => C.walls[w.id]);
  if (d.moved && ch.length) wcommit(d.mode === 'wend' ? 'Mur prolongé' : 'Mur déplacé', () => ch.forEach(w => put('walls', w)), ch[0].lvl);
  else renderAll();
}
