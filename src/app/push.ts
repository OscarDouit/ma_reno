// @ts-nocheck
/* Une mesure tapée pousse la suite de la maison (audit passe 6, T1).
   La largeur change par la droite, la profondeur par le bas. Les pièces collées de ce côté se décalent, et celles qui les
   suivent aussi ; leurs propres mesures ne changent jamais. Un espace libre se remplit d'abord : la pièce suivante n'est
   poussée que de ce qui dépasse. Une pièce qu'une autre retient reste à sa place : le vide qui s'ouvre est annoncé.
   Suivent dans la même annulation : murs tracés, portes, fenêtres, poutres, escaliers, prises, appareils et façades. */
import { C, roomsOf, axSides, inRoom, isPoly, mm, r3, uid } from './state';
import { followOpens } from './follow';
import { commit, put } from './save';
import { coexist, overlaps } from './overlap';
import { wallSide } from './openings';
import { inPoly, simplify } from './geom';
import { drawPlan } from './plan';
import { sheet } from './panels';
import { fitNet, netDims } from './thick';
import { base, lodgedSide, nested, reshape } from './forme';
import { moveSide, wallsOf } from './walls';
import { toast } from './save';

const E = .02;
const sum = (o, i, s) => (i ? { ...o, y: r3(o.y + s) } : { ...o, x: r3(o.x + s) });
const add = (p, i, s) => (i ? [p[0], r3(p[1] + s)] : [r3(p[0] + s), p[1]]);

