// @ts-nocheck
/* Placer un écart de mesure dans le mur choisi, ou taper l'épaisseur d'un mur commun, sans changer aucune mesure de pièce.
   Tout se calcule sur une copie : une réponse qui changerait une mesure, ferait se chevaucher deux pièces ou déplacerait
   l'écart ailleurs n'est pas proposée. Rien n'est écrit avant commit. Chargé avec le menu du plan. */
import { $, C, S, esc, inRoom, isPoly, mm, r3, roomIn, roomsOf, toU, uid, unit } from './state';
import { commit, put } from './save';
import { wallSide as coteOuv } from './openings';
import { netDims, netPts, shellOf, wallModel } from './thick';
import { segDist } from './geom';
import { WT, sideKind, sideWall, wallsOf } from './walls';
import { overlaps } from './overlap';
import { drawPlan, focusPlan } from './plan';
import { sheet } from './panels';
import { cleDe, ecartSur, ecartsDe } from './releve';
import { V } from './vars';
import { NET } from './plomb';

const COLS = ['levels', 'rooms', 'walls', 'openings', 'items', 'elec', 'plomb'], E = .004, MAXT = 1.2, MINT = .1; // au-delà, ou en deçà, ce n'est plus un mur de façade
const dot = (p, q) => p[0] * q[0] + p[1] * q[1];
const ep = s => s.w ? Math.max(+s.w.t || WT[s.w.k]?.t || .07, .02) : s.out ? s.o1 - s.o0 : s.fe ? wallModel(C.rooms[s.rid]?.lvl || S.lvl).T.ext : null;
const mil = s => [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2];

/** Exécute fn comme si le changement P était fait ; rien n'est gardé. */
export function avec(P, fn) {
  const av = {};
  for (const k of COLS) if (P[k]?.length) { av[k] = C[k]; C[k] = { ...C[k], ...Object.fromEntries(P[k].map(o => [o.id, o])) } }
  try { return fn() } finally { Object.assign(C, av) }
}
/** Ce que donne le mètre dans chaque pièce : largeur, profondeur, et la longueur de chaque pan de mur, l'un après l'autre. */
const mesures = lid => new Map(roomsOf(lid).filter(r => r.type !== 'exterieur').map(r => { const N = netPts(r); return [r.id, { ...netDims(r), c: N.map((p, i) => { const q = N[(i + 1) % N.length]; return [q[0] - p[0], q[1] - p[1]] }), o: r.okOver ? 0 : overlaps(r).length }] }));
const memes = (a, b) => Math.abs(a.w - b.w) < .0021 && Math.abs(a.d - b.d) < .0021 && a.c.length === b.c.length && a.c.some((_, k) => b.c.every((q, i) => { const p = a.c[(i + k) % a.c.length]; return Math.abs(p[0] - q[0]) < .0031 && Math.abs(p[1] - q[1]) < .0031 }));
/** Le changement garde-t-il toutes les mesures du niveau ? Renvoie le nombre d'écarts qui restent, ou null. */
export function garde(lid, P, m0 = mesures(lid)) {
  return avec(P, () => {
    if (wallModel(lid).failed) return null;
    for (const [id, n] of mesures(lid)) { const a = m0.get(id); if (!a || !memes(a, n) || n.o > a.o) return null }
    return ecartsDe(lid).length;
  });
}
const droite = r => r && r.type !== 'exterieur' && !isPoly(r) && !r.dans && !Object.values(C.rooms).some(q => q.dans === r.id);

/** Les pièces M glissent de D dans le sens m (m : [±1,0] ou [0,±1]) ; les murs laissés derrière elles prennent D de plus.
    Rend { rooms, walls, openings…, murs : [{ id, t, s }] } ou null si la maison ne s'y prête pas. */
