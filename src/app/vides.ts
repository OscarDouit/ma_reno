// @ts-nocheck
/* Espaces fermés par les murs tels qu'ils sont dessinés, avec leur épaisseur, même quand les lignes qui ont servi à les tracer ne se touchent pas.
   autoRooms (rooms.ts) en fait des pièces dans le même geste ; pour une maison déjà enregistrée, un bouton au milieu de l'espace crée la pièce. */
import { faces, inPoly, labelPt, polyArea, simplify, segDist } from './geom';
import { C, S, inRoom, r3, roomsOf } from './state';
import { corps } from './walls';

const JEU = .01; // deux murs à moins de 2 cm l'un de l'autre se touchent
/** Croisement de deux droites { p, v }, ou null. */
const croise = (a, b) => { const k = a.v[0] * b.v[1] - a.v[1] * b.v[0]; if (Math.abs(k) < .05) return null; const x = ((b.p[0] - a.p[0]) * b.v[1] - (b.p[1] - a.p[1]) * b.v[0]) / k; return [a.p[0] + a.v[0] * x, a.p[1] + a.v[1] * x] };
const memeDroite = (a, b) => Math.abs(a.v[0] * b.v[1] - a.v[1] * b.v[0]) < .01 && Math.abs((b.p[0] - a.p[0]) * a.v[1] - (b.p[1] - a.p[1]) * a.v[0]) < .006;

