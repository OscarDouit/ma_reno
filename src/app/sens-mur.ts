// @ts-nocheck
/* Changer l'épaisseur d'un mur, ou de plusieurs, en choisissant de quel côté elle part. Par défaut vers l'extérieur : la face intérieure
   ne bouge pas, même si le mur a été tracé par son autre face et même s'il ne ferme pas encore de pièce. Chargé avec le menu du plan. */
import { C, S, mm, r3 } from './state';
import { commit } from './save';
import { murVu, wallModel } from './thick';
import { WT, sideKind, sideWall, wallSide, wallsOf } from './walls';
import { devenus, multi, mursChoisis } from './select';
import { avec, ecrire, epaissir, epaissirFacade, garde, mesuresChangees, reunir } from './releve-placer';
import { logo } from './logos';
import { V } from './vars';

const dot = (p, q) => p[0] * q[0] + p[1] * q[1], sub = (p, q) => [p[0] - q[0], p[1] - q[1]], dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const ep = w => +w.t || WT[w.k]?.t || .07;
/** Sens du mur (u) et sa droite (n) : le décalage de son épaisseur se compte le long de n. */
const axes = w => { const l = dist(w.a, w.b) || 1, u = [(w.b[0] - w.a[0]) / l, (w.b[1] - w.a[1]) / l]; return { u, n: [-u[1], u[0]], l } };
const centre = (w, n) => w.cal != null ? w.cal * ep(w) / 2 : dot(murVu(w).sh, n);

/** De quel côté de `w` est l'extérieur : 1 (le long de n), -1, ou 0 si rien ne le dit. Une pièce le dit d'abord, puis les murs qui
    tournent à ses bouts (l'intérieur est du côté où ils s'en vont), enfin le côté choisi au tracé. */
export function dehors(w) {
  const { n } = axes(w), m = wallModel(w.lvl), f = m.all.find(s => s.out && s.w?.id === w.id); if (f) return Math.sign(dot(f.m, n));
  if (w.cal == null) { const c = centre(w, n); if (Math.abs(c) > 1e-3) return Math.sign(c) }
  const M = [...wallsOf(w.lvl).map(x => ({ id: x.id, a: x.a, b: x.b, t: ep(x) })), ...m.fac.filter(s => !s.w).map((s, i) => ({ id: 'f' + i, a: s.a, b: s.b, t: s.o1 - s.o0 }))], vus = new Set([w.id]), Q = [{ a: w.a, b: w.b, t: ep(w) }];
  let v = 0;
  while (Q.length && !v) {
    const x = Q.shift();
    for (const e of [x.a, x.b]) for (const y of M) {
      if (vus.has(y.id)) continue; const [p, q] = dist(y.a, e) < dist(y.b, e) ? [y.a, y.b] : [y.b, y.a];
      if (dist(p, e) > Math.max(x.t, y.t) + .02) continue; const d = sub(q, p), k = dot(d, n) / (Math.hypot(...d) || 1);
      if (Math.abs(k) > .1) v -= Math.sign(k); else { vus.add(y.id); Q.push(y) } // dans le prolongement : on regarde plus loin
    }
  }
  return Math.sign(v) || Math.sign(w.cal || 0);
}
/** Les bouts posés sur une face qui bouge la suivent, sinon l'angle ou le raccord s'ouvrirait. F : [{ o (où était la face), d (ce qu'elle avance) }], le long de n. */
function suivent(w, F) {
  const { u, n, l } = axes(w), colle = p => dist(p, w.a) < .01 || dist(p, w.b) < .01, m = wallModel(w.lvl);
  return wallsOf(w.lvl).flatMap(x => {
    if (x.id === w.id || m.onFac.has(x.id) || colle(x.a) || colle(x.b)) return []; let r = null;
    for (const [e, z] of [['a', 'b'], ['b', 'a']]) {
      const q = x[e], L = dist(q, x[z]) || 1, v = [(q[0] - x[z][0]) / L, (q[1] - x[z][1]) / L], k = dot(v, n), c = dot(sub(q, w.a), u), o = dot(sub(q, w.a), n), f = F.find(f => Math.abs(f.d) > 5e-4 && Math.abs(f.o - o) < .012);
      if (f && Math.abs(k) > .3 && c > -ep(x) - .02 && c < l + ep(x) + .02) r = { ...(r || x), [e]: [r3(q[0] + v[0] * f.d / k), r3(q[1] + v[1] * f.d / k)] };
    }
    return r ? [r] : [];
  });
}
/** Le mur `w` à l'épaisseur `t` : 'ext' garde sa face intérieure, 'int' sa face extérieure, 'deux' son milieu. Son trait ne bouge pas. */
function bouger(w, t, sens) {
  const { n } = axes(w), t0 = ep(w), c = centre(w, n), z = dehors(w), s = sens === 'deux' ? 0 : (z || 1) * (sens === 'int' ? -1 : 1), c1 = c + s * (t - t0) / 2;
  const P = { walls: [{ ...w, t: r3(t), ...(w.cal == null && Math.abs(c1) < 1e-4 ? {} : { cal: Math.round(2e6 * c1 / t) / 1e6 + 0 }) }] };
  const F = [1, -1].map(k => ({ o: c + k * t0 / 2, d: c1 + k * t / 2 - c - k * t0 / 2 })), suite = suivent(w, F);
  return suite.length && avec(P, () => garde(w.lvl, { walls: suite }) != null) ? { walls: [...P.walls, ...suite] } : P;
}
/** Tous ces murs (`w` : mur tracé, `side` : côté de pièce) à l'épaisseur `t`. Entre deux pièces, la maison se décale et les mesures restent.
    Rend { P (changement), ids (murs obtenus, dans l'ordre) }. */