export function glisser(lid, M, m, D, genre = null) {
  const i = Math.abs(m[0]) > .5 ? 0 : 1, sg = m[i], all = wallModel(lid).all, T = wallModel(lid).T, dans = s => s.rid && M.has(s.rid);
  if (shellOf(lid).length || Object.values(C.rooms).some(r => r.lvl === lid && !roomIn(r))) return null; // façades fixes, ou pièce cachée qui ne suivrait pas
  for (const id of M) if (!droite(C.rooms[id])) return null;
  const add = (p, d) => i ? [p[0], r3(p[1] + sg * d)] : [r3(p[0] + sg * d), p[1]], pos = p => p[i] * sg;
  // devant : la place doit être libre
  if (all.some(s => dans(s) && dot(s.m, m) > .99 && !s.out && !M.has(s.v?.rid))) return null;
  // derrière : les murs qui s'épaississent
  const CUT = all.filter(s => dans(s) && dot(s.m, m) < -.99 && (s.out || !M.has(s.v?.rid))), arr = new Map(), avant = new Map(), murs = new Map();
  if (!CUT.length || CUT.some(s => s.gap || !s.out && !s.v?.rid)) return null;
  const note = (map, id, d) => { if (map.has(id) && Math.abs(map.get(id) - d) > .0011) return false; map.set(id, d); return true };
  for (const s of CUT) {
    const t = s.out ? s.o1 - s.o0 : ep(s) ?? T.int, d = s.out ? D : r3((1 - s.d / t) * D); s.t0 = t; s.dl = d;
    if (r3(t + D) < .02 || t + D > MAXT + 1e-6) return null;
    if (!note(arr, s.rid, d) || !s.out && !note(avant, s.v.rid, d)) return null;
  }
  // la pièce d'en face recule d'autant : tout son côté doit donner sur ce mur
  for (const [id, d] of avant) if (Math.abs(d) > E / 4) { if (!droite(C.rooms[id]) || all.some(s => s.rid === id && dot(s.m, m) > .99 && (s.out || !CUT.some(c => c.v === s)))) return null }
  const rooms = [];
  const bouge = (r, av, ar) => { const k = i ? 'y' : 'x', l = i ? 'd' : 'w', lo = r[k] + (sg > 0 ? ar : -av), hi = r[k] + r[l] + (sg > 0 ? av : -ar); return { ...r, [k]: r3(lo), [l]: r3(hi - lo) } };
  for (const id of M) rooms.push(bouge(C.rooms[id], D, arr.get(id) ?? D));
  for (const [id, d] of avant) if (Math.abs(d) > E / 4) rooms.push(bouge(C.rooms[id], d, 0));
  if (rooms.some(r => r.w < .3 || r.d < .3)) return null;
  // murs : un seul tracé par morceau droit d'un tenant
  const W = new Map(), J = 1 - i;
  for (const s of CUT.filter(s => s.w)) {
    if (all.some(q => q.w === s.w && !CUT.includes(q) && !CUT.some(c => c.v === q))) return null; // il longe aussi une autre pièce
    W.set(s.w.id, { ...s.w, a: add(s.w.a, s.dl), b: add(s.w.b, s.dl), t: r3(s.t0 + D) }); murs.set(s.w.id, { id: s.w.id, t: r3(s.t0 + D), s });
  }
  const L = CUT.filter(s => !s.w).map(s => ({ s, a: Math.min(s.a[J], s.b[J]), b: Math.max(s.a[J], s.b[J]), c: s.a[i] })).sort((p, q) => p.c - q.c || p.a - q.a);
  for (let k = 0; k < L.length; k++) {
    const x = L[k]; while (L[k + 1] && Math.abs(L[k + 1].c - x.c) < E && Math.abs(L[k + 1].a - x.b) < E && L[k + 1].s.out === x.s.out && Math.abs(L[k + 1].s.t0 - x.s.t0) < 1e-4 && Math.abs(L[k + 1].s.dl - x.s.dl) < 1e-4) x.b = L[++k].b;
    const t = r3(x.s.t0 + D), P = v => add(i ? [r3(v), x.c] : [x.c, r3(v)], x.s.dl), id = uid('w');
    W.set(id, { id, lvl: lid, a: P(x.a), b: P(x.b), k: x.s.out ? 'porteur' : genre || (t >= .2 ? 'porteur' : 'cloison'), t }); murs.set(id, { id, t, s: x.s });
  }
  // ce que portent les pièces les suit
  const R = [...M].map(id => C.rooms[id]), bord = (r, dv) => pos(dv === sg > 0 ? [r.x + r.w, r.y + r.d] : [r.x, r.y]);
  const fixe = p => roomsOf(lid).some(r => !M.has(r.id) && r.type !== 'exterieur' && inRoom(r, p[0], p[1], E));
  /** Décalage d'un point : devant ou dedans, il suit ; derrière, il reste dans le mur ; sur un mur de côté partagé, il ne bouge pas. */
  const de = (p, angle = false) => {
    const r = R.find(q => inRoom(q, p[0], p[1], E)); if (!r) return 0;
    const lat = Math.min(Math.abs(p[J] - (i ? r.x : r.y)), Math.abs(p[J] - (i ? r.x + r.w : r.y + r.d))) < E;
    if (Math.abs(pos(p) - bord(r, true)) < E) return D; if (Math.abs(pos(p) - bord(r, false)) < E) return arr.get(r.id) ?? D;
    return lat && fixe(p) && !angle ? 0 : D;
  };
  for (const w of wallsOf(lid)) {
    if (W.has(w.id)) continue; const A = w.a, B = w.b;
    if (Math.abs(A[i] - B[i]) < E) { const c = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], d = de(c, true); if (!d || !R.some(q => inRoom(q, c[0], c[1], E))) continue;
      if (![A, B].every(p => R.some(q => inRoom(q, p[0], p[1], E)))) return null; W.set(w.id, { ...w, a: add(A, d), b: add(B, d) }); continue }
    const da = de(A), db = de(B); if (da || db) W.set(w.id, { ...w, a: add(A, da), b: add(B, db) });
  }
  const openings = [], items = [], bouger = (L, tol) => L.filter(x => x.lvl === lid).flatMap(x => { const r = R.find(q => inRoom(q, x.x, x.y, tol)); return r && !(roomsOf(lid).some(q => !M.has(q.id) && inRoom(q, x.x, x.y, 0))) ? [{ ...x, ...(i ? { y: r3(x.y + sg * D) } : { x: r3(x.x + sg * D) }) }] : [] });
  for (const o of Object.values(C.openings)) {
    if (o.lvl !== lid) continue; const p = [o.x, o.y]; let d = 0;
    if ((o.dir === 'h') === !!i) d = de(p, true);
    else { const r = R.find(q => coteOuv(o, q)); if (!r) continue; const q = rooms.find(x => x.id === r.id), w = (+o.w || .8) / 2, c = p[i], lo = i ? q.y : q.x, hi = lo + (i ? q.d : q.w); d = fixe(p) && c - w >= lo - .001 && c + w <= hi + .001 ? 0 : D }
    if (d) { const [x, y] = add(p, d); openings.push({ ...o, x, y }) }
  }
  for (const x of Object.values(C.items || {})) {
    if (x.lvl !== lid) continue;
    if (x.a) { const f = p => R.some(q => inRoom(q, p[0], p[1], E)) ? de(p) : 0, a = f(x.a), b = f(x.b); if (a || b) items.push({ ...x, a: add(x.a, a), b: add(x.b, b) }) } else items.push(...bouger([x], 0));
  }
  return { rooms, walls: [...W.values()], openings, items, elec: bouger(Object.values(C.elec || {}), .15), plomb: bouger(Object.values(C.plomb || {}), .15), murs: [...murs.values()] };
}
/** Ces pièces, et toutes celles qui les touchent dans le sens m. */
function suite(lid, ids, m) {
  const M = new Set(ids), all = wallModel(lid).all;
  for (let n = -1; n !== M.size;) { n = M.size; for (const s of all) if (M.has(s.rid) && !s.out && s.v?.rid && dot(s.m, m) > .99) M.add(s.v.rid) }
  return M;
}
const noms = L => { const N = [...new Set(L)]; return N.length > 1 ? N.slice(0, -1).join(', ') + ' et ' + N.at(-1) : N[0] };
const COTE = m => Math.abs(m[0]) > .5 ? m[0] > 0 ? 'de droite' : 'de gauche' : m[1] > 0 ? 'du bas' : 'du haut';
const DECROCHE = '<svg viewBox="0 0 36 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9H17V17H32"/></svg>';
/** Le mur `w` d'une façade `s` à l'épaisseur t, sans que sa face intérieure ni sa ligne bougent : l'épaisseur part toute vers l'extérieur.
    `cal` dit où est le milieu du mur par rapport à sa ligne (1, -1 : tout d'un côté ; 0 : centré) : il prend ici une valeur entre deux. */
