// @ts-nocheck
/* Parties de la maison et toits : quelle partie est sous quel toit, comment deux toits se rejoignent, ce qui reste à corriger.
   Chargé avec le panneau « Toiture » (demande d'Oscar, 2026-12-28). Rien n'est changé d'office : chaque correction est un bouton. */
import { elevs, uid } from './state';
import { newPh, phase } from './phase';
import { ROOFLIVE, annexes, baseZ, fromPan, inPoly2, panAt, porteur, roofCfg, roofGeom, roofSecs, roofWins, toPan, topLevel, winCorners, zOn } from './roof';
import { contourMaison, milieuCourant } from './toit-contour';
import { polyArea } from './geom';
import { dirOf, editable, hidden, saveR, saveSecs, secById } from './roofui';

export const virg = v => String(v).replace('.', ',');
export const fz = v => virg((+v).toFixed(2)) + ' m';
const r2 = v => Math.round(v * 100) / 100, RAD = Math.PI / 180;
const G4 = [.1, .3, .5, .7, .9];
/** Part d'un rectangle qui répond oui, sur 25 points. */
const part = (b, f) => { let n = 0; for (const i of G4) for (const j of G4) if (f(b.x0 + (b.x1 - b.x0) * i, b.y0 + (b.y1 - b.y0) * j)) n++; return n / 25 };
const dans = (s, x, y) => x > s.x0 && x < s.x1 && y > s.y0 && y < s.y1;
const boite = L => ({ x0: Math.min(...L.map(b => b.x0)), x1: Math.max(...L.map(b => b.x1)), y0: Math.min(...L.map(b => b.y0)), y1: Math.max(...L.map(b => b.y1)) });
/** Axe en travers du faîtage : « x » ou « y ». */
export const trav = s => dirOf(s) === 'x' ? 'y' : 'x';
export const large = s => { const k = trav(s); return s[k + 1] - s[k + 0] };
export const ridDe = s => s.rid != null && s.rid !== '' ? +s.rid : .5;
export const place = f => Math.max(.15, Math.min(.85, f));
export const suitVrai = s => s.type === '2p' && !!s.suit;
export const base = s => { const za = Math.round(baseZ(s) * 1000) / 1000; return { za, z: s.zb != null && s.zb !== '' ? +s.zb : za } };

// ------------------------------------------------------------------ toits, numéros, couleurs
/** Une couleur par toit, la même sur le plan, dans la liste et en 3D. */
export const COUL = ['#b3340a', '#0b7f6f', '#8547b8', '#2b62c9', '#95630b'];
/** Toits de l'état affiché, dans l'ordre de leurs numéros. */
export const toits = () => roofSecs().filter(x => x.ph !== hidden());
export const num = id => toits().findIndex(x => x.id === id) + 1;
export const coul = id => COUL[Math.max(0, num(id) - 1) % COUL.length];
export const nomToit = s => s.n || 'Toit ' + num(s.id);
export const liste = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' et ' + a.at(-1);

