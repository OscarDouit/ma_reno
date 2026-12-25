// @ts-nocheck
/* Coins coupés d'une pièce et longueur d'un mur en biais (audit passe 6, étape 5). Chargé avec le menu flottant du plan. */
import { C, S, esc, fromPoly, m2, mm, r3, roomsOf, rpts, toU } from './state';
import { base, cutCorner } from './forme';
import { faces, inPoly, labelPt, orient, polyArea, segDist, simplify } from './geom';
import { netArea, netPts, nuSuit, solBox, murVu } from './thick';
import { overlaps } from './overlap';
import { avec } from './releve-placer';
import { cm, wallsOf } from './walls';
import { commit, del, put, toast } from './save';
import { ajusterMurs } from './coin-murs';
import { askLen } from './saisie';

export const COINS = { nw: ['haut gauche', 'haut', 'gauche'], ne: ['haut droit', 'haut', 'droite'], se: ['bas droit', 'bas', 'droite'], sw: ['bas gauche', 'bas', 'gauche'] };
const PAN = { nw: 'M9 4H20V20H4V9Z', ne: 'M4 4H15L20 9V20H4Z', se: 'M4 4H20V15L15 20H4Z', sw: 'M4 4H20V20H9L4 15Z' };
const dessin = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="${PAN[k]}"/></svg>`;
const pres = (p, q, t = .01) => Math.hypot(p[0] - q[0], p[1] - q[1]) < t, aire2 = (a, b, c) => (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
const droit = (a, b) => Math.abs(a[1] - b[1]) < .003 ? 0 : Math.abs(a[0] - b[0]) < .003 ? 1 : -1; // 0 : horizontal, 1 : vertical
/** Coins à angle droit d'une pièce qui n'est pas un simple rectangle, lus sur son sol entre les murs : [{ id, k : nw, ne, se ou sw, X : l'angle, c : ce que le biais retire en long et en haut, P : le biais }]. */
export function coinsLibres(r) {
  const N = orient(simplify(netPts(r))), n = N.length, L = [], sens = (X, h, v) => (v[1] > X[1] ? 'n' : 's') + (h[0] > X[0] ? 'w' : 'e');
  for (let i = 0; i < n; i++) {
    const a = N[(i + n - 1) % n], b = N[i], c = N[(i + 1) % n], d = N[(i + 2) % n], e = droit(a, b), f = droit(b, c), g = droit(c, d);
    if (e >= 0 && f >= 0 && e !== f && aire2(a, b, c) > 0) L.push({ k: e ? sens(b, c, a) : sens(b, a, c), X: b });
    else if (f < 0 && e >= 0 && g >= 0 && e !== g) { const X = e ? [b[0], c[1]] : [c[0], b[1]], h = e ? c : b, v = e ? b : c; if (aire2(a, X, d) > 0 && (X[0] - b[0]) * (b[0] - a[0]) + (X[1] - b[1]) * (b[1] - a[1]) > 0) L.push({ k: sens(X, h, v), X, c: [r3(Math.abs(h[0] - X[0])), r3(Math.abs(v[1] - X[1]))], P: [b, c] }) }
  }
  for (const o of L) o.id = o.k + '@' + o.X.map((x) => Math.round(x * 100)).join('_');
  return L.sort((p, q) => Object.keys(COINS).indexOf(p.k) - Object.keys(COINS).indexOf(q.k) || p.X[1] - q.X[1] || p.X[0] - q.X[0]);
}
/** Nom de chaque coin ; deux coins du même nom se distinguent par leur place. */
function nomCoin(o, L) {
  const M = L.filter((q) => q.k === o.k), n = 'Coin ' + COINS[o.k][0]; if (M.length < 2) return n;
  if (M.length > 2) return `${n} ${M.indexOf(o) + 1}`;
  const q = M.find((x) => x !== o), i = Math.abs(q.X[0] - o.X[0]) > Math.abs(q.X[1] - o.X[1]) ? 0 : 1, av = o.X[i] < q.X[i];
  return `${n}, le plus ${i ? av ? 'haut' : 'bas' : av ? 'à gauche' : 'à droite'}`;
}
/** La pièce r avec le coin o coupé de a (en long) et b (en haut), ou remis droit (a = 0). Son contour tracé change de la même coupe ; null si elle n'a pas la place.
    `cran` : derrière la face des murs, le contour tourne à l'endroit de la coupe au lieu de prolonger le biais, quand un biais très penché irait trop loin.
    À vérifier avec ses murs, qui suivent le biais : voir couperCoin. */
export function couperLibre(r, o, a, b, cran = false) {
  let P = orient(simplify(rpts(r)));
  if (o.P) { // le biais d'abord remis droit
    const n = P.length, i = P.findIndex((p, j) => { const q = P[(j + 1) % n]; return droit(p, q) < 0 && o.P.every((z) => Math.abs((q[0] - p[0]) * (z[1] - p[1]) - (q[1] - p[1]) * (z[0] - p[0])) / Math.hypot(q[0] - p[0], q[1] - p[1]) < .01) && segDist(o.P[0], p, q) < .05 }); if (i < 0) return null;
    // `cran` : le contour tourne avant et après le biais, dans l'épaisseur des murs
    const e = Math.abs(o.P[0][0] - o.X[0]) < .004 ? 1 : 0, c0 = droit(P[(i + n - 1) % n], P[i]) !== e ? 1 : 0, c1 = droit(P[(i + 1) % n], P[(i + 2) % n]) !== 1 - e ? 1 : 0, at = (j) => P[(i + j + 2 * n) % n];
    if (n < 5 + c0 + c1 || droit(at(-1 - c0), at(-c0)) !== e || droit(at(1 + c1), at(2 + c1)) !== 1 - e) return null; const p = at(-c0), q = at(1 + c1), hors = new Set([p, at(0), at(1), q]), N = [e ? [p[0], q[1]] : [q[0], p[1]]];
    for (let j = 2 + c1; j < n + 2 + c1; j++) if (!hors.has(at(j))) N.push(at(j)); P = N;
  }
  const finir = (Q) => { const z = orient(simplify(Q)); return nuSuit([r], { ...r, ...fromPoly(z) }) };
  if (!(a > 0 && b > 0)) return finir(P);
  // un triangle qui déborde du coin, pour couper aussi le contour tracé quand il passe derrière la face des murs
  const s = [o.k[1] === 'w' ? 1 : -1, o.k[0] === 'n' ? 1 : -1], e = .7, O = [o.X[0] - s[0] * e, o.X[1] - s[1] * e], droits = [O, [o.X[0] + s[0] * a, O[1]], [o.X[0] + s[0] * a, o.X[1]], [o.X[0], o.X[1] + s[1] * b], [O[0], o.X[1] + s[1] * b]], T = cran ? droits : [O, [o.X[0] + s[0] * a * (1 + e / b), O[1]], [O[0], o.X[1] + s[1] * b * (1 + e / a)]];
  const F = faces([P, T].flatMap((Q) => Q.map((p, i) => [p, Q[(i + 1) % Q.length]]))).filter((f) => { const [x, y] = labelPt(f); return inPoly(P, x, y) && !inPoly(T, x, y) }); if (F.length !== 1) return null;
  const q = finir(F[0]); return polyArea(rpts(q)) > .25 ? q : null;
}
/** Ce que donne « Agrandir en rectangle » : { q : la pièce, w, d, de, a : surfaces }, ou { err }. Seul le creux de la pièce se remplit : ni mur tracé ni autre pièce ne change. */
export function enRectangle(r) {
  const B = solBox(r), q = nuSuit([r], { ...r, poly: null }), R = roomsOf(r.lvl).filter((x) => x.id !== r.id && x.type !== 'exterieur'), de = netArea(r);
  const lire = () => JSON.stringify([R.map((x) => netPts(x).map((p) => p.map(r3))), wallsOf(r.lvl).map((w) => murVu(w).q.map((p) => p.map((v) => Math.round(v * 200))))]), avant = lire();
  const out = avec({ rooms: [q] }, () => { const b = solBox(q); return { q, w: b.w, d: b.d, de, a: netArea(q), ok: Math.abs(b.w - B.w) + Math.abs(b.d - B.d) < .01 && Math.abs(netArea(q) - b.w * b.d) < .02 && lire() === avant } });
  const plein = R.some((x) => !x.okOver && netPts(x).some((_, i, P) => { const c = labelPt(P), m = P[i]; return [c, [m[0] + (c[0] - m[0]) * .1, m[1] + (c[1] - m[1]) * .1]].some((p) => inPoly(rpts(q), p[0], p[1]) && !inPoly(rpts(r), p[0], p[1])) })) || overlaps(q).length > 0
    // un mur tracé au bord du creux, ou dedans, se retrouverait au milieu de la pièce
    || wallsOf(r.lvl).some((w) => { const m = murVu(w), N = netPts(r); return [.1, .3, .5, .7, .9].some((t) => { const x = m.fa[0] + (m.fb[0] - m.fa[0]) * t, y = m.fa[1] + (m.fb[1] - m.fa[1]) * t; return x > B.x + .01 && x < B.x + B.w - .01 && y > B.y + .01 && y < B.y + B.d - .01 && !inPoly(N, x, y) }) });
  return out.ok && !plein ? out : { err: 'un mur ou une autre pièce occupe le creux.' };
}
/** Lignes du menu pour une forme libre : ce que le bouton fera est dit avant. */
export function rectBloc(r, { li, note }, dessinR) {
  if (S.ro) return ''; const x = enRectangle(r);
  return x.err ? li('disabled', dessinR, 'Agrandir en rectangle') + note(`Impossible ici : ${x.err}`)
    : li(`data-rrect="${esc(r.id)}"`, dessinR, `Agrandir en rectangle, ${toU(x.w)} × ${mm(x.d)}`) + note(`Le creux de la pièce est rempli : ${m2(x.de)} devient ${m2(x.a)}. Les murs tracés et les autres pièces ne bougent pas.`);
}
/** Coin coupé dont le pan est ce côté de pièce : { r, k, L }, ou null. */
export function panOf(v) {
  if (Math.abs(v.a[0] - v.b[0]) < .01 || Math.abs(v.a[1] - v.b[1]) < .01) return null;
  for (const id of v.rids) {
    const r = C.rooms[id], B = r && simple(r);
    if (!B) { const o = r && r.type !== 'exterieur' && coinsLibres(r).find((o) => o.P && o.P.every((p) => segDist(p, v.a, v.b) < .05)); if (o) return { r, k: o.id, L: Math.hypot(...o.c) }; continue; }
    for (const [k, [a, b]] of Object.entries(B.coins)) {
      const h = [k[1] === 'w' ? B.x + a : B.x + B.w - a, k[0] === 'n' ? B.y : B.y + B.d];
      if ([v.a, v.b].some((p) => Math.hypot(p[0] - h[0], p[1] - h[1]) < .01) && Math.abs(Math.hypot(a, b) - Math.hypot(v.a[0] - v.b[0], v.a[1] - v.b[1])) < .01) return { r, k, L: Math.hypot(a, b) };
    }
  }
  return null;
}
/** Rectangle tracé au ras des murs : ses coins se lisent et se coupent sur lui. Sinon (murs tracés par une autre face), sur le sol. */
const simple = (r) => { const B = base(r); if (!B || B.N.length) return B; const b = solBox(r); return Math.abs(b.x - B.x) + Math.abs(b.y - B.y) + Math.abs(b.w - B.w) + Math.abs(b.d - B.d) < .02 ? B : null; };
/** Coins d'une pièce : [{ id, k, n : son nom, c : ses mesures s'il est coupé }]. */
function coinsDe(r) {
  const B = simple(r); if (B) return Object.entries(COINS).map(([k, [n]]) => ({ id: k, k, n: 'Coin ' + n, c: B.coins[k], w: B.w, d: B.d }));
  const L = coinsLibres(r), b = solBox(r); return L.map((o) => ({ ...o, n: nomCoin(o, L), w: b.w, d: b.d }));
}
/** Bloc du menu : un coin par ligne ; coupé, ses trois mesures. `m` : les briques du menu. */
export function coinsBloc(r, { li, plier, champ, champs, note }) {
  if (S.ro) return ''; const L = r.type === 'exterieur' ? [] : coinsDe(r);
  if (!L.length) return li('disabled', dessin('ne'), 'Couper un coin') + note(r.type === 'exterieur' ? 'Seulement pour une pièce entre des murs.' : 'Cette pièce n\'a aucun coin à angle droit.');
  return plier('coins', dessin('ne'), 'Couper un coin', L.map((o) => { const { id, k, n, c } = o, [, h, v] = COINS[k];
    return li(`data-coin="${id}"`, dessin(k), n, !!c)
      + (c ? champs(champ(`Mur du ${h}`, `data-coinf="${id}:0" min="0"`, toU(c[0])), champ(`Mur de ${v}`, `data-coinf="${id}:1" min="0"`, toU(c[1])), champ('Longueur du biais', `data-coinf="${id}:l" min="0"`, toU(Math.round(Math.hypot(...c) * 1000) / 1000))) + (ancienAngle(r, o) ? li(`data-coinw="${id}"`, dessin(k), 'Enlever l\'ancien angle de murs') : '') : '');
  }).join('') + note('Mesurez ce que le biais retire sur chaque mur, ou tapez sa longueur.'), (n => n ? `${n} coin${n > 1 ? 's' : ''} coupé${n > 1 ? 's' : ''}` : 'Aucun coin coupé')(L.filter((o) => o.c).length));
}
/** Le coin k de r coupé de a et b (0 : droit), avec les murs tracés qui suivent : { rooms, walls, del, garde }, ou null. */
export function couperCoin(r, k, a, b) {
  const o = coinsDe(r).find((x) => x.id === k); if (!o) return null; const s = simple(r), coupe = a > 0 && b > 0;
  const B = solBox(r), X = o.X || [k[1] === 'w' ? B.x : B.x + B.w, k[0] === 'n' ? B.y : B.y + B.d];
  const essayer = (q) => q && ajusterMurs(r, q, { k: o.k, X, c: o.c }, coupe ? [a, b] : null, netArea(r) + (o.c ? o.c[0] * o.c[1] / 2 : 0) - (coupe ? a * b / 2 : 0));
  return s ? essayer(cutCorner(r, k, a, b)) : essayer(couperLibre(r, o, a, b)) || (coupe ? essayer(couperLibre(r, o, a, b, true)) : null);
}
function save(r, k, a, b, txt) {
  const P = couperCoin(r, k, a, b);
  if (!P) { toast('Pas assez de place pour ce coin : réduisez ses mesures.', false); return false; }
  commit(P.garde.length ? `${txt}. Un bout de mur reste dans l'angle : ${P.garde[0]}` : txt, () => { P.del.forEach((id) => del('walls', id)); P.walls.forEach((w) => put('walls', w)); P.rooms.forEach((q) => put('rooms', q)); }); return true;
}
/** Coin déjà coupé dont l'ancien angle de murs est resté : ce qu'il faut pour l'enlever, ou null. */
const ancienAngle = (r, o) => { const P = o.c && couperCoin(r, o.id, ...o.c); return P && P.walls.length + P.del.length ? P : null; };
/** Longueur du pan k : son angle ne change pas. */
export function setPan(r, k, L) { const c = coinsDe(r).find((o) => o.id === k).c, f = L / Math.hypot(...c); return save(r, k, c[0] * f, c[1] * f, 'Mur en biais à ' + cm(L)); }