const versDehors = (s, w, t) => { if (w.cal == null) return { ...w, t: r3(t) }; const d = [w.b[0] - w.a[0], w.b[1] - w.a[1]], z = Math.sign(d[0] * s.m[1] - d[1] * s.m[0]); return { ...w, t: r3(t), cal: Math.round(z * (1 + 2 * s.o0 / t) * 1e6) / 1e6 + 0 } };
/** Murs intérieurs tracés jusqu'à la face extérieure d'une façade qui change : leur bout reste sur cette face. F : [{ p (morceau de façade), d (ce que sa face avance) }]. */
const suivent = (lid, W, F) => wallsOf(lid).flatMap(w => {
  if (W.has(w.id) || wallModel(lid).onFac.has(w.id)) return []; let n = null;
  for (const [e, o] of [['a', 'b'], ['b', 'a']]) for (const { p, d } of F) {
    const q = w[e], v = [q[0] - w[o][0], q[1] - w[o][1]], l = Math.hypot(...v) || 1, k = dot(v, p.m) / l, x = [q[0] - p.a[0], q[1] - p.a[1]], c = dot(x, p.u);
    if (Math.abs(d) < 5e-4 || k < .3 || Math.abs(dot(x, p.m) - p.o1) > .012 || c < -.01 || c > dot([p.b[0] - p.a[0], p.b[1] - p.a[1]], p.u) + .01) continue;
    n = { ...(n || w), [e]: [r3(q[0] + v[0] / l * d / k), r3(q[1] + v[1] / l * d / k)] }; break;
  }
  return n ? [n] : [];
});
const avecSuite = P => ({ ...P, walls: [...P.walls, ...P.suite] });
/** Ces façades, toutes amenées à la même face extérieure `fin` : l'intérieur ne bouge pas, même si un mur a été tracé par sa face extérieure ou son milieu.
    Rend { walls, mur, L : [{ rid, t0, t }], suite (murs intérieurs qui suivent, si les cotes le permettent) }, ou null si l'une devient trop mince ou trop épaisse. */
