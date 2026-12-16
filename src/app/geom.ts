// @ts-nocheck
/* Géométrie des pièces : contours en polygone (en mètres, axe y vers le bas du plan).
   Tous les contours sont orientés dans le même sens (aire signée positive : sens horaire à l'écran). */

export type Pt = [number, number];
const EPS = .004; // 4 mm : deux points plus proches sont le même point
const r3 = v => Math.round(v * 1000) / 1000;
export const same = (p, q, t = EPS) => Math.abs(p[0] - q[0]) <= t && Math.abs(p[1] - q[1]) <= t;

export const rectPoly = (x, y, w, d) => [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
export function signedArea(P) { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1] } return s / 2 }
export const polyArea = P => Math.abs(signedArea(P));
export const orient = P => signedArea(P) < 0 ? P.slice().reverse() : P;
export function bbox(P) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of P) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) } return { x: x0, y: y0, w: x1 - x0, d: y1 - y0 } }

/** Point dans le polygone (bord compris à `t` près). */
export function inPoly(P, x, y, t = 0) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if (t > 0 && segDist([x, y], P[j], P[i]) <= t) return true;
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
export function segDist(p, a, b) { const q = proj(p, a, b); return Math.hypot(p[0] - q[0], p[1] - q[1]) }
export function proj(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0; return [a[0] + t * dx, a[1] + t * dy] }

/** Côtés du contour : a → b, avec la normale vers l'intérieur (n). */
export function sides(P) {
  const o = [], s = signedArea(P) >= 0 ? 1 : -1;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue;
    // sens horaire à l'écran (aire positive) : l'intérieur est à droite de a → b, soit (-dy, dx)
    o.push({ a, b, L, n: [-(b[1] - a[1]) / L * s, (b[0] - a[0]) / L * s], h: Math.abs(a[1] - b[1]) < 1e-6, v: Math.abs(a[0] - b[0]) < 1e-6 });
  }
  return o;
}

/** Retire les points en double et les sommets alignés. */
export function simplify(P) {
  let Q = [];
  for (const p of P) if (!Q.length || !same(Q[Q.length - 1], p)) Q.push(p);
  if (Q.length > 1 && same(Q[0], Q[Q.length - 1])) Q.pop();
  let ch = true;
  while (ch && Q.length > 3) {
    ch = false;
    for (let i = 0; i < Q.length; i++) {
      const a = Q[(i + Q.length - 1) % Q.length], b = Q[i], c = Q[(i + 1) % Q.length];
      const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(cr) < 1e-6 * Math.max(1, Math.hypot(c[0] - a[0], c[1] - a[1]))) { Q.splice(i, 1); ch = true; break }
    }
  }
  return Q.map(([x, y]) => [r3(x), r3(y)]);
}

/** Point où écrire le nom : centre de gravité s'il est dedans, sinon le point intérieur le plus éloigné des bords (sur une grille). */
export function labelPt(P) {
  const A = signedArea(P); let cx = 0, cy = 0;
  if (Math.abs(A) > 1e-9) { for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], f = a[0] * b[1] - b[0] * a[1]; cx += (a[0] + b[0]) * f; cy += (a[1] + b[1]) * f } cx /= 6 * A; cy /= 6 * A }
  const S = sides(P), room = (x, y) => Math.min(...S.map(s => segDist([x, y], s.a, s.b)));
  // point de la grille le plus éloigné des bords (le cœur de la partie la plus large) ; le centre de gravité s'il est presque aussi bien placé
  const B = bbox(P), n = 24; let best = [cx, cy], bd = -1;
  for (let i = 1; i < n; i++) for (let j = 1; j < n; j++) { const x = B.x + B.w * i / n, y = B.y + B.d * j / n; if (!inPoly(P, x, y)) continue; const d = room(x, y); if (d > bd) { bd = d; best = [x, y] } }
  if (inPoly(P, cx, cy) && room(cx, cy) >= bd * .85) return [cx, cy];
  return best;
}
/** Plus grand cercle (approché) qui tient dans le contour autour du point d'étiquette : sert à doser la taille du texte. */
export function roomFor(P, p) { return Math.min(...sides(P).map(s => segDist(p, s.a, s.b))) }

/** Réunion de deux contours qui se touchent par un ou plusieurs côtés (sans se chevaucher).
    Renvoie null si les pièces ne se touchent pas, se chevauchent, ou si le résultat aurait un trou. */