export function epaissirVers(lid, L, t, sens = 'ext') {
  let P = {}; const ids = [];
  for (const q of L) {
    const [Q, id] = avec(P, () => {
      const w = q.w && C.walls[q.w.id], v = w ? wallSide(w) : q.side;
      if (v && !v.out) { const x = epaissir(v, t); if (x) return [x.P, x.mur]; const y = w ? { ...w, t: r3(t) } : sideWall(v, sideKind(v), t); return [{ walls: [y] }, y.id] }
      if (v && sens === 'ext') { const F = epaissirFacade(v, t, sideKind(v)); if (F) return [F, F.mur] }
      const x = w || sideWall(v, sideKind(v), v.t); return [avec({ walls: [x] }, () => bouger(x, t, sens)), x.id];
    });
    P = reunir(P, Q); ids.push(id);
  }
  return { P, ids };
}

/* ---------- Le choix, dans le menu du plan ---------- */
const NOMS = { ext: "vers l'extérieur", deux: 'des deux côtés', int: "vers l'intérieur" };
let choix = { cle: '', v: '' }, fait = null; // fait : le dernier changement, à refaire dans l'autre sens si on le demande
/** Les murs choisis, seuls ou à plusieurs : [{ w } ou { side }]. */
function choisis() {
  const v = S.v; if (v.k === 'wall') return C.walls[v.id] ? [{ w: C.walls[v.id] }] : []; if (v.k === 'side') return [{ side: v }];
  return v.k === 'multi' && multi() ? mursChoisis(S.multi).map(x => x.side ? { side: x.side, id: x.id } : { w: x }) : [];
}
const cleDe = L => L.map(q => q.w ? q.w.id : `${q.side.a};${q.side.b}`).sort().join('|');
const mitoyen = q => { const v = q.w ? wallSide(q.w) : q.side; return !!v && !v.out };
/** Un mur seul dont rien ne dit où est l'extérieur : on nomme les deux côtés d'après le plan. */
const perdu = L => L.length === 1 && L[0].w && !dehors(L[0].w) ? axes(L[0].w).n : null;
const sensDe = L => choix.v && choix.cle === cleDe(L) ? choix.v : perdu(L) ? 'deux' : 'ext';
const vers = n => Math.abs(n[0]) > Math.abs(n[1]) ? n[0] > 0 ? ['droite', 'vers la droite'] : ['gauche', 'vers la gauche'] : n[1] > 0 ? ['bas', 'vers le bas du plan'] : ['haut', 'vers le haut du plan'];
const maj = t => t[0].toUpperCase() + t.slice(1);
export function blocSens(li, plier) {
  const L = S.ro ? [] : choisis(); if (!L.length || L.every(mitoyen)) return '';
  const n = perdu(L), s = sensDe(L), X = n ? [['ext', ...vers(n)], ['deux', 'centrer', NOMS.deux], ['int', ...vers([-n[0], -n[1]])]]
    : [['ext', 'versDehors', NOMS.ext, 'La cote intérieure ne change pas'], ['deux', 'centrer', NOMS.deux, 'Moitié dedans, moitié dehors'], ['int', 'versDedans', NOMS.int, 'La cote intérieure change']];
  const c = X.find(x => x[0] === s);
  return plier('sensmur', logo(c[1]), `Épaissir ${c[2]}`, X.map(([k, d, t, p]) => li(`data-wsens="${k}"`, logo(d), maj(t) + (p ? `<small>${p}</small>` : ''), k === s)).join(''));
}
const COLS = ['rooms', 'walls', 'openings', 'items', 'elec', 'plomb'], pareil = P => COLS.every(k => (P[k] || []).every(o => JSON.stringify(C[k]?.[o.id]) === JSON.stringify(o)));
/** Épaisseur tapée pour les murs choisis. */
export function epaissirChoix(t) { const L = choisis(); if (L.length) ecrireVers(L, t, sensDe(L), null) }
V.epaissir = epaissirChoix; // déjà chargé : appliqué tout de suite au mur choisi, avant qu'on en choisisse un autre
function ecrireVers(L, t, sens, base) {
  const lid = S.v.lvl || L[0].w?.lvl || S.lvl, seul = S.v.k !== 'multi', nom = perdu(L) ? sens === 'deux' ? NOMS.deux : vers(axes(L[0].w).n.map(k => sens === 'int' ? -k : k))[1] : NOMS[sens];
  const avant = L.map(q => q.w ? ep(q.w) : q.side.t), calc = () => epaissirVers(lid, L, t, sens), { P: Q, ids } = base ? avec(base, calc) : calc(), P = base ? reunir(base, Q) : Q;
  // l'état d'avant : un mur né de ce changement y existait déjà, à son ancienne épaisseur
  const B = base || Object.fromEntries(COLS.map(k => [k, (P[k] || []).map(o => C[k]?.[o.id] || { ...o, t: r3(avant[Math.max(0, ids.indexOf(o.id))]) })]));
  const d = mesuresChangees(lid, P), libre = L.every(q => q.w && !wallSide(q.w)), tous = L.every(mitoyen);
  if (seul) { S.sel = null; S.selW = ids[0]; S.v = { k: 'wall', id: ids[0] } } else devenus(L.map((q, i) => [ids[i], q.id]));
  commit(`${L.length > 1 ? `${L.length} murs` : 'Mur'} à ${mm(t)}${tous || !libre && sens === 'ext' ? '' : ' · ' + nom}${d ? ' · ' + d : libre ? '' : ' · les mesures des pièces ne changent pas'}`, () => ecrire(P), { label: L.length > 1 ? 'Épaisseur des murs' : 'Épaisseur du mur' });
  choix = { cle: cleDe(choisis()), v: sens }; fait = { cle: choix.cle, base: B, P, t, plus: avant.every(x => t > x - 1e-4) };
}
/** Choisir le sens : le mur qu'on vient d'épaissir est refait dans ce sens. Sinon (rien de tapé, ou mur aminci) il sert au prochain changement :
    un mur parti du mauvais côté se remet ainsi en place, aminci vers l'intérieur puis épaissi vers l'extérieur. */
export function choisirSens(sens) {
  const L = choisis(); if (!L.length || S.ro) return; const c = cleDe(L);
  if (sens !== sensDe(L) && fait?.plus && fait.cle === c && pareil(fait.P) && L.every(q => q.w)) { ecrireVers(avec(fait.base, () => L.map(q => ({ w: C.walls[q.w.id] }))), fait.t, sens, fait.base); return }
  choix = { cle: c, v: sens };
}