function alignees(lid, G, fin) {
  const W = new Map(), L = [], F = []; let mur;
  for (const g of G) for (const p of [...g.L, ...g.bouts]) {
    const t = r3(fin - g.c - p.o0), t0 = r3(p.o1 - p.o0); if (t > MAXT || t < MINT && t < t0) return null;
    const w = p.w ? versDehors(p, p.w, t) : { id: uid('w'), lvl: lid, a: p.a.map(r3), b: p.b.map(r3), k: 'porteur', t };
    if (W.has(w.id) && Math.abs(W.get(w.id).t - t) > .0011) return null; W.set(w.id, w); F.push({ p, d: t - t0 }); if (p === g.p) { mur ||= w.id; L.push({ rid: g.rid, t0, t }) }
  }
  return { walls: [...W.values()], suite: suivent(lid, W, F), mur, L };
}
/** Ce que le changement P fait aux mesures des pièces, à dire avant de l'écrire : « Chambre » : largeur 300 → 290 cm. Vide si rien ne change. */
export function mesuresChangees(lid, P) {
  const m0 = mesures(lid), L = [];
  avec(P, () => { for (const [id, n] of mesures(lid)) { const a = m0.get(id); if (a) for (const [k, t] of [['w', 'largeur'], ['d', 'profondeur']]) if (Math.abs(a[k] - n[k]) > .0021) L.push(`« ${C.rooms[id].n} » : ${t} ${toU(a[k])} → ${mm(n[k])}`) } });
  return L.join(' ; ');
}
/** Réponses possibles à un écart : [{ k, n (nom), d (ce qui change), t (épaisseur obtenue), P (changement), mur }].
    Règle d'Oscar : un écart se règle par l'épaisseur des murs, jamais en changeant une cote intérieure. */
export function reponses(e) {
  const lid = e.lvl, E = ecartsDe(lid), n0 = E.length, m0 = mesures(lid), out = [], fin = e.g.fin + e.e;
  const ok = P => { const n = P && garde(lid, P, m0); if (n == null || n >= n0) return false; P.regle = n0 - n; P.reste = n; return true }, plus = P => P.regle > 1 ? ` · règle ${P.regle} écarts` : '';
  const facades = (k, G, n) => { const P0 = alignees(lid, G, k === 'mince' ? e.g.fin : fin), P = P0 && [avecSuite(P0), P0].find(ok); if (!P) return;
    out.push({ k, n, d: P.L.map(x => `${G.length > 1 ? `« ${C.rooms[x.rid].n} » ` : ''}${toU(x.t0)} → ${mm(x.t)}`).join(', ') + plus(P), t: P.L.length === 1 ? P.L[0].t : null, P, mur: P.mur, G, cm: [...new Set(P.L.map(x => `${toU(x.t0)} → ${toU(x.t)}`))].join(' et ') + ' ' + unit() }) };
  const de = G => `${G.length > 1 ? 'Les façades' : 'La façade'} de ${noms(G.map(g => `« ${C.rooms[g.rid].n} »`))}`;
  // épaissir : cette façade seule, ou avec toutes celles qui sont en retrait de la même
  const soeurs = E.map(q => q.g).filter((g, i) => g !== e.g && Math.abs(g.fin + E[i].e - fin) < .003 && [...e.s].some(x => x.rid === g.rid && Math.abs(x.c - g.c) < .003 && dot(x.u, g.u) > .999)).filter(g => cleDe(g) !== cleDe(e.g));
  if (soeurs.length) facades('toutes', [e.g, ...soeurs], `Les ${soeurs.length + 1} façades en retrait`);
  facades('facade', [e.g], de([e.g]));
  derriere(e, ok, out);
  // ou amincir ce qui dépasse, jusqu'à cette façade
  facades('mince', e.l, de(e.l));
  return out;
}
function derriere(e, ok, out) {
  const lid = e.lvl, m = e.m;
  if (Math.max(Math.abs(m[0]), Math.abs(m[1])) < .999) return;
  // un mur derrière la pièce : elle avance jusqu'à la façade, et le mur prend l'écart ; puis le mur d'après, jusqu'à la façade opposée
  const M = new Set([e.rid]), arr = m.map(v => -Math.round(v)), av = m.map(v => Math.round(v));
  for (let g = 0; g < 8; g++) {
    const all = wallModel(lid).all, D = all.filter(s => M.has(s.rid) && dot(s.m, m) < -.99 && (s.out || !M.has(s.v?.rid))); if (!D.length) break;
    const P = glisser(lid, new Set(M), av, e.e), V2 = D.filter(s => !s.out && s.v?.rid).map(s => C.rooms[s.v.rid]);
    if (P && ok(P)) { const F = D.every(s => s.out), T = [...new Set(P.murs.map(x => x.t))];
      out.push({ k: F ? 'opposee' : 'derriere', n: F ? `La façade ${COTE(arr)}` : g && M.size > 1 ? `Le mur entre ${noms(D.map(s => C.rooms[s.rid].n))} et ${noms(V2.map(r => r.n))}` : `Le mur avec ${noms(V2.map(r => r.n))}`, d: [...new Set(P.murs.map(x => `${toU(x.s.t0)} → ${mm(x.t)}`))].join(' et '), t: T.length === 1 ? T[0] : null, P, mur: P.murs[0].id, G: [e.g], cote: COTE(arr) }) }
    if (!V2.length || V2.some(r => !droite(r))) break; for (const r of V2) M.add(r.id);
  }
}
/** Nouvelle épaisseur d'un mur commun `v` (côté de pièce, ou mur tracé posé dessus) : le changement qui garde toutes les mesures et laisse
    le moins d'écarts, ou null si la maison ne s'y prête pas (maison d'avant, forme libre, place prise). */