// ------------------------------------------------------------------ parties de la maison
/** Avancées du dernier étage : ce qui dépasse du plus grand rectangle de son contour. */
function avancees(M) {
  const P = M.slice().sort((a, b) => polyArea(b) - polyArea(a)), u = k => [...new Set(M.flat().map(p => r2(p[k])))].sort((a, b) => a - b), X = u(0), Y = u(1), nx = X.length - 1, ny = Y.length - 1;
  if (!P.length || nx < 1 || ny < 1 || nx > 24 || ny > 24) return null;
  const V = X.slice(1).map((x, i) => Y.slice(1).map((y, j) => P.some(Q => inPoly2([(x + X[i]) / 2, (y + Y[j]) / 2], Q)))); let c = null;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { let h = ny; for (let a = i; a < nx; a++) { let b = j; while (b < h && V[a][b]) b++; h = b; if (h <= j) break; const s = (X[a + 1] - X[i]) * (Y[h] - Y[j]); if (!c || s > c.s) c = { s, x0: X[i], x1: X[a + 1], y0: Y[j], y1: Y[h] } } }
  if (!c) return null;
  // le reste, côté par côté, par morceaux qui se touchent
  const L = [], vu = new Set(), cote = (i, j) => Y[j] >= c.y1 ? 'y0' : Y[j + 1] <= c.y0 ? 'y1' : X[i] >= c.x1 ? 'x0' : 'x1';
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    if (!V[i][j] || vu.has(i + ',' + j) || dans(c, (X[i] + X[i + 1]) / 2, (Y[j] + Y[j + 1]) / 2)) continue; const adj = cote(i, j), F = [[i, j]], b = []; vu.add(i + ',' + j);
    while (F.length) { const [p, q] = F.pop(); b.push({ x0: X[p], x1: X[p + 1], y0: Y[q], y1: Y[q + 1] }); for (const [r, s] of [[p + 1, q], [p - 1, q], [p, q + 1], [p, q - 1]]) if (V[r]?.[s] && !vu.has(r + ',' + s) && cote(r, s) === adj && !dans(c, (X[r] + X[r + 1]) / 2, (Y[s] + Y[s + 1]) / 2)) { vu.add(r + ',' + s); F.push([r, s]) } }
    const o = boite(b); if (o.x1 - o.x0 > 1 && o.y1 - o.y0 > 1 && b.reduce((t, z) => t + (z.x1 - z.x0) * (z.y1 - z.y0), 0) > 3) L.push({ b: o, adj });
  }
  return { c, L };
}
const OU = { y0: 'en bas du plan', y1: 'en haut du plan', x0: 'à droite du plan', x1: 'à gauche du plan' };
/** Parties trouvées sur le plan : { k, n, sous, b, bas (plus basse que le corps principal), adj (côté du corps), rs, lvl }. La première est le corps principal. */
export function parties() {
  const top = topLevel(); if (!top) return [];
  const E = elevs(), M = contourMaison(top.id, { x0: -1e4, y0: -1e4, x1: 1e4, y1: 1e4 }), A = avancees(M), B = annexes(); if (!M.length) return [];
  const tout = boite(M.flat().map(p => ({ x0: p[0], x1: p[0], y0: p[1], y1: p[1] }))), L = [{ k: 'corps', n: 'Corps principal', b: A ? A.c : tout }];
  for (const a of A?.L || []) L.push({ k: 'av' + L.length, n: 'Avancée', sous: OU[a.adj], b: a.b, adj: a.adj });
  for (const a of B) L.push({ k: a.key, n: a.name, b: a.b, bas: 1, adj: a.adj, rs: a.rs.map(r => r.id), sol: E[a.lvl] ?? 0, zb: a.zb });
  return L;
}
/** Le toit du corps principal. */
export const toit1 = (P = parties(), T = toits()) => P.length ? T.map(s => ({ s, c: part(P[0].b, (x, y) => dans(s, x, y)) })).filter(o => o.c >= .4).sort((a, b) => b.c - a.c)[0]?.s || null : null;
/** Le toit d'une partie : le sien, celui du corps principal, ou aucun. */
export function toitDe(p, T1, T = toits()) {
  if (p.k === 'corps') return T1;
  const own = T.filter(s => s.id !== T1?.id && part(p.b, (x, y) => dans(s, x, y)) >= .5).sort((a, b) => (a.x1 - a.x0) * (a.y1 - a.y0) - (b.x1 - b.x0) * (b.y1 - b.y0))[0]; if (own) return own;
  if (!T1) return null;
  if (p.bas && suitVrai(T1)) return T1.avec?.some(r => p.rs.includes(r)) ? T1 : null;
  return part(p.b, (x, y) => dans(T1, x, y)) >= .5 ? T1 : null;
}

