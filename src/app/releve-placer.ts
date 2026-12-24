// @ts-nocheck
/* Placer un écart de mesure dans le mur choisi, ou taper l'épaisseur d'un mur commun, sans changer aucune mesure de pièce.
   Tout se calcule sur une copie : une réponse qui changerait une mesure, ferait se chevaucher deux pièces ou déplacerait
   l'écart ailleurs n'est pas proposée. Rien n'est écrit avant commit. Chargé avec le menu du plan. */
import { $, C, S, esc, inRoom, isPoly, mm, r3, roomIn, roomsOf, rpts, uid } from './state';
import { commit, put } from './save';
import { wallSide as coteOuv } from './openings';
import { netDims, shellOf, wallModel } from './thick';
import { polyArea, segDist } from './geom';
import { WT, sideWall, wallsOf } from './walls';
import { overlaps } from './overlap';
import { drawPlan, focusPlan } from './plan';
import { sheet } from './panels';
import { cleDe, ecartSur, ecartsDe } from './releve';
import { V } from './vars';
import { NET } from './plomb';

const E = .004, MAXT = .8;
const dot = (p, q) => p[0] * q[0] + p[1] * q[1];
const ep = s => s.w ? Math.max(+s.w.t || WT[s.w.k]?.t || .07, .02) : s.out ? s.o1 - s.o0 : null;
const mil = s => [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2];

/** Exécute fn comme si le changement P était fait ; rien n'est gardé. */
export function avec(P, fn) {
  const av = {};
  for (const k of ['rooms', 'walls', 'openings', 'items', 'elec', 'plomb']) if (P[k]?.length) { av[k] = C[k]; C[k] = { ...C[k], ...Object.fromEntries(P[k].map(o => [o.id, o])) } }
  try { return fn() } finally { Object.assign(C, av) }
}
const mesures = lid => new Map(roomsOf(lid).filter(r => r.type !== 'exterieur').map(r => [r.id, { ...netDims(r), s: polyArea(wallModel(lid).net[r.id] || rpts(r)), o: r.okOver ? 0 : overlaps(r).length }]));
/** Le changement garde-t-il toutes les mesures du niveau ? Renvoie le nombre d'écarts qui restent, ou null. */
function garde(lid, P, m0 = mesures(lid)) {
  return avec(P, () => {
    if (wallModel(lid).failed) return null;
    for (const [id, n] of mesures(lid)) { const a = m0.get(id); if (!a || Math.abs(a.w - n.w) > .0021 || Math.abs(a.d - n.d) > .0021 || Math.abs(a.s - n.s) > .03 || n.o > a.o) return null }
    return ecartsDe(lid).length;
  });
}
const droite = r => r && r.type !== 'exterieur' && !isPoly(r) && !r.dans && r.rk != null && !Object.values(C.rooms).some(q => q.dans === r.id);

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
export const MURS_SVG = {
  facade: '<svg viewBox="0 0 36 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 3V13H32V3" stroke-opacity=".45"/><path d="M4 18H32" stroke-width="6"/></svg>',
  derriere: '<svg viewBox="0 0 36 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21H32M4 2V21M32 2V21" stroke-opacity=".45"/><path d="M4 9H32" stroke-width="6"/></svg>',
  opposee: '<svg viewBox="0 0 36 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21H32M4 5V21M32 5V21M4 13H32" stroke-opacity=".45"/><path d="M4 5H32" stroke-width="6"/></svg>',
  voulu: '<svg viewBox="0 0 36 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9H17V17H32"/></svg>',
};
/** Réponses possibles à un écart : [{ k, n (nom), t (épaisseur obtenue), P (changement), mur }]. */
export function reponses(e) {
  const lid = e.lvl, m = e.m, n0 = ecartsDe(lid).length, m0 = mesures(lid), out = [], ok = P => { const n = P && garde(lid, P, m0); return n != null && n < n0 };
  // cette façade : elle est plus épaisse, vers l'extérieur
  const T1 = r3(e.o1 - e.o0 + e.e), w = T1 <= MAXT && (!e.w || Math.hypot(e.w.b[0] - e.w.a[0], e.w.b[1] - e.w.a[1]) < Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]) + .02) && sideWall({ lvl: lid, a: e.a.map(r3), b: e.b.map(r3), out: 1 }, e.w?.k || 'porteur', T1), P1 = w && (e.w ? w.id === e.w.id : !C.walls[w.id]) && { walls: [w] };
  if (w && ok(P1)) out.push({ k: 'facade', n: 'Cette façade', t: T1, P: P1, mur: w.id });
  if (Math.max(Math.abs(m[0]), Math.abs(m[1])) < .999) return out;
  // un mur derrière la pièce : elle avance jusqu'à la façade, et le mur prend l'écart ; puis le mur d'après, jusqu'à la façade opposée
  const M = new Set([e.rid]), arr = m.map(v => -Math.round(v)), av = m.map(v => Math.round(v));
  for (let g = 0; g < 8; g++) {
    const all = wallModel(lid).all, D = all.filter(s => M.has(s.rid) && dot(s.m, m) < -.99 && (s.out || !M.has(s.v?.rid))); if (!D.length) break;
    const P = glisser(lid, new Set(M), av, e.e), V2 = D.filter(s => !s.out && s.v?.rid).map(s => C.rooms[s.v.rid]);
    if (P && ok(P)) { const F = D.every(s => s.out), T = [...new Set(P.murs.map(x => x.t))];
      out.push({ k: F ? 'opposee' : 'derriere', n: F ? `La façade ${COTE(arr)}` : g && M.size > 1 ? `Le mur entre ${noms(D.map(s => C.rooms[s.rid].n))} et ${noms(V2.map(r => r.n))}` : `Le mur avec ${noms(V2.map(r => r.n))}`, t: T.length === 1 ? T[0] : null, P, mur: P.murs[0].id }) }
    if (!V2.length || V2.some(r => !droite(r))) break; for (const r of V2) M.add(r.id);
  }
  return out;
}
/** Nouvelle épaisseur d'un mur commun `v` (côté de pièce, ou mur tracé posé dessus) : le changement qui garde toutes les mesures et laisse
    le moins d'écarts, ou null si la maison ne s'y prête pas (maison d'avant, forme libre, place prise). */