export function epaissir(v, t) {
  const lid = v.lvl, all = wallModel(lid).all, L = Math.hypot(v.b[0] - v.a[0], v.b[1] - v.a[1]) || 1, u = [(v.b[0] - v.a[0]) / L, (v.b[1] - v.a[1]) / L];
  const S0 = all.filter(s => !s.out && s.rid && s.v?.rid && Math.abs(Math.abs(dot(s.u, u)) - 1) < .001 && (v.wid ? s.w?.id === v.wid : !s.w && segDist(mil(s), v.a, v.b) < .01)); if (!S0.length || roomsOf(lid).some(r => r.type !== 'exterieur' && r.rk == null)) return null;
  const m0 = mesures(lid), out = [], T0 = ep(S0[0]) ?? wallModel(lid).T.int, D = r3(t - T0); if (Math.abs(D) < 5e-4) return null;
  for (const m of [S0[0].n, S0[0].m]) {
    const av = m.map(x => Math.round(x)); if (Math.abs(dot(av, m)) < .999) continue;
    const de = S0.filter(s => dot(s.n, m) > .99), M = suite(lid, de.map(s => s.rid), m), P = glisser(lid, M, av, D, v.wid ? null : S0[0].fe ? 'porteur' : 'cloison');
    const x = P && P.murs.find(x => de.some(s => s.w ? s.w.id === x.id : segDist(mil(s), x.s.a, x.s.b) < .01)), n = x ? garde(lid, P, m0) : null; if (n == null) continue;
    out.push({ P, mur: x.id, n, c: M.size, plus: P.murs.length - 1 });
  }
  return out.sort((a, b) => a.n - b.n || a.plus - b.plus || a.c - b.c)[0] || null;
}
/** Nouvelle épaisseur d'une façade `v` (côté de pièce, ou mur tracé posé dessus) : sa face intérieure ne bouge pas, tout part vers l'extérieur,
    même si le mur a été tracé par son milieu ou sa face extérieure. Null si ce n'est pas possible. */
