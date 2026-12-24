// @ts-nocheck
/* Pièce logée dans une autre et coins coupés (audit passe 6, T5).
   Un placard ou un WC tracé dans une pièce lui prend sa place : le contour de la grande pièce le contourne, sa surface est juste, les murs
   viennent tout seuls. La petite note le nom de son hôte (`dans`). La grande garde sa largeur et sa profondeur : son rectangle se retrouve
   en lui rendant ses pièces logées et ses coins coupés. Rien d'autre n'est enregistré : tout se relit sur le contour. */
import { C, axSides, fromPoly, inRoom, isPoly, r3, roomsOf, rpts } from './state';
import { bbox, faces, inPoly, labelPt, polyArea, rectPoly, segDist, simplify, union } from './geom';
import { coexist } from './overlap';
import { onWall } from './openings';
import { fitNet, netDims } from './thick';

const E = .004, edges = (P) => P.map((q, i) => [q, P[(i + 1) % P.length]]);
const rect = (r) => rectPoly(r.x, r.y, r.w, r.d);
/** Pièces logées dans r. */
export const nested = (r) => roomsOf(r.lvl).filter((q) => q.dans === r.id && !isPoly(q));
/** Contour P sans la partie Q ; null s'il n'en reste pas un seul morceau (Q au milieu, ou d'un bord à l'autre). */
export function minus(P, Q) {
  const F = faces([...edges(P), ...edges(Q)]).filter((f) => { const [x, y] = labelPt(f); return inPoly(P, x, y) && !inPoly(Q, x, y); });
  return F.length === 1 && Math.abs(polyArea(F[0]) - polyArea(P) + polyArea(Q)) < .01 ? simplify(F[0]) : null;
}
const CORNERS = { nw: [0, 0], ne: [1, 0], se: [1, 1], sw: [0, 1] };
/** Rectangle d'une pièce, coins coupés et pièces logées : { x, y, w, d, coins, N }. Null si sa forme est vraiment libre. */
export function base(r) {
  if (r.type === 'exterieur' && isPoly(r)) return null;
  let P = rpts(r); const N = [];
  for (const q of nested(r)) { const U = union(P, rpts(q)); if (U) { P = U; N.push(q); } }
  P = simplify(P); const B = bbox(P), coins = {}; let cut = 0, n = 0;
  if (Math.abs(B.w - r.w) + Math.abs(B.d - r.d) + Math.abs(B.x - r.x) + Math.abs(B.y - r.y) > .01) return null;
  for (const [k, [i, j]] of Object.entries(CORNERS)) {
    const X = B.x + i * B.w, Y = B.y + j * B.d; if (P.some((p) => Math.hypot(p[0] - X, p[1] - Y) < E)) { n++; continue; }
    // le coin manque : un pan coupé relie les deux murs
    const pan = edges(P).find(([a, b]) => [[a, b], [b, a]].some(([p, q]) => Math.abs(p[1] - Y) < E && Math.abs(q[0] - X) < E && Math.abs(p[0] - X) > E && Math.abs(q[1] - Y) > E)); if (!pan) return null;
    const h = pan.find((p) => Math.abs(p[1] - Y) < E), v = pan.find((p) => Math.abs(p[0] - X) < E), a = r3(Math.abs(h[0] - X)), b = r3(Math.abs(v[1] - Y));
    coins[k] = [a, b]; cut += a * b / 2; n += 2;
  }
  return n === P.length && Math.abs(polyArea(P) + cut - B.w * B.d) < .01 ? { x: r3(B.x), y: r3(B.y), w: r3(B.w), d: r3(B.d), coins, N } : null;
}
/** Contour d'un rectangle aux coins coupés, moins les pièces N ; null si elles n'y tiennent pas. */
export function shape({ x, y, w, d }, coins = {}, N = []) {
  const P = [];
  for (const [k, [i, j]] of Object.entries(CORNERS)) {
    const X = x + i * w, Y = y + j * d, c = coins[k]; if (!c) { P.push([X, Y]); continue; }
    if (c[0] > w - .1 || c[1] > d - .1) return null;
    const h = [X + (i ? -c[0] : c[0]), Y], v = [X, Y + (j ? -c[1] : c[1])]; P.push(...(i === j ? [v, h] : [h, v]));
  }
  let Q = simplify(P); if (polyArea(Q) < .25) return null;
  for (const q of N) { Q = minus(Q, rpts(q)); if (!Q) return null; }
  const f = fromPoly(Q); return Math.abs(f.w - w) + Math.abs(f.d - d) > .01 ? null : f;
}
/** Pièce de r au rectangle b (mêmes coins, mêmes pièces logées), ou null. */
export const reshape = (r, b, N, coins) => { const s = shape(b, coins, N); return s && { ...r, ...s }; };

