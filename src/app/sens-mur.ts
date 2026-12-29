// @ts-nocheck
/* Changer l'épaisseur d'un mur, ou de plusieurs. Dès qu'une épaisseur est tapée, les façons de faire s'affichent, numérotées comme pour un écart
   ou une cote (demande d'Oscar, 25 décembre) : rien n'est écrit avant le choix. La première garde les cotes intérieures, même si le mur a été
   tracé par son autre face et même s'il ne ferme pas encore de pièce. Chargé avec le menu du plan. */
import { $, C, S, esc, mm, r3, roomsOf } from './state';
import { commit } from './save';
import { murVu, netDims, netPts, wallModel } from './thick';
import { WT, corps, sideKind, sideWall, wallSide, wallsOf } from './walls';
import { devenus, multi, mursChoisis } from './select';
import { avec, ecrire, epaissir, epaissirFacade, garde, mesuresChangees, reunir } from './releve-placer';
import { etat } from './etirer';
import { Z, drawPlan, focusPlan, held } from './plan';
import { V } from './vars';

const dot = (p, q) => p[0] * q[0] + p[1] * q[1], sub = (p, q) => [p[0] - q[0], p[1] - q[1]], dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const ep = w => +w.t || WT[w.k]?.t || .07;
/** Sens du mur (u) et sa droite (n) : le décalage de son épaisseur se compte le long de n. */
const axes = w => { const l = dist(w.a, w.b) || 1, u = [(w.b[0] - w.a[0]) / l, (w.b[1] - w.a[1]) / l]; return { u, n: [-u[1], u[0]], l } };
const centre = (w, n) => { if (w.cal != null) return w.cal * ep(w) / 2; const s = wallModel(w.lvl).all.find(s => !s.out && s.w?.id === w.id && s.d != null); return s ? dot(s.m, n) * (ep(w) / 2 - s.d) : dot(murVu(w).sh, n) }; // entre deux pièces : s.d est la part prise sur la pièce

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
/** Le mur `w` à l'épaisseur `t` : 'ext' garde sa face intérieure, 'int' sa face extérieure, 'deux' son milieu. Entre deux pièces : 'plus' ou 'moins',
    le côté qui bouge le long de n, ou 'mi', son milieu. Son trait ne bouge pas. */
function bouger(w, t, sens) {
  const { n } = axes(w), t0 = ep(w), c = centre(w, n), z = dehors(w), s = sens === 'plus' ? 1 : sens === 'moins' ? -1 : sens === 'deux' || sens === 'mi' ? 0 : (z || 1) * (sens === 'int' ? -1 : 1), c1 = c + s * (t - t0) / 2;
  const P = { walls: [{ ...w, t: r3(t), ...(w.cal == null && Math.abs(c) + Math.abs(c1) < 1e-4 ? {} : { cal: Math.round(2e6 * c1 / t) / 1e6 + 0 }) }] };
  const F = [1, -1].map(k => ({ o: c + k * t0 / 2, d: c1 + k * t / 2 - c - k * t0 / 2 })), suite = suivent(w, F);
  return suite.length && avec(P, () => garde(w.lvl, { walls: suite }) != null) ? { walls: [...P.walls, ...suite] } : P;
}
/** Tous ces murs (`w` : mur tracé, `side` : côté de pièce) à l'épaisseur `t`. Entre deux pièces, la maison se décale et les mesures restent,
    sauf si le sens dit quelle pièce change.
    Rend { P (changement), ids (murs obtenus, dans l'ordre) }. */
