// @ts-nocheck
/* Murs de la maquette 3D : les mêmes emprises que sur le plan (corps, walls.ts), réunies en un seul volume par niveau.
   On ne garde que les faces visibles de l'ensemble : un mur ne traverse plus son voisin et deux surfaces ne se superposent jamais.
   Géométrie seule, sans three.js (essais : tests/murs-3d.test.ts) ; maquette.ts en fait des objets. */
import { inPoly, orient, polyArea } from './geom';
import { opens } from './openings';
import { roomsOf } from './state';
import { netPts, opBand } from './thick';
import { corps } from './walls';

const E = 1e-6, PAS = .05; // PAS : maille qui sépare le dehors du dedans
/** Moitié d'un polygone convexe où f ≥ 0. */
function moitie(Q, f) {
  const o = [];
  Q.forEach((a, i) => { const b = Q[(i + 1) % Q.length], x = f(a), y = f(b); if (x >= 0) o.push(a); if (x >= 0 !== y >= 0) { const k = x / (x - y); o.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]) } });
  return o;
}
const cadre = q => { const X = q.map(p => p[0]), Y = q.map(p => p[1]); return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)] };
const dans = (P, p) => p[0] > P.b[0] && p[0] < P.b[2] && p[1] > P.b[1] && p[1] < P.b[3] && inPoly(P.q, p[0], p[1]);
/** Hauteurs de A que celles de B ne couvrent pas. */
const moins = (A, B) => B.reduce((L, [c, d]) => L.flatMap(([a, b]) => [[a, Math.min(b, c)], [Math.max(a, d), b]].filter(([x, y]) => y - x > .001)), A);