export function epaissirFacade(v, t, k = 'porteur') {
  const lid = v.lvl, u0 = [v.b[0] - v.a[0], v.b[1] - v.a[1]], S0 = wallModel(lid).all.filter(s => s.out && s.rid && (v.wid ? s.w?.id === v.wid : !s.w && Math.abs(s.u[0] * u0[1] - s.u[1] * u0[0]) < .01 && segDist(mil(s), v.a, v.b) < .01)); if (!S0.length) return null;
  const s = S0[0], w = s.w, m0 = mesures(lid), out = [];
  if (w) out.push({ walls: [versDehors(s, w, t)], mur: w.id });
  else for (const x of [sideWall(v, k, t), { id: uid('w'), lvl: lid, ...bouts(S0), k, t: r3(t) }]) out.push({ walls: [x], mur: x.id });
  for (const P of out) P.suite = suivent(lid, new Map(P.walls.map(x => [x.id, x])), S0.map(p => ({ p, d: t - (p.o1 - p.o0) })));
  return out.flatMap(P => [avecSuite(P), P]).find(P => garde(lid, P, m0) != null) || null;
}
const bouts = L => { const u = L[0].u, T = L.flatMap(s => [s.a, s.b]).sort((p, q) => dot(p, u) - dot(q, u)); return { a: T[0].map(r3), b: T.at(-1).map(r3) } };
/** Deux changements à la suite : pour un même élément, le second l'emporte. */
export const reunir = (P, Q) => { const N = { ...P }; for (const k of COLS) if (Q[k]?.length) N[k] = [...(P[k] || []).filter(x => !Q[k].some(y => y.id === x.id)), ...Q[k]]; return N };
/** Plusieurs murs à la même épaisseur : [{ w (mur tracé) ou side (côté de pièce), out }]. Les façades gardent toutes les mesures ; un mur commun prend sa place sur les pièces qu'il sépare. */
export function epaissirMurs(lid, L, t) {
  let P = {}; const plus = Q => { P = reunir(P, Q) };
  for (const q of L) plus(avec(P, () => { const w = q.w && C.walls[q.w.id], v = w ? { lvl: lid, a: w.a, b: w.b, wid: w.id } : q.side; return q.out && epaissirFacade(v, t) || { walls: [w ? { ...w, t: r3(t) } : sideWall(v, sideKind(v), t)] } }));
  return P;
}
export const ecrire = P => { for (const c of COLS) for (const o of P[c] || []) put(c, o) };
const prendre = id => { S.sel = S.selO = S.multi = null; S.selW = id; S.v = { k: 'wall', id } };
/** Écrit l'épaisseur tapée d'un mur commun. Renvoie faux si les mesures ne peuvent pas toutes être gardées : l'appelant fait alors comme avant. */
export function poserEpaisseur(v, t, choisir = true) {
  const F = v.out && epaissirFacade(v, t), x = F ? { P: F, mur: F.mur } : epaissir(v, t); if (!x) return false; if (choisir) prendre(x.mur);
  commit(`Mur à ${mm(t)} · les mesures des pièces ne changent pas`, () => ecrire(x.P), { label: 'Épaisseur du mur' }); return true;
}
/** Épaisseur du mur qu'une pièce partage avec sa voisine, tapée en l'ajoutant. */
export function poserMur(v, t) {
  if (poserEpaisseur(v, t, false)) return;
  const w = v.wid ? { ...C.walls[v.wid], t: r3(t) } : sideWall(v, 'cloison', t); const d = mesuresChangees(v.lvl, { walls: [w] }); commit(`Mur à ${mm(t)}${d ? ' · ' + d : ''}`, () => put('walls', w), { label: 'Épaisseur du mur' });
}

/* ---------- Dans le menu du plan ---------- */
let R = [], cle = '';
export function blocEcart(v, li) {
  const e = !S.ro && ecartSur(v);
  if (!e) {
    cle = ''; R = []; const z = !S.ro && ecartSur(v, true); if (!z) return '';
    return `<div class="fm-ec vu" role="group" aria-label="Décroché voulu"><p class="note">Décroché de ${esc(mm(z.e))} avec « ${esc(C.rooms[z.autre].n)} », noté comme voulu.</p>${li('data-ecr="revoir"', DECROCHE, 'Revoir ce décroché')}</div>`;
  }
  R = reponses(e); cle = cleDe(e); const o = C.rooms[e.autre], dessin = croquis(e, R), n0 = ecartsDe(e.lvl).length;
  const un = (i, k, r, nom, cm, bilan) => `<button type="button" class="fm-pr" data-ecr="${i}"${r ? ` title="${esc(`${r.n} : ${r.d}`)}"` : ''}><i class="fm-no" aria-hidden="true">${(r ? i : R.length) + 1}</i>${dessin(k, r)}<span><b>${esc(nom)}</b><small>${esc(cm)}</small><small class="bi">${esc(bilan)}</small></span></button>`;
  const bilan = P => P.reste ? `Il restera ${P.reste} écart${P.reste > 1 ? 's' : ''}` : n0 > 1 ? `Règle les ${n0} écarts` : 'Règle l\'écart';
  return `<div class="fm-ec" role="group" aria-label="Écart à placer"><b>${esc(mm(e.e))} à placer</b><p class="note">« ${esc(C.rooms[e.rid].n)} » s'arrête avant « ${esc(o.n)} ».${R.length ? ' Vos cotes intérieures ne changent pas.' : ' Aucun mur ne peut prendre cet écart sans changer une mesure. Vérifiez la mesure de ces deux pièces.'}</p>
    ${R.map((r, i) => un(i, r.k, r, titre(r), r.cm || r.d, bilan(r.P))).join('')}${un('non', 'voulu', null, 'Garder le décroché', 'C\'est voulu', 'Rien ne change')}</div>`;
}
/** Ce que fait une réponse, en deux ou trois mots. */
const titre = r => r.k === 'toutes' ? `Épaissir les ${r.G.length} façades` : r.k === 'derriere' ? `Épaissir ${r.n[0].toLowerCase()}${r.n.slice(1)}` : r.k === 'opposee' ? `Épaissir ${{ 'du haut': 'le haut', 'du bas': 'le bas', 'de gauche': 'la gauche', 'de droite': 'la droite' }[r.cote]}`
  : `${r.k === 'mince' ? 'Amincir' : 'Épaissir'} ${noms(r.G.map(g => `« ${C.rooms[g.rid].n} »`))}`;