export function epaissir(v, t) {
  const lid = v.lvl, all = wallModel(lid).all, L = Math.hypot(v.b[0] - v.a[0], v.b[1] - v.a[1]) || 1, u = [(v.b[0] - v.a[0]) / L, (v.b[1] - v.a[1]) / L];
  const S0 = all.filter(s => !s.out && s.rid && s.v?.rid && Math.abs(Math.abs(dot(s.u, u)) - 1) < .001 && (v.wid ? s.w?.id === v.wid : !s.w && segDist(mil(s), v.a, v.b) < .01)); if (!S0.length || roomsOf(lid).some(r => r.type !== 'exterieur' && r.rk == null)) return null;
  const m0 = mesures(lid), out = [], T0 = ep(S0[0]) ?? wallModel(lid).T.int, D = r3(t - T0); if (Math.abs(D) < 5e-4) return null;
  for (const m of [S0[0].n, S0[0].m]) {
    const av = m.map(x => Math.round(x)); if (Math.abs(dot(av, m)) < .999) continue;
    const de = S0.filter(s => dot(s.n, m) > .99), M = suite(lid, de.map(s => s.rid), m), P = glisser(lid, M, av, D, v.wid ? null : 'cloison');
    const x = P && P.murs.find(x => de.some(s => s.w ? s.w.id === x.id : segDist(mil(s), x.s.a, x.s.b) < .01)), n = x ? garde(lid, P, m0) : null; if (n == null) continue;
    out.push({ P, mur: x.id, n, c: M.size, plus: P.murs.length - 1 });
  }
  return out.sort((a, b) => a.n - b.n || a.plus - b.plus || a.c - b.c)[0] || null;
}
const COLS = ['rooms', 'walls', 'openings', 'items', 'elec', 'plomb'];
const ecrire = P => { for (const c of COLS) for (const o of P[c] || []) put(c, o) };
const prendre = id => { S.sel = S.selO = S.multi = null; S.selW = id; S.v = { k: 'wall', id } };
/** Écrit l'épaisseur tapée d'un mur commun. Renvoie faux si les mesures ne peuvent pas toutes être gardées : l'appelant fait alors comme avant. */
export function poserEpaisseur(v, t, choisir = true) {
  const x = epaissir(v, t); if (!x) return false; if (choisir) prendre(x.mur);
  commit(`Mur à ${mm(t)} · les mesures des pièces ne changent pas`, () => ecrire(x.P), { label: 'Épaisseur du mur' }); return true;
}
/** Épaisseur du mur qu'une pièce partage avec sa voisine, tapée en l'ajoutant. */
export function poserMur(v, t) {
  if (poserEpaisseur(v, t, false)) return;
  const w = v.wid ? { ...C.walls[v.wid], t: r3(t) } : sideWall(v, 'cloison', t); commit(`Mur à ${mm(t)}`, () => put('walls', w), { label: 'Épaisseur du mur' });
}