/** Enregistre des toits ; les fenêtres de ceux qui changent restent où elles sont sur le plan. */
export function poser(secs, ids, msg) {
  const G0 = roofGeom(); let G; ROOFLIVE.secs = secs; try { G = roofGeom() } finally { ROOFLIVE.secs = null }
  const win = roofCfg().win.filter(w => secs.some(s => s.id === (w.r || 'main')) || !roofSecs().some(s => s.id === (w.r || 'main'))).map(w => {
    const id = w.r || 'main', pn = ids.includes(id) && G0?.pans.find(p => p.r === id && p.li === w.pan); if (!pn || !G) return w;
    const c = fromPan(pn, w.u, w.v), n = panAt({ pans: G.pans.filter(p => p.r === id) }, c[0], c[1]); if (!n) return w;
    const [u, v] = toPan(n, c[0], c[1]); return { ...w, r: id, pan: n.li, u: Math.round(u * 1000) / 1000, v: Math.round(v * 1000) / 1000 };
  });
  saveR({ secs, win }, msg);
}
export const contour = s => { const l = porteur(s); return l ? contourMaison(l.id, s) : [] };
/** Faîtage au milieu de la profondeur la plus courante de la maison. */
export function auMilieu(s) {
  if (!suitVrai(s)) return {}; const M = contour(s), k = trav(s), c = M.length ? milieuCourant(M, k === 'y' ? 1 : 0) : null;
  return c == null ? {} : { rid: Math.round(place((c - s[k + 0]) / large(s)) * 1e6) / 1e6 };
}
/** Le même toit sur un autre rectangle : le faîtage ne bouge pas. */
function etendre(s, b, suit) {
  const k = trav(s), c = s[k + 0] + large(s) * ridDe(s), n = { ...s, ...b, dir: dirOf(s) }; if (suit) n.suit = '1';
  if (n.suit) n.rid = Math.round(place((c - n[k + 0]) / large(n)) * 1e6) / 1e6; return n;
}
/** Choix de la personne : une partie sous le toit 1 (« main »), sous son propre toit (« own »), ou sans toit (« none »). */
export function choisirToit(k, v) {
  const P = parties(), p = P.find(x => x.k === k), T1 = toit1(P), s0 = p && toitDe(p, T1); if (!p) return null;
  let L = editable(), id = null; const m = T1 && L.find(x => x.id === T1.id), rep = n => { L = L.map(x => x.id === n.id ? n : x) };
  if (v === 'own') {
    if (s0 && s0.id !== T1?.id) return s0.id;
    if (s0 && m) {
      if (p.bas) { rep({ ...m, avec: (m.avec || []).filter(r => !p.rs.includes(r)) }) }
      else { const G = [P[0], ...P.slice(1).filter(q => q !== p && !q.bas && toitDe(q, T1)?.id === T1.id)], b = boite(G.map(q => q.b)), a = p.adj === 'y0' ? 'y1' : p.adj === 'y1' ? 'y0' : p.adj === 'x0' ? 'x1' : 'x0'; if (Math.abs(m[a] - p.b[a]) < .5) rep(etendre(m, { [a]: b[a] })) }
    }
    const g = T1 && L.find(x => x.id === T1.id), pente = g && g.type !== 'plat' ? +g.pente : 40; id = uid('rs');
    const n = { id, n: p.n, ...p.b, type: '1p', dir: 'auto', flip: false, pente: 15, deb: g ? g.deb : .3, mat: g ? g.matP || g.mat : 'ardoise', matP: '', ph: newPh() };
    // une avancée au même étage croise le toit 1 : son faîtage part de celui du toit 1, à la même hauteur au plus
    if (!p.bas) {
      n.type = '2p'; n.pente = pente; n.dir = p.adj?.[0] === 'y' ? 'y' : 'x';
      if (g && ['2p', '4p'].includes(g.type) && n.dir !== dirOf(g)) {
        ROOFLIVE.secs = L; let q; try { q = roofGeom()?.parts.find(x => x.r === g.id)?.G } finally { ROOFLIVE.secs = null }
        if (q) { n[p.adj] = r2(q.bm); const h = q.ridge - q.th - base(n).z, w = large(n) / 2; if (h > 0) n.pente = Math.max(3, Math.min(pente, Math.floor(Math.atan(h / w) / RAD * 10) / 10)) }
      }
    } else if (!p.adj) { n.type = '2p'; n.pente = pente }
    L.push(n); poser(L, T1 ? [T1.id] : [], 'Toit ajouté'); return id;
  }
  // sous le toit 1, ou sans toit : son propre toit s'en va
  if (s0 && s0.id !== T1?.id) L = retirer(L, s0.id);
  if (v === 'main' && m) rep(p.bas ? { ...etendre(m, {}, 1), avec: [...new Set([...(m.avec || []), p.rs[0]])] } : etendre(m, boite([m, p.b]), m.type === '2p'));
  else if (s0 && s0.id === T1?.id && m && p.bas) rep({ ...m, avec: (m.avec || []).filter(r => !p.rs.includes(r)) });
  poser(L, T1 ? [T1.id] : [], v === 'main' ? 'Le toit 1 couvre aussi cette partie' : 'Toit retiré'); return T1?.id || null;
}
/** Après travaux, un toit existant n'est pas effacé : il est à démolir. */
export const retirer = (L, id) => { const s = L.find(x => x.id === id); return phase() === 'projet' && s?.ph === 'garde' ? L.map(x => x === s ? { ...x, ph: 'demol' } : x) : L.filter(x => x !== s) };