/** Croquis d'une réponse : les pièces de cette suite de façades, dans le sens du plan, l'écart grossi pour qu'il se voie.
    Orange plein : ce qui s'ajoute au mur ; pointillé : ce qui s'en va. Rend (réponse, r) => svg, tous au même cadre. */
function croquis(e, L) {
  const T = 9, Z = 7, u = e.g.u, m = e.g.m, long = g => dot(g.B, u) - dot(g.A, u);
  const cites = new Set([e.g, e.h, ...e.l, ...L.flatMap(r => r.G)].map(cleDe)); let F = [...e.s].sort((p, q) => dot(p.A, u) - dot(q.A, u));
  const I = F.flatMap((g, i) => cites.has(cleDe(g)) ? [i] : []); F = F.slice(I[0], I.at(-1) + 1); if (F.length > 5) F = F.filter(g => cites.has(cleDe(g))).slice(0, 5); if (!F.includes(e.g)) F[0] = e.g;
  const tot = F.reduce((a, g) => a + long(g), 0), W = F.map(g => Math.max(18, long(g) / tot * 96)), X = []; W.reduce((x, w) => (X.push(x), x + w + T), 0);
  const milieux = L.filter(r => r.k === 'derriere'), D = 52 + milieux.length * 14, bout = X.at(-1) + W.at(-1) + T, z0 = F.map(g => Math.max(-Z, Math.min(12, (g.fin - e.g.fin) / e.e * Z)));
  const pt = (s, h) => [s * u[0] + h * m[0], s * u[1] + h * m[1]].map(v => Math.round(v * 10) / 10), trace = Q => Q.map((p, i) => (i ? 'L' : 'M') + p.join(' ')).join('');
  const rect = (s0, h0, s1, h1) => trace([pt(s0, h0), pt(s1, h0), pt(s1, h1), pt(s0, h1)]) + 'Z', c = F.indexOf(e.g), mur = j => -D * (j + 1) / (milieux.length + 1);
  const Q = [pt(-T, -D - T), pt(bout, 12)], x = Math.min(Q[0][0], Q[1][0]) - 2, y = Math.min(Q[0][1], Q[1][1]) - 2, vb = [x, y, Math.max(Q[0][0], Q[1][0]) + 2 - x, Math.max(Q[0][1], Q[1][1]) + 2 - y].map(v => Math.round(v * 10) / 10).join(' ');
  return (k, r) => {
    const touche = F.map(g => !!r && r.G.some(q => cleDe(q) === cleDe(g))), z = z0.map((v, i) => touche[i] ? k === 'mince' ? 0 : Z : v);
    // une façade va jusqu'au bout du mur qui la sépare de sa voisine, sauf si la voisine dépasse
    const bande = i => rect(z[i - 1] >= Math.max(z[i], z0[i]) ? X[i] : X[i] - T, z0[i], z[i + 1] >= Math.max(z[i], z0[i]) ? X[i] + W[i] : X[i] + W[i] + T, z[i]);
    const j = milieux.indexOf(r), fond = k === 'opposee' ? rect(X[c], -D, X[c] + W[c], -D + Z) : j >= 0 ? rect(X[c], mur(j) + T / 2, X[c] + W[c], mur(j) + T / 2 + Z) : '';
    const orange = fond || (k === 'voulu' || k === 'mince' ? '' : F.map((_, i) => touche[i] ? bande(i) : '').join(''));
    const ligne = k === 'voulu' ? trace(F.flatMap((_, i) => { const a = i && z[i - 1] >= z[i] ? X[i] : X[i] - T, b = i < F.length - 1 && z[i + 1] > z[i] ? X[i] + W[i] : X[i] + W[i] + T; return [pt(a, z[i]), pt(b, z[i])] })) : '';
    return `<svg class="fm-cr" viewBox="${vb}" aria-hidden="true"><path class="mu" d="${F.map((_, i) => rect(X[i] - T, -D - T, X[i] + W[i] + T, z[i])).join('')}"/><path class="pi" d="${F.map((_, i) => rect(X[i], -D, X[i] + W[i], z[i] - T)).join('')}"/><path class="mu" d="${milieux.map((_, q) => rect(X[c], mur(q) - T / 2, X[c] + W[c], mur(q) + T / 2)).join('')}"/>${orange ? `<path class="pl" d="${orange}"/>` : ''}${k === 'mince' ? `<path class="mo" d="${F.map((_, i) => touche[i] ? bande(i) : '').join('')}"/>` : ''}${ligne ? `<path class="li" d="${ligne}"/>` : ''}</svg>`;
  };
}
let montre = false;
function apercu(i) {
  const r = R[i]; if (!r) { finApercu(); return }
  montre = true; const v = S.v, w = S.selW, q = S.sel; S.v = { k: 'wall', id: r.mur }; S.selW = r.mur; try { avec(r.P, drawPlan) } finally { S.v = v; S.selW = w; S.sel = q }
  $('#plan').dataset.apercu = '1';
}
function finApercu() { if (!montre) return; montre = false; delete $('#plan').dataset.apercu; drawPlan() }
function choisir(i) {
  if (i === 'revoir') {
    const z = ecartSur(S.v, true); if (!z) return; const V2 = [z.rid, ...z.ids], N = V2.map(id => C.rooms[id]).filter(r => (r.ecok || []).some(q => V2.includes(q)));
    commit('Décroché à revoir', () => { for (const r of N) put('rooms', { ...r, ecok: r.ecok.filter(q => !V2.includes(q)) }) }); pastille(); return;
  }
  const e = ecartSur(S.v); if (!e || cleDe(e) !== cle) { sheet(); return } montre = false; delete $('#plan').dataset.apercu;
  if (i === 'non') { const r = C.rooms[e.rid]; commit('Décroché de façade noté', () => put('rooms', { ...r, ecok: [...new Set([...(r.ecok || []), ...e.ids])] })); pastille(); return }
  const r = R[i]; if (!r) return; prendre(r.mur);
  commit(`${r.t ? `${r.n} fait maintenant ${mm(r.t)}` : 'Façades alignées'} · vos mesures n'ont pas changé`, () => ecrire(r.P), { label: 'Écart placé' }); pastille();
}