/** Emprises d'un mur du plan, comme à l'écran et dans le PDF. */
function contours(o) {
  if (o.i?.qs) return o.i.qs;
  const e = o.i ? o.t / 2 : 0; if (!e) return [o.q]; // cloison sans rang : son trait dépasse d'une demi-épaisseur
  return [o.q.map((p, i) => { const s = i === 0 || i === 3 ? -e : e; return [p[0] + o.v[0] * s, p[1] + o.v[1] * s] })];
}
/** Baies qui percent un mur : { t0, t1 } le long du mur, { b, h } en hauteur. */
function baies(o, L) {
  const d = Math.abs(o.v[1]) < E ? 'h' : Math.abs(o.v[0]) < E ? 'v' : null; if (!d) return [];
  return L.filter(x => x.o.dir === d).flatMap(({ o: op, p, T }) => {
    const y = (p[0] - o.A[0]) * o.n[0] + (p[1] - o.A[1]) * o.n[1], t = (p[0] - o.A[0]) * o.v[0] + (p[1] - o.A[1]) * o.v[1], w = +op.w || .8, b = +op.sill || 0;
    // dans son épaisseur ; une façade ou une cloison sans mur tracé garde aussi une baie posée un peu à côté de son trait
    if (!(o.lo < y + T / 2 - .004 && o.hi > y - T / 2 + .004) && (o.w || Math.abs((op.x - o.A[0]) * o.n[0] + (op.y - o.A[1]) * o.n[1]) >= .2)) return [];
    return t + w / 2 < o.x0 || t - w / 2 > o.x1 ? [] : [{ t0: t - w / 2, t1: t + w / 2, b, h: b + (+op.h || 2) }];
  });
}
/** Morceaux pleins d'un niveau : { q : contour, Z : hauteurs pleines, m : façade ou porteur, rid, o }. H : hauteur des murs, HF : celle des façades. */
function morceaux(lid, H, HF, h0) {
  const out = [], L = opens(lid).map(o => { const B = opBand(o), p = B ? B.o : o; return { o, p: [p.x, p.y], T: B ? B.T : .02 } });
  for (const o of corps(lid)) {
    const top = o.f ? HF : H, V = baies(o, L), le = p => (p[0] - o.A[0]) * o.v[0] + (p[1] - o.A[1]) * o.v[1], m = !!(o.f || o.i?.fe || o.w?.k === 'porteur'), rid = (o.f || o.i)?.rid || null;
    for (const c of contours(o)) {
      if (!(polyArea(c) > 1e-5)) continue;
      const S = c.map(le), x0 = Math.min(...S), x1 = Math.max(...S), X = [x0, ...V.flatMap(v => [v.t0, v.t1]).filter(t => t > x0 + .005 && t < x1 - .005).sort((a, b) => a - b), x1];
      const tranche = (a, b) => X.length < 3 ? c : moitie(moitie(c, p => le(p) - a), p => b - le(p)); let r = null; // r : dessus d'un seul tenant, au-dessus de plusieurs morceaux
      for (let i = 1; i < X.length; i++) {
        if (X[i] - X[i - 1] < E) continue; const mi = (X[i] + X[i - 1]) / 2;
        const q = tranche(X[i - 1], X[i]); if (q.length < 3 || polyArea(q) < 1e-5) continue;
        const Z = moins([[h0, top]], V.filter(v => mi > v.t0 && mi < v.t1).map(v => [v.b, v.h]));
        const P = { q: orient(q), b: cadre(q), Z, m, rid, top }; out.push(P);
        if (!(Z.at(-1)?.[1] > top - .001)) r = null; else { if (!r) r = { P, x: X[i - 1] }; r.P.haut = orient(tranche(r.x, X[i])) }
      }
    }
  }
  return out;
}
/** Le point est-il dehors ? On part du bord du terrain et on avance tant qu'aucun mur n'arrête (portes et fenêtres comptent comme des murs). */
function dehors(M) {
  const B = M.reduce((a, { b }) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])], [1e9, 1e9, -1e9, -1e9]);
  const pas = Math.max(PAS, Math.max(B[2] - B[0], B[3] - B[1]) / 1500), x0 = B[0] - 4 * pas, y0 = B[1] - 4 * pas, n = Math.ceil((B[2] - x0) / pas) + 4, m = Math.ceil((B[3] - y0) / pas) + 4, G = new Uint8Array(n * m);
  for (const P of M) for (let j = Math.floor((P.b[1] - y0) / pas); j <= (P.b[3] - y0) / pas; j++) for (let i = Math.floor((P.b[0] - x0) / pas); i <= (P.b[2] - x0) / pas; i++) if (dans(P, [x0 + (i + .5) * pas, y0 + (j + .5) * pas])) G[j * n + i] = 1;
  const F = [0]; G[0] = 2;
  while (F.length) { const c = F.pop(), i = c % n; for (const d of [i && c - 1, i < n - 1 && c + 1, c - n, c + n]) if (d > 0 && d < n * m && !G[d]) { G[d] = 2; F.push(d) } }
  return p => { const i = Math.floor((p[0] - x0) / pas), j = Math.floor((p[1] - y0) / pas); return i < 0 || j < 0 || i >= n || j >= m || G[j * n + i] === 2 };
}

/** Faces visibles des murs d'un niveau, entre les hauteurs h0 et H (HF pour les façades).
    V : faces verticales { a, b, z0, z1, fac (parement de façade), rid }, la matière à gauche de a → b ; T : dessus et dessous { q, z, up, rid }.
    S : seuils, l'emprise des baies ouvertes jusqu'au sol.
    `seul` : dessus découpés pour ne jamais se recouvrir (murs montrés en transparence). */