/** Loge une pièce tracée r dans celle qui l'entoure : { r, host } à enregistrer, ou null. À moins de `sn` d'un mur (20 cm), elle s'y colle. */
export function lodge(r, sn = .2) {
  if (isPoly(r) || !(r.w >= .3 && r.d >= .3) || r.type === 'exterieur') return null;
  const c = [r.x + r.w / 2, r.y + r.d / 2], neuf = (q) => (q.ph || 'garde') === (r.ph || 'garde');
  const H = roomsOf(r.lvl).filter((q) => q.id !== r.id && q.type !== 'exterieur' && !q.okOver && coexist(q, r) && neuf(q) && inRoom(q, c[0], c[1])).sort((a, b) => a.w * a.d - b.w * b.d)[0];
  if (!H || rect(r).some(([x, y]) => !inRoom(H, x, y, .05))) return null;
  let x0 = r.x, y0 = r.y, x1 = r.x + r.w, y1 = r.y + r.d;
  for (const s of axSides(H)) {
    const h = s.dir === 'h', lo = h ? x0 : y0, hi = h ? x1 : y1; if (Math.min(s.a1, hi) - Math.max(s.a0, lo) < .05) continue;
    if (h) { if (s.n > 0 && Math.abs(y0 - s.line) < sn) y0 = s.line; else if (s.n < 0 && Math.abs(y1 - s.line) < sn) y1 = s.line; }
    else if (s.n > 0 && Math.abs(x0 - s.line) < sn) x0 = s.line; else if (s.n < 0 && Math.abs(x1 - s.line) < sn) x1 = s.line;
  }
  const q = { ...r, x: r3(x0), y: r3(y0), w: r3(x1 - x0), d: r3(y1 - y0) }, P = minus(rpts(H), rect(q)); if (!P || polyArea(P) < .5) return null;
  const host = { ...H, ...fromPoly(P) }, in_ = Math.abs(host.w - H.w) + Math.abs(host.d - H.d) < .01;
  delete q.dans; return { r: in_ ? { ...q, dans: H.id } : q, host };
}
/** La pièce logée q quitte sa place : son hôte, sans elle. Null si elle n'est plus logée. */
export function without(q) {
  const H = q.dans && C.rooms[q.dans]; if (!H || H.lvl !== q.lvl || isPoly(q)) return null;
  const U = union(rpts(H), rect(q)); return U && { ...H, ...fromPoly(U) };
}
/** Ouvertures portées par ces pièces et par aucune autre. */
const theirs = (L) => { const ids = new Set(L.map((q) => q.id)), O = roomsOf(L[0].lvl).filter((q) => !ids.has(q.id) && q.type !== 'exterieur'); return Object.values(C.openings).filter((o) => o.lvl === L[0].lvl && L.some((q) => onWall(o, q)) && !O.some((q) => onWall(o, q))); };
/** Déplacement d'une pièce qui en loge une autre, ou qui est logée : { rooms, openings } à enregistrer. Null : pièce ordinaire. */
export function moveLodged(r0, r1, sn) {
  const dx = r3(r1.x - r0.x), dy = r3(r1.y - r0.y), go = (q) => ({ ...q, x: r3(q.x + dx), y: r3(q.y + dy) }), K = nested(r0);
  if (K.length) return { rooms: [r1, ...K.map(go)], openings: theirs([r0, ...K]).map(go) };
  const H = without(r0); if (!H) return null;
  // la place quittée revient à l'hôte, puis la pièce s'y loge à nouveau avec ses mesures ; hors de lui, elle redevient libre
  const at = C.rooms[H.id], n0 = netDims(r0); C.rooms[H.id] = H;
  try {
    let z = lodge(r1, sn);
    for (let i = 0; z && i < 2; i++) {
      const rs = roomsOf(r0.lvl).map((q) => (q.id === H.id ? z.host : q.id === r0.id ? z.r : q)), n = netDims(z.r, rs), ew = r3(n0.w - n.w), ed = r3(n0.d - n.d); if (!ew && !ed) break;
      const on = (line, dir, n1) => axSides(H).some((s) => s.dir === dir && s.n === n1 && Math.abs(s.line - line) < .005), q = z.r;
      const y = lodge({ ...q, x: on(q.x + q.w, 'v', -1) ? r3(q.x - ew) : q.x, w: r3(q.w + ew), y: on(q.y + q.d, 'h', -1) ? r3(q.y - ed) : q.y, d: r3(q.d + ed) }, sn); if (!y) break; z = y;
    }
    const q = z ? z.r : { ...r1, dans: null }, m = (o) => ({ ...o, x: r3(o.x + q.x - r0.x), y: r3(o.y + q.y - r0.y) });
    return { rooms: [z ? z.host : H, q], openings: Object.values(C.openings).filter((o) => o.lvl === r0.lvl && onWall(o, r0) && !onWall(o, H)).map(m), free: !z };
  } finally { C.rooms[H.id] = at; }
}
/** Mesure k (entre murs) d'une pièce logée : le mur qui la sépare de son hôte bouge, l'hôte cède ou reprend la place.
    Renvoie { v, off } pour moveSide, ou null. */
export function lodgedSide(r, k, v) {
  const H = r.dans && C.rooms[r.dans]; if (!H) return null;
  const dir = k === 'w' ? 'v' : 'h', e = r3(v - netDims(r)[k]);
  const s = axSides(r).filter((x) => x.dir === dir).sort((a, b) => a.n - b.n).find((x) => axSides(H).some((y) => y.dir === dir && y.n === -x.n && Math.abs(y.line - x.line) < E && Math.min(y.a1, x.a1) - Math.max(y.a0, x.a0) > .05)); if (!s) return null;
  // axSides : n vers l'intérieur de la pièce ; moveSide compte vers (-uy, ux)
  const out = -s.n * e; return dir === 'v' ? { v: { lvl: r.lvl, a: [s.line, s.a0], b: [s.line, s.a1] }, off: -out } : { v: { lvl: r.lvl, a: [s.a0, s.line], b: [s.a1, s.line] }, off: out };
}
/** Coin k coupé de a (le long du mur du haut ou du bas) et b (le long du mur de côté) ; a = 0 : coin droit. Renvoie la pièce, ou null. */
export function cutCorner(r, k, a, b) {
  const B = base(r); if (!B) return null; const coins = { ...B.coins }; if (a > 0 && b > 0) coins[k] = [r3(a), r3(b)]; else delete coins[k];
  return reshape(r, B, B.N, coins);
}