/** Ce qui change quand la mesure k ('w' ou 'd') de la pièce rectangulaire r passe à v. Rien n'est écrit. */
export function pushPlan(r0, k, v) {
  // coins coupés et pièces logées (T5) : on raisonne sur le rectangle de la pièce, sa forme lui est rendue à la fin
  const B = isPoly(r0) ? base(r0) : null, r = B ? { ...r0, x: B.x, y: B.y, w: B.w, d: B.d, poly: null } : r0, kids = B ? B.N : [], kid = new Set(kids.map((q) => q.id));
  const i = k === 'w' ? 0 : 1, dir = i ? 'h' : 'v', d = r3(v - r[k]), r1 = { ...r, [k]: v }, edge = r3((i ? r.y : r.x) + r[k]);
  const lo = i ? r.x : r.y, hi = lo + (i ? r.w : r.d), D = Math.abs(d), up = d > 0;
  const full = (q) => { const b = isPoly(q) && nested(q).length ? base(q) : null; return b ? { ...q, x: b.x, y: b.y, w: b.w, d: b.d, poly: null } : q; };
  const all = Object.values(C.rooms).filter((q) => q.lvl === r.lvl && q.id !== r.id && !kid.has(q.id)).map(full);
  // une pièce logée contre le mur qui bouge le suit, avec ce qu'elle porte
  const go = kids.filter((q) => Math.abs((i ? q.y + q.d : q.x + q.w) - edge) < E);
  // un placard gardé dans une pièce suit la pièce qui le contient
  const host = (q) => q.dans && all.find((p) => p.id === q.dans && !isPoly(p)) || q.okOver && [r, ...all].find((p) => p !== q && !p.okOver && p.x <= q.x + E && p.y <= q.y + E && p.x + p.w >= q.x + q.w - E && p.y + p.d >= q.y + q.d - E);
  const R = all.filter((q) => !host(q));
  const cache = new Map(), sd = (q, n) => { const c = q.id + n; if (!cache.has(c)) cache.set(c, axSides(q).filter((s) => s.dir === dir && s.n === n)); return cache.get(c); };
  /** Écart entre p et la pièce q qui la suit, ou null si elles ne sont pas face à face. */
  const gap = (p, q) => { let g = null; for (const f of sd(p, -1)) for (const s of sd(q, 1)) if (Math.min(f.a1, s.a1) - Math.max(f.a0, s.a0) > E) { const x = s.line - f.line; if (x > -E && (g == null || x < g)) g = Math.max(0, x); } return g; };
  const M = {}; // décalage de chaque pièce, sans signe
  if (up) {
    const Q = [[r, D]];
    for (let n = 0; Q.length && n < 5000; n++) {
      const [p, a] = Q.shift(); if (p !== r && M[p.id] !== a) continue;
      for (const q of R) { if (q === p || !coexist(p, q)) continue; const g = gap(p, q); if (g == null) continue; const need = r3(a - g); if (need > (M[q.id] || 0) + 5e-4) { M[q.id] = need; Q.push([q, need]); } }
    }
  } else if (D) {
    const Q = [r];
    while (Q.length) { const p = Q.shift(); for (const q of R) if (!M[q.id] && coexist(p, q)) { const g = gap(p, q); if (g != null && g < E) { M[q.id] = D; Q.push(q); } } }
    for (let ch = true, n = 0; ch && n < 500; n++) {
      ch = false;
      for (const q of R) if (M[q.id]) for (const p of [r, ...R]) {
        if (p === q || !coexist(p, q)) continue; const g = gap(p, q); if (g == null) continue;
        const lim = r3(g + (p === r ? D : M[p.id] || 0)); if (lim < M[q.id] - 5e-4) { M[q.id] = lim; ch = true; }
      }
    }
  }
  for (const q of all) { const h = host(q); if (h && M[h.id]) M[q.id] = M[h.id]; }
  const sg = up ? 1 : -1, moved = all.filter((q) => M[q.id] > 5e-4), still = [r, ...all].filter((q) => !(M[q.id] > 5e-4));
  const onEdge = (c, t, tol = E) => Math.abs(c - edge) < tol && t > lo - E && t < hi + E;
  /** Décalage (signé) de ce qui est posé en (x, y). */
  const at = (x, y) => {
    if (onEdge(i ? y : x, i ? x : y) || go.some((q) => inRoom(q, x, y, E))) return d;
    const m = moved.filter((q) => inRoom(q, x, y, E)); if (!m.length || still.some((q) => inRoom(q, x, y, E))) return 0;
    return sg * Math.min(...m.map((q) => M[q.id]));
  };
  /** Trait perpendiculaire au décalage, coupé aux angles des pièces : [{ a, b, s }]. */
  const cut = (a, b, f = at) => {
    const j = 1 - i, t0 = a[j], t1 = b[j], T = new Set([t0, t1]);
    for (const q of [r, ...all]) for (const n of [1, -1]) for (const s of sd(q, n)) if (Math.abs(s.line - a[i]) < E) for (const t of [s.a0, s.a1]) if ((t - t0) * (t - t1) < -1e-4) T.add(t);
    const L = [...T].sort((x, y) => (t1 > t0 ? x - y : y - x)), P = (t) => (i ? [t, a[1]] : [a[0], t]), out = [];
    for (let n = 0; n + 1 < L.length; n++) { const A = P(L[n]), B = P(L[n + 1]), s = f((A[0] + B[0]) / 2, (A[1] + B[1]) / 2), z = out[out.length - 1]; if (z && Math.abs(z.s - s) < 5e-4) z.b = B; else out.push({ a: A, b: B, s }); }
    return out;
  };
  const perp = (a, b) => Math.abs(a[i] - b[i]) < .002;
  const K1 = kids.map((q) => (go.includes(q) ? sum(q, i, d) : q)), fin = B ? reshape(r0, r1, K1, B.coins) : r1;
  const out = { r1: fin || r1, bad: !fin, moved, M, rooms: [fin || r1, ...K1.filter((q) => !kids.includes(q)), ...moved.map((q) => sum(C.rooms[q.id] || q, i, sg * M[q.id]))], walls: [], openings: [], items: [], elec: [], plomb: [], shell: null, apart: [] };
  if (!D) return out;
  const L = (c) => Object.values(C[c] || {}).filter((o) => o.lvl === r.lvl);
  for (const w of L('walls')) {
    if (perp(w.a, w.b)) {
      const P = cut(w.a, w.b); if (P.every((p) => !p.s)) continue;
      const big = P.reduce((a, p) => (Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]) > Math.hypot(a.b[0] - a.a[0], a.b[1] - a.a[1]) ? p : a));
      for (const p of P) out.walls.push({ ...w, id: p === big ? w.id : uid('w'), a: add(p.a, i, p.s), b: add(p.b, i, p.s) });
    } else { const a = at(...w.a), b = at(...w.b); if (a || b) out.walls.push({ ...w, a: add(w.a, i, a), b: add(w.b, i, b) }); }
  }
  const own = new Map(followOpens(r, r1).ops.map((o) => [o.id, o]));
  for (const o of L('openings')) {
    const c = i ? o.y : o.x, t = i ? o.x : o.y, ow = (+o.w || .8) / 2; let s = 0;
    if (o.dir === dir) s = onEdge(c, t, .2) ? d : at(o.x, o.y);
    else {
      s = at(o.x, o.y); if (Math.abs(c - edge) < E) s = 0; // dans l'angle : ce n'est pas le mur qui bouge
      // mur commun avec une pièce qui ne bouge pas : l'ouverture y reste tant qu'elle donne encore des deux côtés
      const q = !s && moved.find((z) => wallSide(o, z)); if (q) { const z = wallSide(o, q), m = sg * M[q.id]; if (c - ow < z.a0 + m - .001 || c + ow > z.a1 + m + .001) s = m; }
    }
    if (s) out.openings.push(sum(o, i, s)); else if (o.dir !== dir && own.has(o.id)) out.openings.push(own.get(o.id));
  }
  for (const x of L('items')) {
    if (x.a) { const P = perp(x.a, x.b) ? at((x.a[0] + x.b[0]) / 2, (x.a[1] + x.b[1]) / 2) : null, a = P ?? at(...x.a), b = P ?? at(...x.b); if (a || b) out.items.push({ ...x, a: add(x.a, i, a), b: add(x.b, i, b) }); }
    else { const s = at(x.x, x.y); if (s) out.items.push(sum(x, i, s)); }
  }
  for (const c of ['elec', 'plomb']) for (const x of L(c)) { const p = i ? x.y : x.x, s = p <= edge && onEdge(p, i ? x.x : x.y, .15) ? d : at(x.x, x.y); if (s) out[c].push(sum(x, i, s)); }
  // façades enregistrées du niveau : les morceaux posés sur une pièce qui bouge la suivent, un décroché apparaît au besoin
  const SH = C.levels[r.lvl]?.shell;
  if (Array.isArray(SH) && SH.length) {
    let ch = false;
    const N = SH.map((P) => {
      const f = (x, y) => {
        const s = at(x, y); if (s || !up) return s;
        const c = i ? y : x, t = i ? x : y; if (!inPoly(P, i ? x : x - .05, i ? y - .05 : y)) return 0;
        // de l'espace vide séparait la pièce de la façade : elle n'est poussée que de ce qui dépasse
        let m = 0; for (const q of [r, ...moved]) for (const z of sd(q, -1)) if (t > z.a0 && t < z.a1 && c - z.line > -E) m = Math.max(m, (q === r ? D : M[q.id]) - Math.max(0, c - z.line));
        return r3(m);
      };
      const O = [];
      for (let n = 0; n < P.length; n++) {
        const a = P[n], b = P[(n + 1) % P.length];
        if (perp(a, b)) for (const p of cut(a, b, f)) { if (p.s) ch = true; O.push(add(p.a, i, p.s), add(p.b, i, p.s)); }
        else if (Math.abs(a[1 - i] - b[1 - i]) > .002) O.push(a, b); // pan coupé : laissé tel quel
      }
      return simplify(O);
    });
    if (ch && N.every((P) => P.length >= 3)) out.shell = N;
  }
  // pièces collées avant, séparées après
  const w = (q) => (q === r ? D : M[q.id] || 0);
  for (const p of [r, ...R]) for (const q of R) if (p !== q && coexist(p, q) && gap(p, q) < E && gap(p, q) != null && sg * (w(q) - w(p)) > .004) out.apart.push([p.n, q.n]);
  return out;
}