export function union(A, B) {
  A = orient(simplify(A)); B = orient(simplify(B));
  const edges = [];
  const cut = (P, other) => {
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ts = [0, 1];
      for (const q of other) if (segDist(q, a, b) <= EPS) { const t = ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / (L * L); if (t > 1e-6 && t < 1 - 1e-6) ts.push(t) }
      ts.sort((x, y) => x - y);
      for (let k = 0; k + 1 < ts.length; k++) if ((ts[k + 1] - ts[k]) * L > EPS) edges.push({ a: [a[0] + (b[0] - a[0]) * ts[k], a[1] + (b[1] - a[1]) * ts[k]], b: [a[0] + (b[0] - a[0]) * ts[k + 1], a[1] + (b[1] - a[1]) * ts[k + 1]] });
    }
  };
  cut(A, B); cut(B, A);
  // les morceaux de côté communs (parcourus en sens inverse par les deux pièces) disparaissent
  const gone = new Set(); let shared = 0;
  for (let i = 0; i < edges.length; i++) for (let j = i + 1; j < edges.length; j++) if (!gone.has(i) && !gone.has(j) && same(edges[i].a, edges[j].b) && same(edges[i].b, edges[j].a)) { gone.add(i); gone.add(j); shared++ }
  if (!shared) return null;
  const E = edges.filter((_, i) => !gone.has(i));
  // recoudre les côtés restants en un seul tour
  const used = new Set(), loop = [E[0].a]; let cur = 0; used.add(0);
  for (let guard = 0; guard < E.length + 2; guard++) {
    const end = E[cur].b; if (same(end, loop[0]) && used.size === E.length) break;
    const nx = E.map((e, i) => i).filter(i => !used.has(i) && same(E[i].a, end));
    if (!nx.length) { if (same(end, loop[0])) break; return null }
    // plusieurs suites possibles (pièces qui se touchent par un coin) : on tourne le plus à droite pour rester sur le bord extérieur
    const din = Math.atan2(end[1] - E[cur].a[1], end[0] - E[cur].a[0]);
    nx.sort((i, j) => turn(din, E[i]) - turn(din, E[j]));
    cur = nx[0]; used.add(cur); loop.push(E[cur].a);
  }
  if (used.size !== E.length) return null; // un trou ou deux morceaux séparés
  const U = simplify(loop);
  if (Math.abs(polyArea(U) - polyArea(A) - polyArea(B)) > .01) return null; // chevauchement
  return orient(U);
}
const turn = (din, e) => { let d = Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]) - din; while (d <= -Math.PI) d += 2 * Math.PI; while (d > Math.PI) d -= 2 * Math.PI; return -d };

/** Espaces fermés par des traits (murs) : faces bornées du dessin, sans les bouts de mur qui ne ferment rien.
    segs : [[a, b], ...]. Renvoie des contours orientés. */
export function faces(segs) {
  // 1. points (fusionnés à 4 mm près) et coupure des traits aux croisements et aux points posés sur un autre trait
  const V = [], vid = p => { for (let i = 0; i < V.length; i++) if (same(V[i], p)) return i; V.push([r3(p[0]), r3(p[1])]); return V.length - 1 };
  const S = segs.filter(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]) > EPS);
  const cuts = S.map(() => [0, 1]);
  for (let i = 0; i < S.length; i++) for (let j = 0; j < S.length; j++) {
    if (i === j) continue; const [a, b] = S[i], [c, d] = S[j], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (const q of [c, d]) if (segDist(q, a, b) <= EPS) cuts[i].push(((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / (L * L));
    if (j > i) { const x = cross(a, b, c, d); if (x) { cuts[i].push(x[0]); cuts[j].push(x[1]) } }
  }
  const E = new Map(); // arêtes non orientées "i-j"
  S.forEach(([a, b], k) => {
    const ts = [...new Set(cuts[k].map(t => Math.round(Math.max(0, Math.min(1, t)) * 1e6) / 1e6))].sort((x, y) => x - y);
    let prev = vid(a);
    for (let m = 1; m < ts.length; m++) { const p = [a[0] + (b[0] - a[0]) * ts[m], a[1] + (b[1] - a[1]) * ts[m]], q = vid(p); if (q !== prev) { E.set(Math.min(prev, q) + '-' + Math.max(prev, q), [prev, q]); prev = q } }
  });
  // 2. on retire les bouts de mur qui ne mènent nulle part
  const adj = () => { const g = V.map(() => []); for (const [i, j] of E.values()) { g[i].push(j); g[j].push(i) } return g };
  let G = adj(), again = true;
  while (again) { again = false; for (const [k, [i, j]] of [...E]) if (G[i].length < 2 || G[j].length < 2) { E.delete(k); again = true } if (again) G = adj() }
  // 3. parcours des faces : à chaque sommet on prend le trait suivant dans le sens des aiguilles d'une montre
  const ang = (i, j) => Math.atan2(V[j][1] - V[i][1], V[j][0] - V[i][0]);
  for (let i = 0; i < V.length; i++) G[i].sort((p, q) => ang(i, p) - ang(i, q));
  const seen = new Set(), out = [];
  for (const [i0, j0] of E.values()) for (const [s, t] of [[i0, j0], [j0, i0]]) {
    if (seen.has(s + '>' + t)) continue;
    const F = []; let a = s, b = t;
    for (let guard = 0; guard < 4 * E.size + 4; guard++) {
      seen.add(a + '>' + b); F.push(V[a]);
      const nb = G[b], k = nb.indexOf(a), c = nb[(k - 1 + nb.length) % nb.length];
      a = b; b = c; if (a === s && b === t) break;
    }
    const P = simplify(F);
    if (P.length >= 3 && signedArea(P) > .05) out.push(P);
  }
  return out;
}
function cross(a, b, c, d) {
  const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-12) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  return t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6 ? [t, u] : null;
}
