// @ts-nocheck
/* Enlever un mur, ou le tirer hors d'un côté de pièce : rien ne vient le remplacer. Le côté reste ouvert (`nu` sur la pièce) et les autres murs ne bougent pas.
   Chargé avec les cotes du mur choisi (V.cotes) : walls.ts et select.ts y accèdent par V.ote. */
import { C, r3, rpts, uid } from './state';
import { keepAsDemol } from './phase';
import { opens } from './openings';
import { inPoly, orient, segDist, simplify } from './geom';
import { murVu, rangCote, wallModel } from './thick';
import { contourCote, wallsOf } from './walls';
import { V } from './vars';

const mil = s => [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2], ouvert = s => s.out ? !!s.nul : !!s.gap, sens = s => [-s.n[0], -s.n[1]];
const long = s => Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
/** Morceaux de côtés que rien ne couvre dans M1 et où l'app poserait un mur d'elle-même, alors qu'il n'y en avait pas dans M0. */
const parus = (M0, M1) => M1.all.filter(s => s.rid && !s.w && !ouvert(s)).flatMap(s => { const m = mil(s), o = M0.all.find(q => q.rid === s.rid && q.n[0] * s.n[0] + q.n[1] * s.n[1] > .999 && segDist(m, q.a, q.b) < .005); return o && (o.w || ouvert(o)) ? [{ s, d: Math.max(0, o.d ?? 0) }] : [] });
/** Le mur d'office d'un morceau de côté, noté comme mur tracé, exactement où il est dessiné. */
function garder(M, s, lid) {
  const t = s.out ? r3(s.o1 - s.o0) : s.fe ? M.T.ext : M.T.int, m = sens(s), c = s.out ? (s.o0 + s.o1) / 2 : t / 2 - s.d, d = [s.b[0] - s.a[0], s.b[1] - s.a[1]], k = Math.sign(d[0] * m[1] - d[1] * m[0]) || 1;
  return { id: uid('w'), lvl: lid, a: s.a.map(r3), b: s.b.map(r3), k: s.out || s.fe ? 'porteur' : 'cloison', t, cal: Math.round(2e6 * k * c / t) / 1e6 + 0, ph: 'garde' };
}
/** Les murs d'office bout à bout : un seul. */
function joindre(L) { const out = []; for (const s of L) { const p = out.find(o => o.rid === s.rid && Math.abs(o.o0 - s.o0) < 1e-4 && Math.abs(o.o1 - s.o1) < 1e-4 && Math.abs((o.d ?? 0) - (s.d ?? 0)) < 1e-4 && (segDist(o.b, s.a, s.a) < .005 || segDist(o.a, s.b, s.b) < .005)); if (!p) out.push({ ...s }); else if (segDist(p.b, s.a, s.a) < .005) p.b = s.b; else p.a = s.a } return out }
const bouts = ws => ws.flatMap(w => [w.a, w.b]);
/** Pièces et murs à noter pour que ces morceaux restent ouverts : { rooms, walls }. */
function ouvrir(M1, E, lid) {
  const rooms = {}, walls = [];
  for (const { s, d } of E) {
    const r = rooms[s.rid] || C.rooms[s.rid], m = sens(s).map(r3), P = orient(simplify(rpts(r))), p = Math.round(rangCote(P, s.a, m) * 1e5) / 1e5, meme = q => q.rid === s.rid && q.n[0] * s.n[0] + q.n[1] * s.n[1] > .999 && Math.abs(rangCote(P, q.a, m) - p) < .02;
    if ((r.nu || []).some(o => o.m[0] * m[0] + o.m[1] * m[1] > .999 && Math.abs(o.p - p) < .02)) continue;
    rooms[s.rid] = { ...r, nu: [...(r.nu || []), { m, p, d: r3(d) }] };
    // le reste de ce côté garde son mur
    for (const q of joindre(M1.all.filter(q => meme(q) && !q.w && !ouvert(q) && !E.some(e => e.s === q) && long(q) > .005 && !walls.some(w => segDist(mil(q), w.a, w.b) < .005)))) walls.push(garder(M1, q, lid));
  }
  return { rooms: Object.values(rooms), walls };
}
/** Après un geste sur des murs (`ws` : les murs du niveau comme il les laisse), ce qu'il faut noter pour qu'aucun autre mur n'apparaisse. */
function sansApparition(lid, ws) { const M0 = wallModel(lid), M1 = wallModel(lid, undefined, ws, undefined, bouts(wallsOf(lid))), E = parus(M0, M1); return E.length ? ouvrir(M1, E, lid) : { rooms: [], walls: [] } }