/** À appeler dans un commit : écrit tout. */
export function putPush(P) {
  for (const c of ['rooms', 'walls', 'openings', 'items', 'elec', 'plomb']) for (const o of P[c]) put(c, o);
  if (P.shell) put('levels', { ...C.levels[P.r1.lvl], shell: P.shell });
}
/** Ce qu'il faut dire : qui s'est décalé, et où un vide s'est ouvert. */
export function pushTxt({ moved: L, M, apart: A }) {
  const n = L.length, s = n === 1 ? ` · ${L[0].n} se décale de ${mm(M[L[0].id])}, ses mesures ne changent pas` : n ? ` · ${n} pièces se décalent, leurs mesures ne changent pas` : '';
  return s + (A.length ? ` · un vide s'ouvre entre ${A[0][0]} et ${A[0][1]}` : '');
}
/** Même chose, v étant la mesure entre les murs, celle qu'on lit et qu'on tape (T2) ; pushPlan compte d'un côté de pièce à l'autre. */
export function pushNet(r, k, v) {
  const S0 = lodgedSide(r, k, v); if (S0) { const m = moveSide(S0.v, S0.off); return { ...m, r1: r, moved: [], M: {}, apart: [], elec: [], plomb: [], bad: m.err }; }
  let t = r3(r[k] + v - netDims(r)[k]), P;
  const now = (c, L) => L.map((q) => P[c].find((z) => z.id === q.id) || q);
  for (let n = 0; n < 3; n++) { P = pushPlan(r, k, t); const e = r3(v - netDims(P.r1, now('rooms', roomsOf(r.lvl)), now('walls', wallsOf(r.lvl)))[k]); if (!e) break; t = r3(t + e); }
  return P;
}
const no = (P) => { toast(typeof P.bad === 'string' ? P.bad : 'Pas assez de place : un coin coupé ou une pièce logée dedans ne tiendrait plus.', false); drawPlan(); sheet(); };
/** La mesure k de la pièce r, entre ses murs, vaut maintenant v. */
export function push(r, k, v) {
  // des murs tracés sur des lignes différentes : le côté entier part avec ses murs, comme pour une cote posée, et seulement si aucune autre cote ne change
  if (isPoly(r) && !base(r)) { void import('./etirer').then((m) => m.mesurePiece(r, k, v)).catch(() => { toast('Mesure non enregistrée : vérifiez la connexion, puis retapez-la', false); sheet(); }); return; }
  const P = pushNet(r, k, v); if (P.bad) { no(P); return; } commit('Pièce modifiée' + pushTxt(P), () => putPush(P), { label: 'Pièce modifiée' }); }