export function epaissirVers(lid, L, t, sens = 'ext') {
  let P = {}; const ids = [];
  for (const q of L) {
    const [Q, id] = avec(P, () => {
      const w = q.w && C.walls[q.w.id], v = w ? wallSide(w) : q.side;
      if (v && !v.out && !['plus', 'moins', 'mi'].includes(sens)) { const x = epaissir(v, t); if (x) return [x.P, x.mur]; const y = w ? { ...w, t: r3(t) } : sideWall(v, sideKind(v), t); return [{ walls: [y] }, y.id] }
      if (v && sens === 'ext') { const F = epaissirFacade(v, t, sideKind(v)); if (F) return [F, F.mur] }
      const x = w || sideWall(v, sideKind(v), v.t); return [avec({ walls: [x] }, () => bouger(x, t, sens)), x.id];
    });
    P = reunir(P, Q); ids.push(id);
  }
  return { P, ids };
}

/* ---------- Les propositions, dans le menu du plan ---------- */
let Q = null, montre = false; // Q : la question en cours { cle, d (état du plan), t, L (réponses), svg }
/** Les murs choisis, seuls ou à plusieurs : [{ w } ou { side }]. */
function choisis() {
  const v = S.v; if (v.k === 'wall') return C.walls[v.id] ? [{ w: C.walls[v.id] }] : []; if (v.k === 'side') return [{ side: v }];
  return v.k === 'multi' && multi() ? mursChoisis(S.multi).map(x => x.side ? { side: x.side, id: x.id } : { w: x }) : [];
}
const cleDe = L => L.map(q => q.w ? q.w.id : `${q.side.a};${q.side.b}`).sort().join('|'), epDe = q => q.w ? ep(q.w) : q.side.t;
const mitoyen = q => { const v = q.w ? wallSide(q.w) : q.side; return !!v && !v.out };
const COTE = n => Math.abs(n[0]) > Math.abs(n[1]) ? n[0] > 0 ? ['vers la droite', 'à droite'] : ['vers la gauche', 'à gauche'] : n[1] > 0 ? ['vers le bas du plan', 'en bas'] : ['vers le haut du plan', 'en haut'];
const maj = t => t[0].toUpperCase() + t.slice(1), cent = v => mm(r3(v)), chiffres = v => cent(v).replace(/\s\S+$/, '');
/** Le mur tracé d'un choix ; un côté de pièce sans mur tracé en reçoit un, à son épaisseur du moment. */
const trace = q => q.w || sideWall(q.side, sideKind(q.side), q.side.t);
/** Espace libre devant le mur `w`, du côté `k` de n, mesuré depuis les points `M` de son trait ; null si rien n'est en face. */
function espace(w, k, M) {
  const { n, u } = axes(w), f = centre(w, n) + k * ep(w) / 2, B = corps(w.lvl).filter(s => (s.w || s.f?.w || s.i?.w)?.id !== w.id); let d = Infinity;
  for (const p of M) for (const s of B) {
    const X = s.q.map(q => [dot(sub(q, p), u), dot(sub(q, p), n) * k]), H = X.flatMap((a, i) => { const b = X[(i + 1) % X.length]; return a[0] > 0 !== b[0] > 0 ? [a[1] + (b[1] - a[1]) * a[0] / (a[0] - b[0])] : [] });
    if (H.length > 1 && Math.max(...H) > f * k + .02) d = Math.min(d, Math.max(0, Math.min(...H) - f * k));
  }
  return d === Infinity ? null : d;
}
/** Ce que devient le plan, une ligne par cote : d'abord les pièces, puis l'espace devant un mur qui ne borde aucune pièce. */
function lignes(lid, L, W, x, t, k0) {
  const R = mesuresChangees(lid, x.P).split(' ; ').filter(Boolean).map(s => s.replace(/^« (.*?) » : /, '« $1 » : ')), E = [];
  W.forEach((w, i) => {
    if (avec({ walls: [w] }, () => wallSide(w))) return; const { n } = axes(w), z = dehors(w), M = [.25, .5, .75].map(f => [w.a[0] + (w.b[0] - w.a[0]) * f, w.a[1] + (w.b[1] - w.a[1]) * f]);
    for (const k of z ? [-z] : [1, -1]) {
      const a = espace(w, k, M), b = avec(x.P, () => espace(C.walls[x.ids[i]], k, M)); if (a == null || b == null) continue; const nom = z ? 'Cote intérieure' : `Espace ${COTE([n[0] * k, n[1] * k])[1]}`;
      if (Math.abs(a - b) > .0021) E.push(`${nom} : ${chiffres(a)} → ${cent(b)}`); else if (z) E.push(`${nom} : ${cent(a)}, inchangée`);
    }
  });
  const T = [...new Set([...R, ...E])]; if (T.length > 3) T.splice(3, T.length, `et ${T.length - 3} de plus`); if (T.length) return T;
  if (W.some(w => avec({ walls: [w] }, () => wallSide(w)))) return [garde(lid, x.P) == null ? 'Une pièce change de forme' : 'Aucune cote intérieure ne change'];
  const e = k0.every(v => Math.abs(v - k0[0]) < 5e-4) ? Math.abs(t - k0[0]) : 0;
  return [x.k === 'deux' ? e ? `${cent(e / 2)} de chaque côté` : 'Autant de chaque côté' : x.k === 'ext' ? L.length > 1 || dehors(W[0]) ? 'La face intérieure ne bouge pas' : 'L\'autre face ne bouge pas' : L.length > 1 || dehors(W[0]) ? 'La face extérieure ne bouge pas' : 'L\'autre face ne bouge pas'];
}
/** Les façons de passer ces murs à l'épaisseur t : [{ k, n (titre), l (lignes), dit, P, ids }], celle qui garde les cotes intérieures d'abord. */
export function reponsesEp(lid, L, t) {
  const W = L.map(trace), k0 = L.map(epDe), mince = k0.every(v => t < v - 5e-4), seul = L.length === 1, tousM = L.every(mitoyen); let X;
  if (tousM) {
    const { n } = axes(W[0]), noms = k => avec({ walls: [W[0]] }, () => [...new Set(wallModel(lid).all.filter(s => s.w?.id === W[0].id && s.rid && dot(s.m, n) * k < 0).map(s => `« ${C.rooms[s.rid].n} »`))]);
    const vers = k => { const N = noms(k); return N.length ? `${mince ? 'Donner à' : 'Prendre sur'} ${N.length > 2 ? `${N.length} pièces` : N.join(mince ? ' et à ' : ' et ')}` : maj(COTE([n[0] * k, n[1] * k])[0]) };
    X = [['ext', 'Garder toutes les cotes', ''], ...(seul ? [['plus', vers(1)], ['moins', vers(-1)]] : []), ['mi', mince ? 'Retirer des deux côtés' : 'Des deux côtés']];
  } else {
    const p = seul && !avec({ walls: [W[0]] }, () => dehors(W[0])) ? axes(W[0]).n : null, c = p && [COTE(p), COTE([-p[0], -p[1]])];
    X = [['ext', c ? c[0] : ["vers l'extérieur", "à l'extérieur"]], ['deux', ['des deux côtés', 'des deux côtés']], ['int', c ? c[1] : ["vers l'intérieur", "à l'intérieur"]]].map(([k, [v, a]]) => [k, mince ? `Retirer ${a}` : maj(v)]);
    if (p) X.unshift(...X.splice(1, 1)); // rien ne dit où est l'extérieur : des deux côtés d'abord
  }
  return X.flatMap(([k, n, dit = n[0].toLowerCase() + n.slice(1)]) => {
    const x = { k, n, dit, ...epaissirVers(lid, L, t, k) }, bon = avec(x.P, () => !wallModel(lid).failed && roomsOf(lid).every(r => { const d = netDims(r); return r.type === 'exterieur' || d.w > .3 && d.d > .3 })); if (!bon) return [];
    if (tousM && seul && k === 'ext' && garde(lid, x.P) == null) return []; // la maison ne peut pas se décaler : les autres réponses disent quelle pièce change
    x.l = lignes(lid, L, W, x, t, k0); if (tousM && k === 'ext' && garde(lid, x.P) != null) x.l.push('Les pièces d\'un côté se décalent'); return [x];
  });
}
/** Croquis : le vrai plan autour des murs choisis. Orange : ce qui s'ajoute ; pointillé : ce qui s'en va. */
function croquis(lid, W) {
  const tr = q => 'M' + q.map(p => p.map(v => Math.round(v * 1000) / 1000).join(' ')).join('L') + 'Z', d = B => B.map(z => tr(z.q)).join(''), de = (B, ids) => B.filter(z => ids.includes((z.w || z.f?.w || z.i?.w)?.id)), avant = avec({ walls: W }, () => de(corps(lid), W.map(w => w.id)));
  const R = avant.flatMap(z => z.q), b = [0, 1].map(i => [Math.min(...R.map(p => p[i])), Math.max(...R.map(p => p[i]))]), max = W.length > 1 ? Infinity : 2.6;
  const [[x0, x1], [y0, y1]] = b.map(([p, q]) => { const m = (p + q) / 2, h = Math.min((q - p) / 2 + .7, max); return [m - h, m + h] });
  return x => avec(x ? x.P : {}, () => {
    const apres = x ? de(corps(lid), x.ids) : avant, S0 = new Set(apres), A = d(apres), B = d(avant), p = (c, v) => v && `<path class="${c}" vector-effect="non-scaling-stroke" d="${v}"/>`, aire = L => L.reduce((a, z) => a + z.t * (z.x1 - z.x0), 0), mince = aire(apres) < aire(avant);
    return `<svg class="fm-cr" viewBox="${[x0, y0, x1 - x0, y1 - y0].map(v => v.toFixed(2)).join(' ')}" aria-hidden="true">${p('pi', roomsOf(lid).filter(r => r.type !== 'exterieur').map(r => tr(netPts(r))).join(''))}${p('mu', d(corps(lid).filter(z => !S0.has(z) && (x || !avant.length))))}${!x ? p('mu', d(corps(lid))) : mince ? p('mo', B) + p('mu', A) : p('pl', A) + p('mu', B)}</svg>`;
  });
}
/** La question ne vaut plus dès que le plan ou le choix change. */
const enCours = () => { if (Q && (S.ro || Q.cle !== cleDe(choisis()) || Q.d !== etat(null))) Q = null; return Q };
/** On a choisi autre chose : l'épaisseur tapée n'attend plus de réponse. */
export const oublier = () => { Q = null };
/** Les propositions à montrer dans le menu, ou '' si aucune épaisseur n'attend de réponse. */
export function blocEpaisseur() {
  if (!enCours()) return ''; const un = (i, no, svg, t, l) => `<button type="button" class="fm-pr" data-echoix="${i}"><i class="fm-no" aria-hidden="true">${no}</i>${svg}<span><b>${esc(t)}</b>${l.map(x => `<small>${esc(x)}</small>`).join('')}</span></button>`;
  const T = [...new Set(Q.k0.map(chiffres))], u = T.length === 1, titre = `${Q.k0.length > 1 ? `Passer ${Q.k0.length} murs` : 'Passer ce mur'} ${u ? `de ${T[0]} ` : ''}à ${cent(Q.t)}`;
  return `<div class="fm-ec" role="group" tabindex="-1" aria-label="${esc(titre)}"><b>${esc(titre)}</b><p class="note">Rien n'est enregistré avant votre choix.</p>${Q.L.map((x, i) => un(i, i + 1, x.svg, x.n, x.l)).join('')}${un('non', Q.L.length + 1, Q.svg, u ? `Garder ${cent(Q.k0[0])}` : 'Garder les épaisseurs', ['Rien ne change'])}</div>`;
}
const redire = () => import('./menu-plan').then(m => m.dessiner(true));
/** Le champ tapé se replie sous les propositions : sans le quitter, le menu le rouvrirait pour lui rendre la main. */
const quitter = () => { const a = document.activeElement; if (a?.closest?.('#fmenu')) a.blur() };
/** Épaisseur tapée pour les murs choisis : on demande comment, dans tous les cas. `direct` : la première réponse, sans demander. */
export function epaissirChoix(t, direct = false) {
  const L = choisis(); Q = null; if (!L.length || S.ro) return; const k0 = L.map(epDe), lid = S.v.lvl || L[0].w?.lvl || S.lvl;
  if (direct) { const x = { k: 'ext', dit: "vers l'extérieur", ...epaissirVers(lid, L, t) }; ecrireChoix(x, t); return }
  if (k0.some(v => Math.abs(v - t) > 5e-4)) { const R = reponsesEp(lid, L, t), dessin = croquis(lid, L.map(trace)); Q = { cle: cleDe(L), d: etat(null), t, k0, svg: dessin(null), L: R.map(x => ({ ...x, svg: dessin(x) })) } }
  // au clavier, la touche Tab mène ensuite à la première proposition
  void import('./menu-plan').then(m => { quitter(); m.dessiner(true); setTimeout(() => { const e = Q && $('#fmenu .fm-ec'); if (!e) return; e.nextElementSibling?.removeAttribute('open'); e.closest('#sheet').scrollTop = 0; if (document.activeElement === document.body) e.focus({ preventScroll: true }) }, 0) });
}
V.epaissir = epaissirChoix; // déjà chargé : appliqué tout de suite au mur choisi, avant qu'on en choisisse un autre
function ecrireChoix(x, t) {
  const L = choisis(), lid = S.v.lvl || L[0].w?.lvl || S.lvl, d = mesuresChangees(lid, x.P), libre = L.every(q => q.w && !wallSide(q.w)), garder = x.k === 'ext' && !libre;
  if (S.v.k !== 'multi') { S.sel = null; S.selW = x.ids[0]; S.v = { k: 'wall', id: x.ids[0] } } else devenus(L.map((q, i) => [x.ids[i], q.id]));
  held(() => commit(`${L.length > 1 ? `${L.length} murs` : 'Mur'} à ${mm(t)}${garder ? '' : ' · ' + x.dit}${d ? ' · ' + d : libre ? '' : ' · les mesures des pièces ne changent pas'}`, () => ecrire(x.P), { label: L.length > 1 ? 'Épaisseur des murs' : 'Épaisseur du mur' }));
}
/** Survoler une proposition montre le résultat sur le plan, comme pour les écarts. Le cadrage ne bouge pas. */
function apercu(i) {
  const x = enCours()?.L[i]; if (!x) { finApercu(); return } montre = true; const v = S.v, w = S.selW, q = S.sel, z = { ...Z }, p = V.hold; V.hold = p || V.vbP.slice();
  if (v.k !== 'multi') { S.v = { k: 'wall', id: x.ids[0] }; S.selW = x.ids[0] }
  try { avec(x.P, drawPlan) } finally { S.v = v; S.selW = w; S.sel = q; V.hold = p; Object.assign(Z, z) } $('#plan').dataset.apercu = '1';
}
function finApercu() { if (!montre) return; montre = false; delete $('#plan').dataset.apercu; drawPlan() }
export function brancherEpaisseur(E) {
  const rep = e => e.target.closest?.('[data-echoix]');
  E.addEventListener('pointerover', e => { const b = rep(e); if (b && e.pointerType === 'mouse') apercu(b.dataset.echoix); else if (!b) finApercu() });
  E.addEventListener('pointerleave', finApercu);
  E.addEventListener('focusin', e => { const b = rep(e); if (b && b.matches(':focus-visible')) apercu(b.dataset.echoix) });
  E.addEventListener('focusout', e => { if (rep(e)) finApercu() });
  E.addEventListener('click', e => {
    const b = rep(e); if (!b || !enCours()) return; const x = Q.L[b.dataset.echoix], t = Q.t; Q = null; montre = false; delete $('#plan').dataset.apercu;
    if (x) ecrireChoix(x, t); else drawPlan(); void redire(); if (e.detail) focusPlan();
  });
}