/** Murs d'une partie plus basse qui montent jusqu'au toit du corps principal : [nom, hauteur au plus bas]. */
export const montent = () => (roofGeom()?.parts || []).flatMap(p => p.G.plus.filter(q => q.bas > q.z + .3).map(q => [q.a.name, q.bas, num(p.r)]));

// ------------------------------------------------------------------ comment les toits se rejoignent
const aire = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
/** Côté de a qui touche b, ou ''. */
const touche = (a, b) => { const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), oy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0), e = .45; return ox > .3 && Math.abs(a.y0 - b.y1) < e ? 'y0' : ox > .3 && Math.abs(a.y1 - b.y0) < e ? 'y1' : oy > .3 && Math.abs(a.x0 - b.x1) < e ? 'x0' : oy > .3 && Math.abs(a.x1 - b.x0) < e ? 'x1' : '' };
const haut = (Q, x, y) => { const pn = panAt(Q, x, y); return pn ? zOn(pn, x, y) : null };
/** Autres toits que celui-ci rencontre : { s, t: 'croise' | 'contre' (il s'appuie dessous) | 'porte' (l'autre s'appuie contre lui) | 'bord', e: place sous l'autre toit (m) }. */
export function voisins(s, G = roofGeom()) {
  const g = id => G?.parts.find(p => p.r === id)?.G, a = g(s.id); if (!a) return [];
  return toits().filter(y => y.id !== s.id).map(y => {
    const b = g(y.id); if (!b) return null; const d = b.zb - a.zb, c = touche(s, y), o = aire(s, y);
    if (Math.abs(d) <= .3) return o > .5 ? { s: y, t: 'croise' } : c ? { s: y, t: 'bord' } : null;
    if (!c && o < .5) return null; if (d < 0) return { s: y, t: 'porte' };
    // le long du mur commun, hauteur libre entre les deux toits
    let e = null; const k = c && c[0] === 'y' ? ['x', 'y'] : ['y', 'x'], m0 = Math.max(s[k[0] + 0], y[k[0] + 0]), m1 = Math.min(s[k[0] + 1], y[k[0] + 1]), sg = c[1] === '0' ? 1 : -1;
    if (c) for (let i = 0; i <= 12; i++) { const u = m0 + .05 + (m1 - m0 - .1) * i / 12, pt = v => k[0] === 'x' ? [u, v] : [v, u], p = haut(a, ...pt(s[c] + sg * .03)), q = haut(b, ...pt(y[k[1] + (c[1] === '0' ? 1 : 0)] - sg * .03)); if (p != null && q != null) e = Math.min(e ?? 1e9, q - b.th - p) }
    return { s: y, t: 'contre', e };
  }).filter(Boolean);
}
/** Phrase qui dit comment un toit rejoint les autres : [résumé, texte]. */
export function joint(s, T1 = toit1()) {
  const V = voisins(s), par = t => V.filter(v => v.t === t), le = L => (L.length > 1 ? 'les toits ' : 'le toit ') + liste(L.map(v => num(v.s.id))), cap = t => t[0].toUpperCase() + t.slice(1), o = [];
  if (toits().length < 2) return ['Un seul toit', 'Un seul toit pour toute la maison.'];
  for (const v of par('contre')) o.push(v.e != null && v.e < 0 ? `Il monte dans le toit ${num(v.s.id)} : les deux se croisent.` : `Il s'appuie contre le mur, ${v.e != null ? fz(v.e) + ' ' : ''}sous le toit ${num(v.s.id)}.`);
  const C = par('croise'), D = par('porte'), B = par('bord');
  if (C.length) o.push(`Il croise ${le(C)}. L'app place toute seule les creux où l'eau s'écoule entre les deux.`);
  if (D.length) o.push(`${cap(le(D))} ${D.length > 1 ? 's\'appuient' : 's\'appuie'} contre ses murs.`);
  if (B.length) o.push(`Il touche ${le(B)}, à la même hauteur de murs.`);
  const r = par('contre').length ? 'Contre le mur, sous le toit ' + num(par('contre')[0].s.id) : C.length ? 'Croise ' + le(C) : D.length ? 'Le toit du haut' : B.length ? 'Bord à bord' : 'Séparé des autres';
  return [r, o.join(' ') || 'Il ne touche aucun autre toit.'];
}