/* ---------- « 3 écarts à placer », en haut du plan ---------- */
export function allerA(e) {
  if (e.lvl !== S.lvl) S.lvl = e.lvl; S.mode = 'plan'; S.tool = 'select'; S.sel = S.selO = S.selW = S.multi = null;
  if (e.w) prendre(e.w.id); else S.v = { k: 'side', lvl: e.lvl, a: e.a.map(r3), b: e.b.map(r3), out: 1, t: r3(e.o1 - e.o0), rids: [e.rid] };
  void import('./panels').then(p => { p.renderAll(); setTimeout(() => document.querySelector('#fmenu [data-ecr]')?.focus({ preventScroll: true }), 0) });
}
export function pastille() {
  let p = $('#ecp'); const L = S.mode === 'plan' && !S.phone && !S.ro && !S.roofEd && S.ready && ['select', 'draw', 'wall'].includes(S.tool) && !NET() && !V.wc ? ecartsDe(S.lvl) : [];
  if (!L.length) { p?.remove(); return }
  if (!p) { p = document.createElement('button'); p.id = 'ecp'; p.type = 'button'; p.title = 'Aller à l\'écart suivant'; p.onclick = () => { const Q = ecartsDe(S.lvl), c = ecartSur(S.v), i = c ? Q.findIndex(q => cleDe(q) === cleDe(c)) : -1; if (Q.length) allerA(Q[(i + 1) % Q.length]) }; $('#stage').append(p) }
  const t = `${L.length} écart${L.length > 1 ? 's' : ''} à placer`; if (p.firstChild?.textContent !== t) p.innerHTML = `<b>${t}</b> <small>Rien d'urgent : à régler quand le plan est fini</small>`;
}
export function brancher(E) {
  const ligne = e => e.target.closest?.('[data-ecr]');
  E.addEventListener('pointerover', e => { const b = ligne(e); if (b && e.pointerType === 'mouse') apercu(b.dataset.ecr); else if (!b) finApercu() });
  E.addEventListener('pointerleave', finApercu);
  E.addEventListener('focusin', e => { const b = ligne(e); if (b && b.matches(':focus-visible')) apercu(b.dataset.ecr) });
  E.addEventListener('focusout', e => { if (ligne(e)) finApercu() });
  E.addEventListener('click', e => { const b = ligne(e); if (b) { choisir(b.dataset.ecr); if (e.detail) focusPlan() } });
}