/** Pendant le geste : les côtés à montrer ouverts, par pièce. */
function pendant(lid, ws, M0) { const o = {}; for (const { s, d } of parus(M0, wallModel(lid, undefined, ws, undefined, bouts(wallsOf(lid))))) (o[s.rid] ||= [...(C.rooms[s.rid].nu || [])]).push({ m: sens(s), p: 0, d, ou: [s.a, s.b] }); return Object.keys(o).length ? o : null }

const surMur = (o, q) => inPoly(q, o.x, o.y) || q.some((a, i) => segDist([o.x, o.y], a, q[(i + 1) % q.length]) < .03);
/** Enlever des murs tracés (`W`) et des murs de pièce (`cotes`), avec leurs portes et fenêtres. Un mur existant, dans « Après travaux », passe à démolir.
    { put : { rooms, walls, openings }, del : { walls, openings }, demol } */
export function oter(lid, W, cotes = []) {
  const M0 = wallModel(lid), P = { put: { rooms: [], walls: [], openings: [] }, del: { walls: [], openings: [] }, demol: 0 }, Q = [...W.map(w => murVu(w).q), ...cotes.map(v => contourCote(v, lid))], ids = new Set(W.map(w => w.id));
  for (const o of opens(lid)) if (Q.some(q => surMur(o, q))) { if (keepAsDemol(o)) P.put.openings.push({ ...o, ph: 'demol' }); else P.del.openings.push(o.id) }
  for (const w of W) if (keepAsDemol(w)) { P.put.walls.push({ ...w, ph: 'demol' }); P.demol++ } else P.del.walls.push(w.id);
  const L = [];
  for (const v of cotes) for (const s of M0.all) if (s.rid && !s.w && !ouvert(s) && segDist(mil(s), v.a, v.b) < .005 && Math.abs((v.b[0] - v.a[0]) * s.n[0] + (v.b[1] - v.a[1]) * s.n[1]) < .02) L.push({ s, d: Math.max(0, s.d ?? 0) });
  const projet = keepAsDemol({}); // un mur d'office est là aujourd'hui
  if (projet) for (const { s } of L) { if (!P.put.walls.some(w => segDist(mil(s), w.a, w.b) < .005)) { P.put.walls.push({ ...garder(M0, s, lid), ph: 'demol' }); P.demol++ } }
  // ce que l'app remettrait à la place des murs retirés pour de bon
  const M1 = wallModel(lid, undefined, wallsOf(lid).filter(w => !ids.has(w.id)), undefined, bouts(wallsOf(lid))), E = parus(M0, M1).filter(e => !P.put.walls.some(w => segDist(mil(e.s), w.a, w.b) < .02));
  const N = ouvrir(M1, [...E, ...(projet ? [] : L.map(e => ({ ...e, s: M1.all.find(s => s.rid === e.s.rid && segDist(mil(s), e.s.a, e.s.b) < .005 && s.n[0] * e.s.n[0] + s.n[1] * e.s.n[1] > .999) || e.s })))], lid);
  P.put.rooms.push(...N.rooms); P.put.walls.push(...N.walls); return P;
}
V.ote = { oter, sansApparition, pendant };