document.addEventListener('click', (e) => {
  const z = e.target.closest?.('[data-rrect]'), q = z && C.rooms[z.dataset.rrect];
  if (q) { if (S.ro) return; const x = enRectangle(q); if (x.err) toast('Impossible ici : ' + x.err, false); else commit(`Pièce agrandie en rectangle, ${m2(x.a)}`, () => put('rooms', x.q)); return; }
  const y = e.target.closest?.('[data-coinw]'), h = y && C.rooms[S.sel], g = h && coinsDe(h).find((x) => x.id === y.dataset.coinw);
  if (g?.c) { if (!S.ro) save(h, g.id, ...g.c, 'Ancien angle de murs enlevé'); return; }
  const b = e.target.closest?.('[data-coin]'), r = b && C.rooms[S.sel]; if (!r || S.ro) return;
  const o = coinsDe(r).find((x) => x.id === b.dataset.coin); if (!o) return;
  if (o.c) save(r, o.id, 0, 0, `${o.n} remis droit`);
  else { const l = Math.min(1, Math.round(o.w * 30) / 100, Math.round(o.d * 30) / 100); save(r, o.id, l, l, `${o.n} coupé`); }
});
document.addEventListener('change', (e) => {
  const el = e.target, d = el.dataset; if (S.ro) return;
  if (d?.coinf) {
    const r = C.rooms[S.sel], [k, i] = d.coinf.split(':'), o = r && coinsDe(r).find((x) => x.id === k), c = o?.c; if (!c) return;
    const v = askLen(el, i === 'l' ? 'Longueur du biais' : 'Mesure du coin', .05, 50); if (v === null) return;
    const ok = i === 'l' ? setPan(r, k, v) : save(r, k, i === '0' ? v : c[0], i === '1' ? v : c[1], `${o.n} modifié`); if (!ok) el.value = el.defaultValue;
  } else if (d?.panl !== undefined && S.v.k === 'side') {
    const p = panOf(S.v); if (!p) return; const v = askLen(el, 'Longueur', .05, 50); if (v === null) return;
    if (setPan(p.r, p.k, v)) { S.v = { k: 'room', id: p.r.id }; S.sel = p.r.id; import('./panels').then((m) => m.renderAll()); } else el.value = el.defaultValue;
  }
});
