// @ts-nocheck
/* Mur choisi sur le plan : ses cotes (intérieure, épaisseur des voisins, totale), les croix de ses angles, et les accroches de ses bouts quand on
   l'allonge. Chargé avec le menu du plan ou au premier mur choisi, pas au démarrage : walls.ts et select.ts y accèdent par V.cotes. */
import { C, S, r3 } from './state';
import { murVu } from './thick';
import { V } from './vars';
import './mur-ote';
import { cm, contourCote, corps, sommets, wSnap, wStep, wallsOf, wlen, WT } from './walls';

const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < .002, gs = (v, st) => r3(Math.round(v / st) * st);
/** Cotes d'un mur choisi (mur tracé ou côté de pièce), lues sur les murs dessinés, le long de lui depuis son premier bout :
    dedans : [de, à] entre les murs voisins ; total : murs compris ; bouts : par bout, le mur voisin { de, a, cote, angle } ou null.
    Peu importe lequel des deux murs remplit l'angle à l'écran. */
export function cotesDuMur(v, lid = v.lvl, ws = undefined) {
  const w = v.id && C.walls[v.id], q = w ? murVu(v, 0, ws).q : contourCote(v, lid), A = [(q[0][0] + q[3][0]) / 2, (q[0][1] + q[3][1]) / 2], B = [(q[1][0] + q[2][0]) / 2, (q[1][1] + q[2][1]) / 2], L = wlen({ a: A, b: B });
  const u = L > .001 ? [(B[0] - A[0]) / L, (B[1] - A[1]) / L] : [1, 0], n = [-u[1], u[0]], h = Math.abs((q[0][0] - A[0]) * n[0] + (q[0][1] - A[1]) * n[1]), lui = s => w ? (s.w || s.f?.w)?.id === v.id : s.f ? !s.f.w && near(s.f.a, v.a) && near(s.f.b, v.b) : s.i && near(s.i.a, v.a) && near(s.i.b, v.b);
  // ce que chaque mur voisin occupe juste à côté du nôtre, d'un côté puis de l'autre
  const M = corps(lid, ws).filter(s => !lui(s) && Math.abs(s.v[0] * u[0] + s.v[1] * u[1]) < .9).map(s => s.q.map(p => [(p[0] - A[0]) * u[0] + (p[1] - A[1]) * u[1], (p[0] - A[0]) * n[0] + (p[1] - A[1]) * n[1]]));
  const coupe = y => M.flatMap(Q => { const X = []; Q.forEach((p, i) => { const e = Q[(i + 1) % Q.length], a = p[1] - y, b = e[1] - y; if (a > 0 !== b > 0) X.push(p[0] + (e[0] - p[0]) * a / (a - b)) }); return X.length > 1 ? [[Math.min(...X), Math.max(...X)]] : [] }), K = [1, -1].map(c => [c, coupe(c * (h + .012))]);
  const bout = k => { // k : 1 au second bout, -1 au premier ; on compte vers le dehors du mur
    const E = k > 0 ? L : 0, V2 = K.map(([c, I]) => { const T = I.map(([x, y]) => k > 0 ? [x, y] : [-y, -x]).filter(([x, y]) => x < E * k + .02 && y > E * k - .02 && x > E * k - L + .02); return T.length ? { c, de: Math.min(...T.map(t => t[0])), a: Math.max(...T.map(t => t[1])) } : null }), [x, y] = V2, r = x && y ? x.de <= y.de ? x : y : x || y;
    if (!r || x && y && Math.min(x.de, y.de) > E * k - .02) return null; // arrivé contre un mur qui continue des deux côtés : il s'arrête là
    return { de: r.de * k, a: r.a * k, cote: r.c, angle: !(x && y) };
  };
  const a = bout(-1), b = bout(1);
  return { A, u, n, h, L, bouts: [a, b], dedans: [a ? a.de : 0, b ? b.de : L], total: [Math.min(0, a ? a.a : 0), Math.max(L, b ? b.a : L)] };
}
/** Longueurs d'un mur choisi : entre les murs voisins, et murs compris. */
export const longueurs = (v, lid = v.lvl) => { const { dedans: d, total: t } = cotesDuMur(v, lid); return { dedans: r3(d[1] - d[0]), total: r3(t[1] - t[0]) } };
/** Un mur choisi montre sa cote intérieure et l'épaisseur des murs voisins du côté où ils partent, sa cote totale de l'autre, et une croix dans chaque angle. */
function cotesSvg(c, u) {
  const P = (x, y) => [c.A[0] + c.u[0] * x + c.n[0] * y, c.A[1] + c.u[1] * x + c.n[1] * y], ang = Math.atan2(c.u[1], c.u[0]) * 180 / Math.PI, inv = ang > 90.01 || ang < -89.99, up = inv ? ang + 180 : ang, f = inv ? -1 : 1;
  const T = 'var(--acc-t)', trait = (p, q, e = 1.4) => `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="${T}" stroke-width="${e * u}"/>`;
  const texte = (x, y, s, nom, k = 0) => { const p = P(x, y); return `<text data-cmur="${nom}" transform="translate(${p[0]} ${p[1]}) rotate(${up})" dy="${(s * f > 0 ? 16 : -7) * u}" text-anchor="${k ? k * f > 0 ? 'start' : 'end' : 'middle'}" font-size="${13 * u}" font-weight="800" fill="${T}" stroke="var(--paper)" stroke-width="${4 * u}" paint-order="stroke">` };
  const regle = (x, y, o, s, nom, k = 0) => { const t = 5 * u, d = Math.abs(o) + 5 * u, petit = k && y - x < 46 * u; return trait(P(x, o), P(y, o)) + [x, y].map(z => trait(P(z, s * (c.h + 3 * u)), P(z, s * d), 1) + trait(P(z - t, o - t), P(z + t, o + t), 2)).join('') + (petit ? texte(k > 0 ? y + 8 * u : x - 8 * u, o, s, nom, k) : texte((x + y) / 2, o, s, nom)) + `${cm(y - x)}</text>` };
  const [a, b] = c.bouts, V3 = [a, b].filter(Boolean); if (!V3.length) return `<g pointer-events="none">${texte(c.L / 2, -f * c.h, -f, 'total')}${cm(c.L)}</text></g>`;
  const s = V3[0].cote, o = s * (c.h + 20 * u); let r = '<g pointer-events="none">';
  for (const e of V3) if (e.angle) r += trait(P(e.de, -c.h), P(e.a, c.h), 2) + trait(P(e.de, c.h), P(e.a, -c.h), 2);
  r += regle(c.dedans[0], c.dedans[1], o, s, 'dedans') + (a ? regle(a.a, a.de, o, s, 'mur', -1) : '') + (b ? regle(b.de, b.a, o, s, 'mur', 1) : '') + regle(c.total[0], c.total[1], -o, -s, 'total');
  return r + '</g>';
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
  const n = [-v[1], v[0]], T = +w.t || .07, k0 = (-v0[1] * d.dec[0] + v0[0] * d.dec[1]), t = dx * v[0] + dy * v[1], at = (x, y = 0) => [r3(fx + v[0] * x + n[0] * y), r3(fy + v[1] * x + n[1] * y)];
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

V.cotes = { longueurs, bout: boutAt, svg: (v, lid, u, ws) => cotesSvg(cotesDuMur(v, lid, ws), u) };