/* ---------- Dans le menu du plan ---------- */
let R = [], cle = '';
export function blocEcart(v, li) {
  const e = !S.ro && ecartSur(v); if (!e) { cle = ''; R = []; return '' }
  R = reponses(e); cle = cleDe(e); const o = C.rooms[e.autre];
  return `<div class="fm-ec" role="group" aria-label="Écart à placer"><b>${esc(mm(e.e))} à placer</b><p class="note">« ${esc(C.rooms[e.rid].n)} » s'arrête ${esc(mm(e.e))} avant « ${esc(o.n)} ». Quel mur est plus épais ? Vos mesures ne changent pas.</p>${R.map((r, i) => li(`data-ecr="${i}"`, MURS_SVG[r.k], `${esc(r.n)}${r.t ? ` <small>${esc(mm(r.t))}</small>` : ''}`)).join('')}${li('data-ecr="non"', MURS_SVG.voulu, 'Aucun, la façade a un décroché')}</div>`;
}
let montre = false;
function apercu(i) {
  const r = R[i]; if (!r) { finApercu(); return }
  montre = true; const v = S.v, w = S.selW; S.v = { k: 'wall', id: r.mur }; S.selW = r.mur; try { avec(r.P, drawPlan) } finally { S.v = v; S.selW = w }
  $('#plan').dataset.apercu = '1';
}
function finApercu() { if (!montre) return; montre = false; delete $('#plan').dataset.apercu; drawPlan() }
function choisir(i) {
  const e = ecartSur(S.v); if (!e || cleDe(e) !== cle) { sheet(); return } montre = false; delete $('#plan').dataset.apercu;
  if (i === 'non') { const r = C.rooms[e.rid]; commit('Décroché de façade noté', () => put('rooms', { ...r, ecok: [...new Set([...(r.ecok || []), ...e.ids])] })); pastille(); return }
  const r = R[i]; if (!r) return; prendre(r.mur);
  commit(`${r.t ? `${r.n} fait maintenant ${mm(r.t)}` : 'Écart placé'} · vos mesures n'ont pas changé`, () => ecrire(r.P), { label: 'Écart placé' }); pastille();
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
  const t = `${L.length} écart${L.length > 1 ? 's' : ''} à placer`; if (p.textContent !== t) p.textContent = t;
}
export function brancher(E) {
  const ligne = e => e.target.closest?.('[data-ecr]');
  E.addEventListener('pointerover', e => { const b = ligne(e); if (b && e.pointerType === 'mouse') apercu(b.dataset.ecr); else if (!b) finApercu() });
  E.addEventListener('pointerleave', finApercu);
  E.addEventListener('focusin', e => { const b = ligne(e); if (b && b.matches(':focus-visible')) apercu(b.dataset.ecr) });
  E.addEventListener('focusout', e => { if (ligne(e)) finApercu() });
  E.addEventListener('click', e => { const b = ligne(e); if (b) { choisir(b.dataset.ecr); if (e.detail) focusPlan() } });
}