/** Contour de la pièce qui remplit le vide F : la ligne de chaque mur tracé ; derrière une façade, le bord de la pièce voisine (le mur devient commun). */
function contour(F, B) {
  let L = [];
  F.forEach((a, i) => {
    const b = F[(i + 1) % F.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .003) return;
    const v = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], M = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], W = []; let e = null;
    for (const c of B) {
      if (c.i || Math.abs(c.v[0] * v[1] - c.v[1] * v[0]) > .01) continue;
      const d = [M[0] - c.A[0], M[1] - c.A[1]], y = d[0] * c.n[0] + d[1] * c.n[1], x = d[0] * c.v[0] + d[1] * c.v[1], loin = x < c.x0 - .02 || x > c.x1 + .02; if (loin && (!c.w || x + l / 2 < c.x0 + .05 || x - l / 2 > c.x1 - .05)) continue;
      const hi = Math.abs(y - c.hi - JEU) < .005; if (!hi && (c.f || Math.abs(y - c.lo + JEU) > .005)) continue;
      if (c.w) W.push({ p: c.A, v, c, o: Math.abs(hi ? c.hi : c.lo) }); if (loin) continue;
      if (!e || c.f) e = c.f ? { p: [c.A[0] + c.n[0] * c.hi, c.A[1] + c.n[1] * c.hi], v, c } : { p: c.A, v, c };
    }
    // plusieurs murs alignés à l'œil, mais tracés sur des lignes différentes : la plus proche de la pièce passe dans l'épaisseur de tous, aucun mur ne s'ajoute derrière eux
    if (e?.c.w) e = W.reduce((x, y) => y.o < x.o - .001 ? y : x, W.find(x => x.c === e.c));
    L.push(e || { p: a, v, bout: 1 });
  });
  // le bout d'un mur ne compte que s'il relie deux faces parallèles ; un mur qui ne mène nulle part ne dessine pas la pièce
  for (let again = true; again;) {
    again = false; const n = L.length; if (n < 3) return null;
    for (let i = 0; i < n; i++) {
      const a = L[(i + n - 1) % n], c = L[i], b = L[(i + 1) % n];
      if (memeDroite(a, c) && !(c.bout && !a.bout)) { L.splice(i, 1); again = true; break }
      if (memeDroite(a, b) && a.v[0] * b.v[0] + a.v[1] * b.v[1] > 0) { L.splice(i, 1); again = true; break }
      if (c.bout && Math.abs(a.v[0] * b.v[1] - a.v[1] * b.v[0]) > .05) { L.splice(i, 1); again = true; break }
      if (memeDroite(a, b) && c.bout) { L.splice(i, 1); again = true; break }
    }
  }
  const P = [], S = L.map((e, i) => { const x = croise(L[(i + L.length - 1) % L.length], e); return x }); if (S.some(x => !x)) return null;
  const dedans = (f, q) => { const x = (q[0] - f.a[0]) * f.u[0] + (q[1] - f.a[1]) * f.u[1], l = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]); return [Math.max(0, Math.min(l, x)), x] };
  // deux façades qui se suivent : leurs bords se rejoignent directement quand ils se croisent
  const N = L.length, bord = f => ({ p: f.a, v: f.u }), pres = (f, q) => { const [x, r] = dedans(f, q); return Math.abs(x - r) < .01 };
  const J = L.map((e, i) => { const p = L[(i + N - 1) % N].c?.f, f = e.c?.f; if (!p || !f || p === f) return null; const x = croise(bord(p), bord(f)); return x && pres(p, x) && pres(f, x) ? x : null });
  L.forEach((e, i) => {
    const a = S[i], b = S[(i + 1) % N], f = e.c?.f, ja = J[i], jb = J[(i + 1) % N]; P.push(ja || a); if (!f) return;
    const [x0, r0] = dedans(f, ja || a), [x1, r1] = dedans(f, jb || b); if (Math.abs(x1 - x0) < .02) return;
    const at = (x, y) => [f.a[0] + f.u[0] * x + f.m[0] * y, f.a[1] + f.u[1] * x + f.m[1] * y];
    if (!ja) { if (Math.abs(x0 - r0) > .004) P.push(at(x0, f.o1)); P.push(at(x0, 0)) }
    if (!jb) { P.push(at(x1, 0)); if (Math.abs(x1 - r1) > .004) P.push(at(x1, f.o1)) }
  });
  const Q = P.map(p => p.map(r3)).filter((p, i, T) => { const q = T[(i + T.length - 1) % T.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > .004 });
  return Q.length < 3 ? null : { P: simplify(Q), ws: [...new Set(L.map(e => e.c?.w).filter(Boolean))] };
}
const vus = new WeakMap();
/** Espaces fermés du niveau qui ne sont pas encore des pièces : [{ P : contour de la pièce, ws : murs tracés autour, c : où écrire dedans }]. */
export function vides(lid) {
  const B = corps(lid); let out = vus.get(B); if (out) return out; vus.set(B, out = []);
  if (!B.some(c => c.w)) return out;
  const Q = B.map(c => { const [x, y] = [0, 1].map(i => c.q.reduce((a, p) => a + p[i], 0) / 4), D = [c.v, c.n]; return c.q.map(p => D.reduce((o, d) => { const k = Math.sign((p[0] - x) * d[0] + (p[1] - y) * d[1]) * JEU; return [o[0] + d[0] * k, o[1] + d[1] * k] }, p)) });
  const R = roomsOf(lid);
  for (const F of faces(Q.flatMap(q => q.map((p, i) => [p, q[(i + 1) % 4]])))) {
    const A = polyArea(F); if (A < .8) continue; const c = labelPt(F);
    if (Q.some(q => inPoly(q, c[0], c[1])) || R.some(r => inRoom(r, c[0], c[1]))) continue;
    const k = contour(F, B); if (!k || !k.ws.length || polyArea(k.P) < A * .95 || !inPoly(k.P, c[0], c[1])) continue;
    if (k.P.some((p, i) => k.P.some((q, j) => j > i && Math.hypot(p[0] - q[0], p[1] - q[1]) < .003))) continue;
    out.push({ ...k, c, A });
  }
  return out;
}
/** Boutons « Créer la pièce » au milieu des espaces fermés. */
export function videsSvg(u) {
  if (S.ro || S.tool !== 'select') return '';
  return vides(S.lvl).map(({ c }, i) => `<g data-ferme="${i}" role="button" tabindex="0" aria-label="Créer la pièce" transform="translate(${c[0]} ${c[1]})" style="cursor:pointer"><rect x="${-70 * u}" y="${-17 * u}" width="${140 * u}" height="${34 * u}" rx="${17 * u}" fill="var(--paper)" stroke="var(--acc)" stroke-width="${1.5 * u}"/><text text-anchor="middle" dominant-baseline="central" font-size="${13 * u}" font-weight="700" fill="var(--acc-t)">+ Créer la pièce</text></g>`).join('');
}
