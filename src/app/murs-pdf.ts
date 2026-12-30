// @ts-nocheck
/* Murs du plan imprimé, d'un seul tenant : les mêmes emprises qu'à l'écran (corps, walls.ts), réunies en une seule forme.
   Un contour unique autour de l'ensemble et des hachures continues : ni couture ni trait plus épais là où deux murs se rejoignent. */
import { corps } from './walls';
import { inPoly } from './geom';

const aire = q => q.reduce((a, p, i) => { const n = q[(i + 1) % q.length]; return a + p[0] * n[1] - n[0] * p[1] }, 0) / 2;
const sens = q => aire(q) < 0 ? [...q].reverse() : q;
const n4 = v => Math.round(v * 1e4) / 1e4 + 0;
const chemin = Q => Q.map(q => `M${q.map(p => p.map(n4).join(' ')).join('L')}Z`).join('');
const plein = o => (o.w || o.f?.w)?.k === 'porteur' || o.f && !o.f.w; // façade ou porteur : hachuré

/** Emprises d'un niveau : { H : murs hachurés (façades, porteurs), N : murs noirs (cloisons) }, en contours tournant tous dans le même sens. */
export function emprises(lid) {
  const H = [], N = [];
  for (const o of corps(lid)) {
    if (o.i?.qs) { (o.i.fe ? H : N).push(...o.i.qs); continue }
    const e = o.i ? o.t / 2 : 0; // cloison sans rang : son trait dépasse d'une demi-épaisseur, comme à l'écran
    (plein(o) ? H : N).push(e ? o.q.map((p, i) => { const s = i === 0 || i === 3 ? -e : e; return [p[0] + o.v[0] * s, p[1] + o.v[1] * s] }) : o.q);
  }
  const net = L => L.filter(q => Math.abs(aire(q)) > 1e-5).map(sens);
  return { H: net(H), N: net(N) };
}

/** Morceaux de bord de la réunion des contours : [[a, b]]. Ce qui passe dans un autre mur, ou le touche, n'en fait pas partie. */
export function bords(Q) {
  const E = Q.flatMap((q, i) => q.map((a, j) => { const b = q[(j + 1) % q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { i, a, b, l, u: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] } }).filter(e => e.l > 1e-4)), out = [];
  for (const e of E) {
    const T = [0, e.l], le = p => (p[0] - e.a[0]) * e.u[0] + (p[1] - e.a[1]) * e.u[1], de = p => (p[1] - e.a[1]) * e.u[0] - (p[0] - e.a[0]) * e.u[1];
    for (const f of E) if (f.i !== e.i) { const x = de(f.a), y = de(f.b); if (Math.abs(x) < .004) T.push(le(f.a)); if (Math.abs(y) < .004) T.push(le(f.b)); if (x * y < 0) { const k = x / (x - y); T.push(le(f.a) + (le(f.b) - le(f.a)) * k) } }
    const S = T.filter(t => t >= 0 && t <= e.l).sort((x, y) => x - y); let d = null;
    const at = t => [e.a[0] + e.u[0] * t, e.a[1] + e.u[1] * t];
    for (let i = 1; i < S.length; i++) {
      if (S[i] - S[i - 1] < 1e-5) continue;
      const m = at((S[i] + S[i - 1]) / 2), x = m[0] + e.u[1] * .003, y = m[1] - e.u[0] * .003; // 3 mm dehors
      if (Q.some((q, j) => j !== e.i && inPoly(q, x, y))) { if (d != null) out.push([at(d), at(S[i - 1])]); d = null } else d ??= S[i - 1];
    }
    if (d != null) out.push([at(d), e.b]);
  }
  return out;
}

/** Hachures à 45° de la réunion des contours, espacées de `pas` et alignées sur tout le dessin : [[a, b]]. */
export function hachures(Q, pas) {
  const out = [], D = pas * Math.SQRT2, S = Q.map(q => q.map(p => p[0] + p[1])); if (!Q.length) return out;
  const c1 = S.reduce((m, s) => Math.max(m, ...s), -1e9);
  for (let c = Math.ceil(S.reduce((m, s) => Math.min(m, ...s), 1e9) / D) * D; c < c1; c += D) {
    const I = [];
    Q.forEach((q, i) => { const X = []; q.forEach((p, j) => { const s = S[i][j], n = (j + 1) % q.length, t = S[i][n]; if (s <= c !== t <= c) X.push(p[0] + (q[n][0] - p[0]) * (c - s) / (t - s)) }); X.sort((a, b) => a - b); for (let j = 1; j < X.length; j += 2) I.push([X[j - 1], X[j]]) });
    I.sort((a, b) => a[0] - b[0]); let z = null;
    const fin = () => { if (z && z[1] - z[0] > 1e-3) out.push([[z[0], c - z[0]], [z[1], c - z[1]]]) };
    for (const [a, b] of I) if (z && a <= z[1] + .003) z[1] = Math.max(z[1], b); else { fin(); z = [a, b] }
    fin();
  }
  return out;
}
const traits = L => L.map(([a, b]) => `M${a.map(n4).join(' ')}L${b.map(n4).join(' ')}`).join('');

/** Murs hachurés de contours donnés (plan et légende) : fond blanc, hachures, contour. `q` : 1 mm du papier. */
export const murHachure = (Q, q, trait = .35) => Q.length ? `<path d="${chemin(Q)}" fill="#fff"/><path d="${traits(hachures(Q, 1.2 * q))}" fill="none" stroke="#000" stroke-width="${.13 * q}"/><path d="${traits(bords(Q))}" fill="none" stroke="#000" stroke-width="${trait * q}" stroke-linecap="square"/>` : '';
/** Tous les murs d'un niveau. */
export function mursPdf(lid, q) {
  const { H, N } = emprises(lid);
  return (N.length ? `<path d="${chemin(N)}" fill="#000" stroke="#000" stroke-width="${.1 * q}"/>` : '') + murHachure(H, q);
}