export function volume(lid, H, { HF = H, h0 = 0, seul = false } = {}) {
  const M = morceaux(lid, H, HF, h0), V = [], T = [], S = M.filter(P => !(P.Z[0]?.[0] < .001)).map(P => P.q); if (!M.length) return { V, T, S };
  const R = roomsOf(lid).filter(r => r.type !== 'exterieur').map(r => ({ rid: r.id, q: orient(netPts(r)) })).filter(r => r.q.length > 2).map(r => ({ ...r, b: cadre(r.q) })), ext = dehors(M);
  const cotes = P => P.q.map((a, i) => [a, P.q[(i + 1) % P.q.length]]);
  M.forEach((P, i) => {
    const pres = (L, b = P.b) => L.filter(Q => Q !== P && Q.b[0] < b[2] + .01 && Q.b[2] > b[0] - .01 && Q.b[1] < b[3] + .01 && Q.b[3] > b[1] - .01), N = pres(M), C = [...N, ...pres(R)].flatMap(cotes), avant = new Set(M.slice(0, i));
    for (const [a, b] of cotes(P)) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-4) continue; const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [u[1], -u[0]];
      const le = p => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1], de = p => (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1], at = (t, d = 0) => [a[0] + u[0] * t + n[0] * d, a[1] + u[1] * t + n[1] * d], X = [0, l];
      for (const [c, d] of C) { const x = de(c), y = de(d); if (Math.abs(x) < .004) X.push(le(c)); if (Math.abs(y) < .004) X.push(le(d)); if (x * y < 0) { const k = x / (x - y); X.push(le(c) + (le(d) - le(c)) * k) } }
      const S = X.filter(t => t >= 0 && t <= l).sort((x, y) => x - y); let f = null;
      const fin = t => { if (f) for (const [z0, z1] of f.Z) V.push({ a: at(f.t), b: at(t), z0, z1, fac: f.fac, rid: f.rid }); f = null };
      for (let j = 1; j < S.length; j++) {
        if (S[j] - S[j - 1] < 1e-5) continue; const t = (S[j] + S[j - 1]) / 2, o = at(t, .003), d = at(t, -.003);
        // caché par ce qu'il y a juste devant ; une face posée sur la même face d'un autre mur n'est gardée qu'une fois
        const Z = moins(P.Z, N.filter(Q => dans(Q, o) || avant.has(Q) && dans(Q, d)).flatMap(Q => Q.Z));
        if (!Z.length) { fin(S[j - 1]); continue }
        const loin = at(t, .08), r = R.find(r => dans(r, o) || dans(r, loin)), fac = !r && (P.m || N.some(Q => Q.m && dans(Q, d))) && !M.some(Q => dans(Q, o)) && ext(loin), k = JSON.stringify([Z, fac, r?.rid]);
        if (f?.k !== k) { fin(S[j - 1]); f = { k, t: S[j - 1], Z, fac, rid: r ? r.rid : P.rid } }
      }
      fin(l);
    }
    for (const [z0, z1] of P.Z) for (const [z, up] of [[z1, 1], [z0, 0]]) {
      const haut = up && z > P.top - .001; if (haut && !P.haut) continue; let L = [haut ? P.haut : P.q];
      // caché par un mur plein de part et d'autre de cette hauteur, ou même dessus déjà posé
      if (seul) for (const Q of haut ? pres(M, cadre(P.haut)) : N) if (Q.Z.some(([c, d]) => up ? c < z && d > z + .001 : c < z - .001 && d > z) || avant.has(Q) && Q.Z.some(s => Math.abs(s[up] - z) < .001)) L = L.flatMap(q => sans(q, Q.q));
      for (const q of L) T.push({ q, z, up: !!up, rid: P.rid });
    }
  });
  return { V, T, S };
}
/** Polygone convexe q moins le polygone convexe k, en morceaux convexes. */
function sans(q, k) {
  const out = []; let r = q;
  for (let i = 0; i < k.length && r.length > 2; i++) { const a = k[i], b = k[(i + 1) % k.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-5) continue; const g = p => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), h = moitie(r, p => -g(p)); if (h.length > 2 && polyArea(h) > 1e-6) out.push(h); r = moitie(r, g) }
  return r.length > 2 && polyArea(r) > 1e-6 ? out : [q];
}