/** Mesure tapée juste après le tracé (T7) : le côté collé à une voisine reste en place, la pièce grandit de l'autre côté. */
export function fit(r, k, v) {
  const i = k === 'w' ? 0 : 1, dir = i ? 'h' : 'v', s0 = i ? r.y : r.x, lo = i ? r.x : r.y, hi = lo + (i ? r.w : r.d);
  const glued = (line, n) => Object.values(C.rooms).some((q) => q.lvl === r.lvl && q.id !== r.id && coexist(q, r) && axSides(q).some((s) => s.dir === dir && s.n === n && Math.abs(s.line - line) < E && Math.min(s.a1, hi) - Math.max(s.a0, lo) > E));
  if (!r.dans && glued(s0 + r[k], 1) && !glued(s0, -1)) {
    const at = (a) => ({ ...r, [k]: a, [i ? 'y' : 'x']: r3(s0 + r[k] - a) }), n = i ? fitNet(null, v, (a, b) => at(b)) : fitNet(v, null, at);
    if (!overlaps(n).length) { commit('', () => put('rooms', n), { label: 'Pièce redimensionnée' }); return; }
  }
  const P = pushNet(r, k, v), t = pushTxt(P); if (P.bad) { no(P); return; } commit(t && 'Pièce redimensionnée' + t, () => putPush(P), { label: 'Pièce redimensionnée' });
}