// ------------------------------------------------------------------ ce qui reste à voir
/** Surface de vide couverte par un toit rectangulaire (m²). */
export const vide = s => { const M = contour(s); return M.length ? (s.x1 - s.x0) * (s.y1 - s.y0) - M.reduce((a, P) => a + polyArea(P), 0) : 0 };
/** Ce qui ne va pas avec une fenêtre de toit, ou ''. */
export function fenErr(w, G = roofGeom()) {
  const pn = G?.pans.find(p => p.r === (w.r || 'main') && p.li === w.pan); if (!pn) return 'Cette fenêtre de toit n\'est plus sur un toit.';
  const c = winCorners(G, w); if (!c || !c.every(q => inPoly2([q[0], q[1]], pn.P))) return 'La fenêtre sort du pan du toit.';
  const h = c.map(q => panAt(G, q[0], q[1])).find(q => q && q !== pn && q.r !== pn.r); return h ? `La fenêtre passe sous le toit ${num(h.r)}.` : '';
}
/** Essaie un réglage sans l'enregistrer. */
const essai = (id, patch, f) => { const L = ROOFLIVE.secs; ROOFLIVE.secs = editable().map(x => x.id === id ? { ...x, ...patch } : x); try { return f(secById(id)) } finally { ROOFLIVE.secs = L } };
/** Plus grande valeur entre a et b qui convient, à p près. */
const cherche = (a, b, p, ok) => { if (!ok(a)) return null; while (b - a > p) { const m = (a + b) / 2; if (ok(m)) a = m; else b = m } return Math.floor(a / p + 1e-6) * p };
/** Alertes : { t: texte, b: bouton, f: correction, o: ligne à ouvrir }. */
export function soucis() {
  const G = roofGeom(), P = parties(), T = toits(), T1 = toit1(P, T), o = [], put = (id, patch, msg) => saveSecs(editable().map(x => x.id === id ? { ...x, ...patch } : x), msg);
  for (const p of P) if (!toitDe(p, T1, T)) o.push({ t: `« ${p.n} » n'a pas de toit.`, b: 'Lui mettre un toit', f: () => choisirToit(p.k, 'own') });
  for (const s of T) for (const v of voisins(s, G)) {
    const n = num(s.id), m = num(v.s.id);
    if (v.t === 'contre' && v.e != null && v.e < -.01) o.push({ t: `Le toit ${n} monte ${fz(-v.e)} trop haut : il entre dans le toit ${m}.`, b: `Baisser le toit ${n}`, f: () => {
      const e = patch => essai(s.id, patch, x => voisins(x).find(q => q.s.id === v.s.id)?.e ?? -1) > .02, z = base(s).z, pe = s.type === 'plat' ? null : cherche(3, +s.pente, .5, q => e({ pente: q })), zb = pe == null ? cherche(Math.max(1, z - 3), z, .05, q => e({ zb: q, ...(s.type === 'plat' ? {} : { pente: 3 }) })) : null;
      put(s.id, pe != null ? { pente: pe } : { zb: r2(zb ?? z - 1), ...(s.type === 'plat' ? {} : { pente: 3 }) }, 'Toit abaissé'); return s.id;
    } });
    if (v.t === 'croise' && T1 && v.s.id === T1.id && s.type !== 'plat' && v.s.type !== 'plat') {
      const a = G.parts.find(p => p.r === s.id).G, b = G.parts.find(p => p.r === T1.id).G, d = a.ridge - b.ridge;
      if (d > .02) o.push({ t: `Le toit ${n} dépasse le haut du toit ${m} de ${fz(d)}.`, b: `Aligner le toit ${n}`, f: () => { const run = (a.ridge - a.zb - a.th) / a.t, h = b.ridge - a.zb - a.th; put(s.id, { pente: Math.max(3, Math.floor(Math.atan(h / run) / RAD * 100) / 100) }, 'Toit aligné'); return s.id } });
    }
  }
  for (const p of G?.parts || []) for (const q of p.G.plus) { const h = q.bas - (elevs()[q.a.lvl] ?? 0); if (h < 2) o.push({ t: `Le toit ${num(p.r)} descend à ${fz(h)} sur « ${q.a.name} » : trop bas pour y tenir debout.`, b: `Régler le toit ${num(p.r)}`, f: () => p.r }) }
  for (const w of roofWins()) { const e = fenErr(w, G); if (e) o.push({ t: e, b: 'La déplacer', w: w.id }) }
  return o;
}
