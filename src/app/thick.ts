// @ts-nocheck
/* Épaisseur réelle des murs.
   Une pièce est dessinée par ses côtés ; on en déduit les murs :
   - façade (côté qui ne touche aucune autre pièce intérieure) : le côté est la FACE INTÉRIEURE du mur,
     l'épaisseur de façade du niveau part vers l'extérieur (on mesure une pièce de l'intérieur) ;
   - mur entre deux pièces : épaisseur des murs intérieurs du niveau, prise sur la pièce la plus récente (`rk`), ou
     centrée sur le côté commun pour les maisons dessinées avant la passe 6 ;
   - mur tracé à la main posé sur un côté : centré, avec sa propre épaisseur (il remplace les deux cas ci-dessus).
   Enveloppe (level.shell, contours des faces intérieures des façades) : les façades suivent l'enveloppe et non plus
   les pièces. Une pièce qui donne sur un espace vide de l'enveloppe y a une cloison ; supprimer une pièce laisse la façade.
   On en tire : les bandes de mur à dessiner, le contour extérieur (cotes hors-tout), la position des baies
   dans l'épaisseur, et le contour net de chaque pièce (faces intérieures : cotes et surfaces réelles). */
import { inState, phase, wPh } from './phase';
import { C, S, axSides, brut, isPoly, r3, roomIn, roomsOf, rpts } from './state';
import { WT, wallsOf } from './walls';
import { faces, inPoly, labelPt, orient, polyArea, segDist, simplify } from './geom';
import { V } from './vars';

export const DEF = { ext: .3, int: .1 };
/** Épaisseurs du niveau : façades et murs intérieurs (m). */
export const thick = l => ({ ext: l && +l.ext > 0 ? +l.ext : DEF.ext, int: l && +l.int > 0 ? +l.int : DEF.int });

const EPS = .004;
const same = (p, q) => Math.abs(p[0] - q[0]) <= EPS && Math.abs(p[1] - q[1]) <= EPS;
const K = p => Math.round(p[0] * 200) + ',' + Math.round(p[1] * 200);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const crs = (a, b) => a[0] * b[1] - a[1] * b[0];
const wt = w => Math.max(+w.t || WT[w.k]?.t || .07, .02);

/** Côtés d'un contour orienté, coupés aux points posés dessus. n : normale vers l'intérieur de la pièce. */
function splitSides(P, pts) {
  const out = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < EPS) continue;
    const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1], u[0]], ts = [0, 1];
    for (const q of pts) if (segDist(q, a, b) <= EPS) { const t = ((q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1]) / L; if (t > 1e-6 && t < 1 - 1e-6) ts.push(t) }
    ts.sort((x, y) => x - y);
    for (let k = 0; k + 1 < ts.length; k++) if ((ts[k + 1] - ts[k]) * L > EPS) out.push({ a: [a[0] + (b[0] - a[0]) * ts[k], a[1] + (b[1] - a[1]) * ts[k]], b: [a[0] + (b[0] - a[0]) * ts[k + 1], a[1] + (b[1] - a[1]) * ts[k + 1]], u, n });
  }
  return out;
}
/** Mur tracé qui recouvre un morceau de côté (même direction, à 2 cm près). */
function coverWall(ws, s) {
  const m = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2];
  return ws.find(w => { const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); if (L < EPS) return false; const c = Math.abs(crs([(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], s.u)); return c < .02 && segDist(m, w.a, w.b) < .02 });
}
/** Intersection des droites (p + t·u) et (q + s·v) ; null si parallèles. */
function meet(p, u, q, v) { const d = crs(u, v); if (Math.abs(d) < 1e-6) return null; const t = crs(sub(q, p), v) / d; return [p[0] + u[0] * t, p[1] + u[1] * t] }
/** Point de départ (ou d'arrivée) d'une bande décalée de `o` le long de la normale `m`, raccordée au côté voisin décalé de `o2`. */
function joint(v, e, o, nb, o2, start) {
  const p = [v[0] + e.m[0] * o, v[1] + e.m[1] * o];
  if (!nb) return p;
  const q = [v[0] + nb.m[0] * o2, v[1] + nb.m[1] * o2], x = meet(p, e.u, q, nb.u);
  if (!x || Math.hypot(x[0] - v[0], x[1] - v[1]) > 3 * Math.max(Math.abs(o), Math.abs(o2), .05)) return p;
  return x;
}

/** Où passe un côté de contour P dans le sens de sa normale extérieure m : 0 d'un bord de la pièce, 1 de l'autre. Suit la pièce si on la déplace ou l'agrandit. */
export function rangCote(P, a, m) { const D = P.map(p => p[0] * m[0] + p[1] * m[1]), lo = Math.min(...D), hi = Math.max(...D); return hi - lo < EPS ? 1 : (a[0] * m[0] + a[1] * m[1] - lo) / (hi - lo) }
/** Côtés sans mur d'une pièce (`nu` : [{ m, p, d }]) : mur supprimé, ou jamais posé là. On y passe librement, aucun mur du niveau n'y revient ; `d` : la place qu'il prenait dans la pièce.
    Pendant un geste, V.drag.nu les donne avant qu'ils soient notés. */
export const nuDe = r => V.drag?.nu?.[r.id] || r.nu;
const estNu = (N, P, s) => N?.find(o => o.ou ? segDist([(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2], ...o.ou) < .005 : o.m[0] * s.m[0] + o.m[1] * s.m[1] > .999 && Math.abs(rangCote(P, s.a, s.m) - o.p) < .02);

/** Pièce dont le contour change (coupée, réunie) : ses côtés sans mur qui ne sont plus au même endroit sont oubliés. */
export function nuSuit(R, r) {
  const N = R.flatMap(q => (q.nu || []).map(o => ({ o, q: orient(simplify(rpts(q))) }))); if (!N.length) return r.nu ? { ...r, nu: undefined } : r;
  const P = orient(simplify(rpts(r))), nu = [];
  for (const { o, q } of N) q.forEach((a, i) => { const b = q[(i + 1) % q.length], l = Math.hypot(...sub(b, a)) || 1, m = [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; if (m[0] * o.m[0] + m[1] * o.m[1] < .999 || Math.abs(rangCote(q, a, m) - o.p) > .02) return;
    P.forEach((c, j) => { const d = P[(j + 1) % P.length], k = Math.hypot(...sub(d, c)) || 1, v = [(d[1] - c[1]) / k, (c[0] - d[0]) / k]; if (v[0] * m[0] + v[1] * m[1] < .999 || Math.abs((c[0] - a[0]) * m[0] + (c[1] - a[1]) * m[1]) > .01) return; if (segDist([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], c, d) > .01 && segDist([(c[0] + d[0]) / 2, (c[1] + d[1]) / 2], a, b) > .01) return; const p = Math.round(rangCote(P, c, m) * 1e5) / 1e5; if (!nu.some(x => x.p === p && x.m + '' === o.m + '')) nu.push({ ...o, p }) }) });
  return { ...r, nu: nu.length ? nu : undefined };
}

const memo = new Map();
/** Modèle des murs d'un niveau (mis en cache tant que pièces, murs et épaisseurs ne changent pas). `coupes` : points où couper les côtés en plus, pour comparer deux états. */
/** Enveloppe de façades d'un niveau (liste de contours), ou []. */
export const shellOf = lid => { const l = C.levels[lid]; return l && Array.isArray(l.shell) ? l.shell.filter(P => Array.isArray(P) && P.length >= 3) : [] };
export function wallModel(lid, rs = roomsOf(lid), ws = wallsOf(lid), sh = shellOf(lid), coupes = []) {
  const l = C.levels[lid], T = thick(l);
  const hidR = sh.length ? Object.values(C.rooms).filter(r => r.lvl === lid && !roomIn(r) && r.type !== 'exterieur').map(rpts) : [];
  // murs tracés absents de l'état affiché (démolis en projet, à construire en existant) : sur un côté de pièce, il n'y a pas de mur
  const hid = Object.values(C.walls || {}).filter(w => w.lvl === lid && !inState(wPh(w)));
  // pièces à démolir : leurs voisines gardent leurs cotes intérieures, le mur qui reste s'épaissit de l'autre côté
  const dem = phase() !== 'projet' ? [] : Object.values(C.rooms).filter(r => r.lvl === lid && r.ph === 'demol' && r.type !== 'exterieur' && !rs.some(q => q.id === r.id));
  const hier = rs.some(r => r.fe) ? dAvant(lid) : [];
  const key = JSON.stringify([hier, rs.map(age), dem.map(r => [r.id, rpts(r), r.rk, r.dr, r.col, nuDe(r), rs.filter(q => q.ph === 'neuf').map(q => q.id)]), T, rs.map(r => [r.id, r.type === 'exterieur', rpts(r), r.rk, r.dr, r.col, nuDe(r)]), ws.map(w => [w.id, w.a, w.b, w.t, w.k, w.cal]), hid.map(w => [w.id, w.a, w.b, w.t, w.cal, w.ph]), sh, hidR, coupes]);
  const mk = lid + phase(), hit = memo.get(mk); if (hit && hit.key === key) return hit.m;
  let m; try {
    let tenu = null;
    if (dem.length) { const ids = new Set(dem.map(r => r.id)), P = dem.flatMap(rpts); coupes = [...coupes, ...P];
      const nr = Object.values(C.rooms).filter(r => r.lvl === lid && !roomIn(r) && r.type !== 'exterieur' && !ids.has(r.id)).map(rpts);
      const m0 = build([...rs.filter(r => r.ph !== 'neuf'), ...dem], ws, T, hid, sh, sh.length ? nr : [], coupes), vus = couverts(m0, ws);
      // mur tracé d'avant, sans côté choisi, en façade : la pièce s'arrête là où il est dessiné
      m0.couv = vus; const sol = {};
      for (const s of m0.all) if (s.out && s.rid && s.w && s.w.cal == null) { const q = sol[s.rid] ||= solNet(m0, rs.find(r => r.id === s.rid) || C.rooms[s.rid], m0.net[s.rid], ws), c = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2], D = [];
        q.forEach((a, k) => { const b = q[(k + 1) % q.length], e = sub(b, a), z = crs(s.n, e); if (Math.abs(z) < 1e-6) return; const t = crs(sub(a, c), e) / z, x = crs(sub(a, c), s.n) / z; if (x > -1e-6 && x < 1 + 1e-6 && t > -.4) D.push(t) });
        if (D.length) s.d = r3(Math.min(...D)) }
      tenu = { ids, all: m0.all, free: m0.free } }
    m = build(rs, ws, T, hid, sh, hidR, hier.length ? [...coupes, ...hier.flatMap(x => x.P)] : coupes, tenu, hier); m.free = new Map([...m.free, ...freeShifts(m, rs, ws)]); m.couv = couverts(m, ws);
    // mur qui longeait la pièce démolie et une autre : il reste où il était
    if (tenu) for (const f of m.fac) if (f.w && f.w.cal == null && !m.couv.has(f.w.id)) m.free.set(f.w.id, f.m.map(k => k * (f.o0 + f.o1) / 2)) } catch (e) { console.warn('Calcul des murs impossible', lid, e); m = plain(rs, T); m.couv = new Set() }
  memo.set(mk, { key, m }); return m;
}
/** Repli si le calcul des murs échoue (audit passe 4, Q1) : chaque côté de pièce devient un mur simple, sans façade.
    La maison s'ouvre et se corrige toujours ; `failed` prévient l'utilisateur sur le plan. */
function plain(rs, T) {
  const inner = [], seen = new Set(), net = {}, outer = [];
  for (const r of rs) {
    if (r.type === 'exterieur') continue;
    const P = orient(rpts(r)); net[r.id] = P; outer.push(...P);
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = [K(a), K(b)].sort().join('|');
      if (!(L >= EPS) || seen.has(k)) continue; seen.add(k); inner.push({ a, b, t: T.int, u: [(b[0] - a[0]) / L, (b[1] - a[1]) / L], rid: r.id });
    }
  }
  return { T, fac: [], inner, onFac: new Set(), net, outer, all: [], free: new Map(), failed: true };
}

/** Part du mur commun prise sur la pièce de rang a, face à la pièce de rang b (`rk`, posé à la création, voir rang).
    La plus ancienne garde sa mesure, le mur se prend en entier sur l'autre. À rang égal (pièce coupée en deux) ou sans rang
    (maisons dessinées avant la passe 6), le mur reste centré : leurs mesures et leurs surfaces ne changent pas. */
const part = (a, b) => a === b ? .5 : a == null ? 0 : b == null ? 1 : a < b ? 0 : 1;
/** Rang d'une pièce qu'on crée : après toutes celles du niveau. */
export const rang = lid => Math.max(0, ...roomsOf(lid).map(r => +r.rk || 0)) + 1;
/** Ce qu'on note sur toute pièce qu'on crée : son rang, `dr` (ses murs restent droits quand elle dépasse d'une voisine), et après travaux `fe` :
    posée contre une façade d'aujourd'hui, elle la garde à son épaisseur. Les pièces créées avant n'ont pas `fe` : leurs mesures ne changent pas. */
export const neuve = lid => ({ rk: rang(lid), dr: 1, ...(phase() === 'projet' ? { fe: 1 } : {}) });
/** Âge d'une pièce pour ce calcul : 0 la maison d'aujourd'hui, 1 ajoutée après travaux puis gardée, 2 à créer. */
const age = r => !r?.fe ? 0 : r.ph === 'garde' ? 1 : 2;
/** Contours des pièces d'aujourd'hui, avec leurs mesures d'avant travaux. */
const dAvant = lid => Object.values(C.rooms).filter(r => r.lvl === lid && r.type !== 'exterieur' && r.ph !== 'neuf' && !r.ne).map(r => ({ id: r.id, P: rpts(brut(r)) }));

/** `tenu` : les murs tels qu'ils étaient avec les pièces à démolir (`ids`). La face intérieure des pièces qui restent ne bouge pas. */
function build(rs, ws, T, hid = [], sh = [], hidR = [], coupes = [], tenu = null, hier = []) {
  const ins = rs.filter(r => r.type !== 'exterieur').map(r => ({ r, P: orient(simplify(rpts(r))) })).filter(x => x.P.length >= 3 && polyArea(x.P) > 1e-4);
  const SH = sh.map(P => orient(simplify(P))).filter(P => P.length >= 3 && polyArea(P) > 1e-4);
  const pts = [...ins.flatMap(x => x.P), ...ws.flatMap(w => [w.a, w.b]), ...hid.filter(w => wPh(w) === 'demol').flatMap(w => [w.a, w.b]), ...SH.flat(), ...coupes, ...ins.flatMap(x => (nuDe(x.r) || []).flatMap(o => o.ou || []))];
  const all = [];
  for (const x of ins) for (const s of splitSides(x.P, pts)) all.push({ ...s, rid: x.r.id });
  if (SH.length) {
    // enveloppe : vide de l'enveloppe (hors pièces, hors parties démolies ou pas encore construites)
    const inSh = p => SH.some(P => inPoly(P, p[0], p[1])) && !hidR.some(P => inPoly(P, p[0], p[1])), inRm = p => ins.some(x => inPoly(x.P, p[0], p[1]));
    const mid = s => [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2], off = (p, n, d) => [p[0] + n[0] * d, p[1] + n[1] * d];
    const own = new Set(all.map(s => K(s.a) + '>' + K(s.b)));
    // façades de l'enveloppe là où aucune pièce ne les longe
    for (const P of SH) for (const s of splitSides(P, pts)) { if (own.has(K(s.a) + '>' + K(s.b))) continue; const q = off(mid(s), s.n, .01); if (!inSh(q) || inRm(q)) continue; all.push({ ...s, rid: null, sh: true, fa: true }) }
    // côté de pièce qui donne sur le vide de l'enveloppe : le vide est « en face », c'est donc une cloison
    const dirs = new Set(all.map(s => K(s.a) + '>' + K(s.b)));
    for (const s of all.slice()) { if (s.rid == null || dirs.has(K(s.b) + '>' + K(s.a))) continue; const q = off(mid(s), s.n, -.01); if (inSh(q) && !inRm(q)) all.push({ a: s.b, b: s.a, u: [-s.u[0], -s.u[1]], n: [-s.n[0], -s.n[1]], rid: null, sh: true }) }
  }
  // un morceau de côté parcouru en sens inverse par une autre pièce est un mur intérieur ; sinon c'est une façade
  const dir = new Map(); for (const s of all) dir.set(K(s.a) + '>' + K(s.b), s);
  for (const s of all) { s.out = !dir.has(K(s.b) + '>' + K(s.a)); s.m = [-s.n[0], -s.n[1]]; s.w = coverWall(ws, s); s.gap = !s.out && !s.w && !!coverWall(hid, s) }
  // côté sans mur : ouvert des deux côtés s'il est commun ; en façade, un mur à démolir laisse aussi le passage après travaux
  const PN = new Map(ins.filter(x => nuDe(x.r)?.length).map(x => [x.r.id, x])), demolis = hid.filter(w => wPh(w) === 'demol');
  for (const s of all) if (!s.w) { const x = PN.get(s.rid), o = x && estNu(nuDe(x.r), x.P, s); if (o) { s.nu = o.d; if (!s.out) { s.gap = true; dir.get(K(s.b) + '>' + K(s.a)).gap = true } } else if (s.out && demolis.length) { const w = coverWall(demolis, s); if (w) { const d = sub(w.b, w.a); s.nu = w.cal == null ? 0 : (1 - w.cal * Math.sign(d[0] * s.m[1] - d[1] * s.m[0])) * wt(w) / 2 } } }
  // part du mur commun prise sur chaque pièce : la moitié, sauf si leurs rangs diffèrent (audit passe 6, T2)
  const rk = new Map(ins.map(x => [x.r.id, x.r.rk])), T0 = s => s.w ? wt(s.w) : s.gap ? 0 : s.fe ? T.ext : T.int;
  // pièce ajoutée après travaux contre une façade d'aujourd'hui : ce mur garde son épaisseur, prise en entier sur la nouvelle pièce
  const AGE = new Map(ins.map(x => [x.r.id, age(x.r)])), hors = (s, k) => [(s.a[0] + s.b[0]) / 2 + s.m[0] * k, (s.a[1] + s.b[1]) / 2 + s.m[1] * k], occupe = (p, id) => hier.some(h => h.id !== id && inPoly(h.P, p[0], p[1]));
  if (hier.length) for (const s of all) if (!s.out && AGE.get(s.rid) && !s.fe) { const v = dir.get(K(s.b) + '>' + K(s.a)); if ((v.rid == null ? v.fa : AGE.get(v.rid) < AGE.get(s.rid)) && !occupe(hors(v, .05), v.rid)) { s.fe = v.fe = 1; s.neuf = 1 } }
  for (const s of all) if (!s.out) { const v = dir.get(K(s.b) + '>' + K(s.a)); s.v = v; s.d = T0(s) * (s.rid == null || v.rid == null ? (rk.get(s.rid ?? v.rid) == null ? .5 : s.rid == null ? 1 : 0) : part(rk.get(s.rid), rk.get(v.rid))); if (s.fe && !s.w && !s.gap) s.d = s.neuf ? T.ext : 0; if (s.gap && s.nu != null) s.d = s.nu }
  const avant = s => { if (!tenu || s.rid == null) return null; const m = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2]; return tenu.all.find(p => p.rid === s.rid && p.u[0] * s.u[0] + p.u[1] * s.u[1] > .999 && segDist(m, p.a, p.b) < EPS) };
  // un mur tracé reste droit : s'il longe plusieurs pièces, toutes suivent le plus long morceau ; en bord de maison, il reste centré
  const free = new Map();
  for (const w of new Set(all.filter(s => s.w && !s.out).map(s => s.w))) {
    const S = all.filter(s => s.w === w), t = wt(w), n = [w.a[1] - w.b[1], w.b[0] - w.a[0]], sg = s => Math.sign(s.n[0] * n[0] + s.n[1] * n[1]), len = s => Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
    let c = 0; if (!S.some(s => s.out)) { const A = new Map(); for (const s of S) { const q = Math.round((s.d - t / 2) * sg(s) * 1e4) / 1e4; A.set(q, (A.get(q) || 0) + len(s)) } c = [...A].sort((x, y) => y[1] - x[1])[0][0] }
    if (tenu?.all.some(p => p.w === w)) { const f = tenu.free.get(w.id) || [0, 0]; c = (f[0] * n[0] + f[1] * n[1]) / Math.hypot(n[0], n[1]) }
    if (w.cal != null) c = w.cal * t / 2; // côté choisi au tracé
    for (const s of S) if (!s.out) s.d = t / 2 + c * sg(s);
    if (Math.abs(c) > 1e-4) { const L = Math.hypot(n[0], n[1]); free.set(w.id, [n[0] / L * c, n[1] / L * c]) }
  }
  // une pièce créée à la place d'une pièce démolie prend le mur commun sur elle
  if (tenu) for (const s of all) if (!s.out && !s.w) { const p = avant(s); if (p && !p.out && tenu.ids.has(p.v?.rid)) { s.d = p.d; if (s.v) s.v.d = Math.max(0, T0(s) - p.d) } }
  // bandes de façade : de o0 à o1 le long de la normale extérieure m
  const fac0 = all.filter(s => s.out);
  // en bord de maison, tout mur part vers l'extérieur depuis le bord de la pièce : le mur tracé avec son épaisseur, sinon celle des façades
  // un mur tracé avec son côté (cal) reste où il a été dessiné, même quand une pièce se ferme contre son autre face
  for (const s of fac0) { s.o0 = 0; s.o1 = s.w ? wt(s.w) : T.ext; if (s.w && s.w.cal != null) { const d = sub(s.w.b, s.w.a), k = s.w.cal * Math.sign(d[0] * s.m[1] - d[1] * s.m[0]); s.o0 = r3((k - 1) * s.o1 / 2); s.o1 = r3((k + 1) * s.o1 / 2) } }
  // pièce qui dépasse de sa voisine : son mur de façade continue droit, au ras du mur commun, et la mesure tapée vaut sur toute la pièce.
  // Seulement pour les pièces créées depuis (`dr`) : celles d'avant gardent leur dessin et leurs mesures.
  const dr = new Set(ins.filter(x => x.r.dr).map(x => x.r.id));
  // pièce ajoutée après travaux dont l'appui est démoli : la façade gardée reste où elle était, la mesure de la nouvelle pièce aussi
  if (hier.length) for (const s of fac0) if (AGE.get(s.rid) && s.nu == null && occupe(hors(s, .05), s.rid) && !occupe(hors(s, -.05), s.rid)) { if (s.w?.cal != null) { s.kd = -s.o0; continue } s.kd = s.w ? wt(s.w) : T.ext; s.o0 = -s.kd; s.o1 = 0 }
  for (const s of fac0) if (dr.has(s.rid) && s.w?.cal == null && !s.kd) {
    const L = all.filter(p => p.rid === s.rid && (p.kd || !p.out && p.d > 0) && p.u[0] * s.u[0] + p.u[1] * s.u[1] > .999 && Math.abs(crs(sub(p.a, s.a), s.u)) < EPS).sort((p, q) => Math.min(Math.hypot(...sub(p.b, s.a)), Math.hypot(...sub(p.a, s.b))) - Math.min(Math.hypot(...sub(q.b, s.a)), Math.hypot(...sub(q.a, s.b))));
    if (L.length) { const d = L[0].kd || L[0].d; s.o0 = -d; s.o1 = r3(s.o1 - d) }
  }
  if (tenu) for (const s of fac0) if (s.w?.cal == null && s.nu == null) { const p = avant(s); if (p) { s.o1 = r3((s.w ? wt(s.w) : T.ext) - p.d); s.o0 = -p.d } }
  // pièce fermée contre les murs d'une voisine (`col`, voir vides.ts) : les petits côtés qui passent dans l'épaisseur de ces murs y restent, sans déborder à l'angle
  const col = new Set(ins.filter(x => x.r.col).map(x => x.r.id));
  if (col.size) for (const s of fac0) if (!s.w && col.has(s.rid)) { const h = (s.o0 + s.o1) / 2, q = [(s.a[0] + s.b[0]) / 2 + s.m[0] * h, (s.a[1] + s.b[1]) / 2 + s.m[1] * h]; s.net = ins.some(x => x.r.id !== s.rid && x.P.some((p, i) => segDist(q, p, x.P[(i + 1) % x.P.length]) < T.ext)) }
  // morceaux alignés de même épaisseur : un seul tronçon (pas de couture dans les hachures)
  // petit côté qui ne fait que traverser l'épaisseur d'un mur déjà là (la pièce suit les lignes de murs d'épaisseurs ou de côtés différents) : ce mur est déjà dessiné, rien à ajouter
  const bandes = [...ws.map(w => { const d = sub(w.b, w.a), l = Math.hypot(...d) || 1, t = wt(w), c = (w.cal || 0) * t / 2, f = fac0.find(f => f.w === w); return { w, a: w.a, u: [d[0] / l, d[1] / l], n: f ? f.m : [-d[1] / l, d[0] / l], l, lo: f ? f.o0 : c - t / 2, hi: f ? f.o1 : c + t / 2, e: .005 } }),
    ...fac0.filter(f => !f.w).map(f => ({ rid: f.rid, a: f.a, u: f.u, n: f.m, l: Math.hypot(...sub(f.b, f.a)), lo: f.o0, hi: f.o1, e: T.ext + .005 }))];
  const tient = (B, p, k = 0) => { const d = sub(p, B.a), x = d[0] * B.u[0] + d[1] * B.u[1], y = d[0] * B.n[0] + d[1] * B.n[1]; return x > -B.e - k && x < B.l + B.e + k && y > B.lo - .005 && y < B.hi + .005 };
  // de même pour un côté posé sur l'autre face d'un mur tracé, dont l'épaisseur est déjà derrière lui
  // il peut dépasser ce mur à un angle, dans l'épaisseur du mur suivant
  const derriere = (B, s) => {
    if (!B.w || !col.has(s.rid) || Math.abs(crs(B.u, s.u)) > .01) return false; const L = Math.hypot(...sub(s.b, s.a)), at = x => [s.a[0] + s.u[0] * x, s.a[1] + s.u[1] * x], la = p => tient(B, p) && tient(B, [p[0] + s.m[0] * .02, p[1] + s.m[1] * .02]); if (!la(at(L / 2))) return false;
    for (let x = 0; x < L + .02; x += .02) { const p = at(Math.min(x, L)); if (!la(p) && !bandes.some(q => tient(q, p, B.hi - B.lo) && Math.abs(crs(q.u, s.u)) > .1)) return false }
    return true;
  };
  const traverse = (B, s) => Math.abs(crs(B.u, s.u)) > .1 && (B.w ? all.some(q => q.rid === s.rid && q.w === B.w) : col.has(s.rid) && rk.get(B.rid) < rk.get(s.rid));
  const nuls = fac0.filter(s => {
    if (s.w || !dr.has(s.rid)) return false; const D = bandes.find(B => derriere(B, s));
    if (D) { const d = sub(D.a, s.a), o = d[0] * s.m[0] + d[1] * s.m[1], k = Math.sign(D.n[0] * s.m[0] + D.n[1] * s.m[1]); s.jo = [o + k * D.lo, o + k * D.hi].sort((x, y) => x - y); return true } // où est ce mur, pour le biais qui s'y raccorde
    // d'un mur à l'autre s'ils se touchent : chaque point du côté est dans l'un d'eux
    const T = bandes.filter(B => traverse(B, s)), L = Math.hypot(...sub(s.b, s.a)), n = Math.ceil(L / .02); if (!T.length || L > 2.5) return false;
    for (let i = 0; i <= n; i++) { const p = [s.a[0] + (s.b[0] - s.a[0]) * i / n, s.a[1] + (s.b[1] - s.a[1]) * i / n]; if (!T.some(B => tient(B, p))) return false }
    return true;
  });
  for (const s of fac0) if (s.nu != null) { s.nul = 1; s.di = Math.max(0, s.nu); s.o0 = s.o1 = 0 }
  for (const s of nuls) if (s.nu == null) { s.nul = 1; s.di = -s.o0; s.o0 = s.o1 = 0 }
  const nxt = new Map(), prv = new Map(); for (const s of fac0) { nxt.set(K(s.a), s) }
  const joinable = (p, s) => p && s && p !== s && Math.abs(crs(p.u, s.u)) < 1e-6 && p.u[0] * s.u[0] + p.u[1] * s.u[1] > 0 && Math.abs(p.o0 - s.o0) < 1e-6 && Math.abs(p.o1 - s.o1) < 1e-6 && p.w === s.w && !p.net === !s.net && !p.nul && !s.nul;
  for (const s of fac0) { const n = nxt.get(K(s.b)); if (joinable(s, n)) prv.set(n, s) }
  const fac = [];
  for (const s of fac0) {
    if (prv.has(s) && prv.get(s) !== s) { let p = prv.get(s), g = 0; while (prv.has(p) && p !== s && g++ < 999) p = prv.get(p); if (p !== s) continue }
    const m = { ...s, bouts: [s] }; let n = nxt.get(K(m.b)), g = 0;
    while (joinable(m, n) && n !== s && g++ < 999) { m.b = n.b; m.bouts.push(n); n = nxt.get(K(m.b)) }
    fac.push(m);
  }
  const from = new Map(); for (const s of fac) from.set(K(s.a), s);
  const to = new Map(); for (const s of fac) to.set(K(s.b), s);
  for (const s of fac) {
    const bout = x => x && (x.net || s.net) && Math.abs(crs(x.u, s.u)) > .1 ? undefined : x, pv = bout(to.get(K(s.a))), nx = bout(from.get(K(s.b)));
    // un biais va jusqu'aux faces du mur tracé qui remplace ce côté
    const o = (x, i) => x && (x.jo && Math.abs(x.u[0] * s.u[0] + x.u[1] * s.u[1]) > .05 ? x.jo[i] : i ? x.o1 : x.o0);
const coin = (v, nb, start) => {
      const q = [0, 1].map(i => joint(v, s, i ? s.o1 : s.o0, nb, o(nb, i), start)), k = nb && crs(s.u, nb.u); if (!nb || Math.abs(k) < .05 || Math.abs(k) > .999) return q;
      // le contour peut suivre l'autre face du mur voisin : le biais le rejoint alors loin derrière le vrai angle
      const at = i => { const e = i ? s.o1 : s.o0, z = o(nb, i); return meet([v[0] + s.m[0] * e, v[1] + s.m[1] * e], s.u, [v[0] + nb.m[0] * z, v[1] + nb.m[1] * z], nb.u) }, X = at(0), Y = at(1), g = [s, nb].find(x => Math.min(Math.abs(x.u[0]), Math.abs(x.u[1])) > .01);
      if (!g || !X || !Y || segDist(X, g.a, g.b) > .7 || Math.hypot(...sub(X, Y)) > 3 * Math.max(s.o1 - s.o0, o(nb, 1) - o(nb, 0))) return q; return [X, Y];
    }, A = coin(s.a, pv, 1), B = coin(s.b, nx, 0);
    s.q = [A[0], B[0], B[1], A[1]];
  }
  for (let i = fac.length; i--;) if (fac[i].nul) fac.splice(i, 1);
  // murs intérieurs (une seule fois par côté commun), hors murs tracés qui se dessinent eux-mêmes
  const inner = [], seen = new Set();
  for (const s of all) if (!s.out && !s.w && !s.gap) { const k = [K(s.a), K(s.b)].sort().join('|'); if (seen.has(k)) continue; seen.add(k); const t = T0(s), c = s.d - t / 2; inner.push({ a: s.a, b: s.b, t, u: s.u, rid: s.rid, rv: s.v?.rid, s, ...(s.fe ? { fe: 1 } : {}), ...(Math.abs(c) > 1e-4 ? { sh: [s.n[0] * c, s.n[1] * c] } : {}) }) }
  // murs tracés posés sur une façade : ils font partie de la bande de façade
  const onFac = new Set(fac.filter(s => s.w).map(s => s.w.id));
  // contour net de chaque pièce : chaque côté recule vers l'intérieur de la demi-épaisseur qui lui revient
  const net = {};
  for (const x of ins) {
    const S = all.filter(s => s.rid === x.r.id);
    for (const s of S) if (s.out) s.d = s.di ?? -s.o0;
    const P = [];
    for (let i = 0; i < S.length; i++) {
      const p = S[(i + S.length - 1) % S.length], s = S[i];
      const a = [s.a[0] + s.n[0] * s.d, s.a[1] + s.n[1] * s.d], pa = [p.a[0] + p.n[0] * p.d, p.a[1] + p.n[1] * p.d];
      const x2 = meet(pa, p.u, a, s.u);
      const e = x2 || [s.a[0] + p.n[0] * p.d, s.a[1] + p.n[1] * p.d];
      P.push(e); if (!x2 && Math.abs(p.d - s.d) > 1e-4) P.push(a);
      p.nb = e; s.na = x2 || a; // coins du mur du côté de cette pièce
    }
    net[x.r.id] = simplify(P);
  }
  // mur non centré : dessiné par ses deux moitiés, taillées aux angles des pièces ; ailleurs, le trait dépasse d'une demi-épaisseur
  const N = Object.values(net), into = p => N.some(P => inPoly(P, p[0], p[1]));
  for (const i of inner) {
    const s = i.s; delete i.s; if (rk.get(s.rid) == null && rk.get(s.v.rid) == null) continue;
    i.qs = [s, s.v].map(x => [x.a, x.b, x.nb || [x.b[0] + x.n[0] * x.d, x.b[1] + x.n[1] * x.d], x.na || [x.a[0] + x.n[0] * x.d, x.a[1] + x.n[1] * x.d]]);
    const sh = i.sh || [0, 0], h = i.t / 2 * .9, tip = (p, k) => [1, -1].some(z => into([p[0] + sh[0] + (i.u[0] * k - i.u[1] * z) * h, p[1] + sh[1] + (i.u[1] * k + i.u[0] * z) * h])) ? 0 : i.t / 2;
    i.e = [tip(i.a, -1), tip(i.b, 1)];
  }
  // contour extérieur : points des bandes (pour les cotes hors-tout)
  const outer = fac.flatMap(s => [s.q[2], s.q[3]]);
  return { T, fac, inner, onFac, net, outer, all, free };
}

/** P est-il un rectangle, aux coins coupés ou non ? Tous ses sommets sont sur les bords de sa boîte, sans creux. */
const estRect = P => { P = orient(simplify(P)); const X = P.map(p => p[0]), Y = P.map(p => p[1]), x = [Math.min(...X), Math.max(...X)], y = [Math.min(...Y), Math.max(...Y)]; return P.every((p, i) => (x.some(v => Math.abs(v - p[0]) < .003) || y.some(v => Math.abs(v - p[1]) < .003)) && crs(sub(p, P.at(i - 1)), sub(P[(i + 1) % P.length], p)) > -.001) && polyArea(P) > .5 * (x[1] - x[0]) * (y[1] - y[0]) };
/** Tours que fait le contour P autour d'un point : 1 dedans, 0 dehors, autre chose dans une boucle à l'envers. */
const tours = (P, x, y) => P.reduce((n, a, i) => { const b = P[(i + 1) % P.length]; return (a[1] > y) === (b[1] > y) || x >= (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0] ? n : n + (b[1] > a[1] ? 1 : -1) }, 0);
const coupe = (a, b, c, d) => { const r = sub(b, a), s = sub(d, c), k = crs(r, s); if (Math.abs(k) < 1e-9) return false; const t = crs(sub(c, a), s) / k, u = crs(sub(c, a), r) / k; return t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6 };
const croisent = (P, Q) => P.some((a, i) => Q.some((c, j) => coupe(a, P[(i + 1) % P.length], c, Q[(j + 1) % Q.length])));
/** Contour qui se touche lui-même (deux espaces reliés par un trait ou un coin) : le plus grand des deux. */
function detache(P) {
  for (let i = 0; i < P.length; i++) for (let j = 0; j < P.length; j++) { const k = (j + 1) % P.length; if (i === j || i === k || segDist(P[i], P[j], P[k]) > EPS) continue;
    const tour = (a, b) => { const L = []; for (let n = a; ; n = (n + 1) % P.length) { L.push(P[n]); if (n === b) return L } }, L = [tour(i, j), tour(k, i)].map(simplify).filter(q => q.length > 2).sort((a, b) => polyArea(b) - polyArea(a)); if (L.length && L[0].length < P.length) return detache(L[0]) }
  return P;
}
/** Sol d'une pièce : son contour net N s'arrête aux murs dessinés le long de ses côtés. Un côté peut longer deux murs tracés sur des lignes différentes,
    ou passer dans l'épaisseur de l'un d'eux : ce qui se trouve dans un mur, ou derrière lui, n'est pas du sol. Une cloison au milieu de la pièce ne le change pas. */
function solNet(m, r, N, ws) {
  const P = orient(simplify(rpts(r))), E = .006, B = [], loin = r.col ? .62 : .35; // derrière un mur, à moins d'une épaisseur : ce n'est pas un placard
  const va = (a, u, n, x0, x1, lo, hi) => {
    const at = (x, y) => [a[0] + u[0] * x + n[0] * y, a[1] + u[1] * x + n[1] * y], long = p => P.some((c, i) => { const d = P[(i + 1) % P.length], L = Math.hypot(...sub(d, c)) || 1; if (Math.abs(crs(u, sub(d, c)) / L) > .01) return false;
      const y = crs(u, sub(c, a)) * crs(u, n), X = [c, d].map(q => (q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1]); const dedans = Math.sign((d[0] - c[0]) * u[0] + (d[1] - c[1]) * u[1]) * crs(u, n); return y > lo - (dedans > 0 ? loin : .02) && y < hi + (dedans < 0 ? loin : .02) && Math.min(Math.max(...X), x1) - Math.max(Math.min(...X), x0) > .02 });
    if (x1 - x0 < .02 || !long()) return; const q = k => [at(x0 + k, lo + k), at(x1 - k, lo + k), at(x1 - k, hi - k), at(x0 + k, hi - k)], z = q(E);
    if (z.some(p => inPoly(N, p[0], p[1])) || croisent(z, N) || N.some(p => inPoly(z, p[0], p[1])) || inPoly(N, ...at((x0 + x1) / 2, (lo + hi) / 2))) B.push(q(0));
  };
  for (const f of m.fac) { const X = f.q.map(p => (p[0] - f.a[0]) * f.u[0] + (p[1] - f.a[1]) * f.u[1]); va(f.a, f.u, f.m, Math.max(X[0], X[3]), Math.min(X[1], X[2]), f.o0, f.o1) }
  for (const w of ws) if (!m.couv.has(w.id)) { const d = sub(w.b, w.a), l = Math.hypot(...d); if (l < .02) continue; const u = [d[0] / l, d[1] / l], n = [-u[1], u[0]], s = m.free.get(w.id) || [0, 0], c = s[0] * n[0] + s[1] * n[1], t = wt(w); va(w.a, u, n, 0, l, c - t / 2, c + t / 2) }
  if (!B.length && !croisent(N, N)) return detache(N);
  const F = faces([N, ...B].flatMap(q => q.map((p, i) => [p, q[(i + 1) % q.length]]))).map(detache).sort((a, b) => polyArea(b) - polyArea(a));
  return F.find(f => { const [x, y] = labelPt(f); return tours(N, x, y) === 1 && !B.some(q => inPoly(q, x, y)) }) || N;
}
/** Contour net (faces intérieures) d'une pièce, jamais dans un mur dessiné. */
export function netPts(r, rs, ws = wallsOf(r.lvl)) {
  if (r.type === 'exterieur') return rpts(r); const m = wallModel(r.lvl, rs, ws), N = m.net[r.id]; if (!N || N.length < 3) return rpts(r); if (m.failed) return N;
  const S = m.sol ||= {}; return S[r.id] ||= solNet(m, r, N, ws);
}
/** Pièce droite entre ses murs, même si les lignes de ses murs ne le sont pas : elle a une largeur et une profondeur. */
export const solDroit = r => !isPoly(r) || r.type !== 'exterieur' && estRect(netPts(r));
/** Sol visible d'une pièce, entre les faces de ses murs, en SVG : fond, cadre de sélection, survol et zone à cliquer. Jamais son contour tracé, qui va jusqu'au bord de la voisine. */
export function solSvg(r, at, rs, ws) {
  const P = netPts(r, rs, ws), X = P.map(p => p[0]), Y = P.map(p => p[1]), x = Math.min(...X), y = Math.min(...Y), w = Math.max(...X) - x, h = Math.max(...Y) - y;
  return P.length === 4 && P.every(p => (Math.abs(p[0] - x) < 1e-6 || Math.abs(p[0] - x - w) < 1e-6) && (Math.abs(p[1] - y) < 1e-6 || Math.abs(p[1] - y - h) < 1e-6)) ? `<rect x="${r3(x)}" y="${r3(y)}" width="${r3(w)}" height="${r3(h)}" ${at}/>` : `<polygon points="${P.map(p => p.map(r3).join(',')).join(' ')}" ${at}/>`;
}
/** Rectangle du sol visible : { x, y, w, d }. */
export function solBox(r, rs, ws) { const P = netPts(r, rs, ws), X = P.map(p => p[0]), Y = P.map(p => p[1]), x = Math.min(...X), y = Math.min(...Y); return { x: r3(x), y: r3(y), w: r3(Math.max(...X) - x), d: r3(Math.max(...Y) - y) } }
/** Surface nette (entre faces intérieures des murs). */
export function netArea(r) { return polyArea(netPts(r)) }
/** Mesures entre murs d'une pièce rectangulaire : { w, d }. `rs`, `ws` : pièces et murs du niveau pendant un geste. */
export function netDims(r, rs, ws) { const P = netPts(r, rs, ws), X = P.map(p => p[0]), Y = P.map(p => p[1]); return { w: r3(Math.max(...X) - Math.min(...X)), d: r3(Math.max(...Y) - Math.min(...Y)) } }
/** La même pièce avec w et d entre ses murs : `at(w, d)` donne son rectangle pour des cotes tracées w et d. */
export function fitNet(w, d, at) {
  let a = w, b = d, r = at(a, b); // un seul des deux peut être demandé : l'autre vaut null
  for (let i = 0; i < 3; i++) { const n = netDims(r, [...roomsOf(r.lvl).filter(q => q.id !== r.id), r]), x = w == null ? 0 : r3(w - n.w), y = d == null ? 0 : r3(d - n.d); if (!x && !y) break; a = r3(a + x); b = r3(b + y); r = at(a, b) }
  return r;
}
/** Pièce déplacée de r0 à r : elle garde ses mesures entre murs, l'épaisseur du nouveau mur commun s'ajoute du côté où elle s'est collée.
    Son rang change si cela évite de prendre le mur sur la voisine. Les pièces sans rang gardent leur ancien calcul. */
export function keepDims(r0, r) {
  if (r.rk == null || isPoly(r) || r.type === 'exterieur') return r;
  const O = roomsOf(r.lvl).filter(q => q.id !== r.id && q.type !== 'exterieur'), rs0 = [...O, r0], n0 = netDims(r0, rs0), was = O.map(q => netDims(q, rs0));
  const lost = x => { const rs = [...O, x]; return O.reduce((a, q, i) => { const n = netDims(q, rs); return a + Math.abs(n.w - was[i].w) + Math.abs(n.d - was[i].d) }, 0) };
  const z = { ...r, rk: rang(r.lvl) }, s = lost(z) < lost(r) - .001 ? z : r;
  const on = (line, dir, n) => O.some(q => axSides(q).some(e => e.dir === dir && e.n === n && Math.abs(e.line - line) < .005 && Math.min(e.a1, dir === 'v' ? s.y + s.d : s.x + s.w) - Math.max(e.a0, dir === 'v' ? s.y : s.x) > .02));
  const R = on(s.x + s.w, 'v', 1) && !on(s.x, 'v', -1), B = on(s.y + s.d, 'h', 1) && !on(s.y, 'h', -1);
  const f = fitNet(n0.w, n0.d, (a, b) => ({ ...s, w: a, d: b, x: R ? r3(s.x + s.w - a) : s.x, y: B ? r3(s.y + s.d - b) : s.y }));
  const over = x => O.filter(q => !isPoly(q)).reduce((a, q) => a + Math.max(0, Math.min(x.x + x.w, q.x + q.w) - Math.max(x.x, q.x)) * Math.max(0, Math.min(x.y + x.d, q.y + q.d) - Math.max(x.y, q.y)), 0);
  return over(f) > over(s) + .001 ? s : f; // pas la place : la pièce remplit l'espace entre ses voisines
}
/** Côté d'une pièce (axSides) entre les faces des murs qui le bornent : { a0, a1 }. */
export function netSide(r, s) {
  const P = netPts(r), k = s.dir === 'h' ? 0 : 1; let a0 = 1e9, a1 = -1e9;
  for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; if (Math.abs(p[1 - k] - q[1 - k]) > .002 || Math.abs(p[1 - k] - s.line) > .62) continue;
    const x = Math.min(p[k], q[k]), y = Math.max(p[k], q[k]), d = (p[1 - k] - s.line) * s.n; if (y - x < .01 || d < -.002 || y < s.a0 - .002 || x > s.a1 + .002) continue; a0 = Math.min(a0, x); a1 = Math.max(a1, y) }
  return a1 - a0 > .05 ? { a0: Math.max(a0, s.a0), a1: Math.min(a1, s.a1) } : { a0: s.a0, a1: s.a1 };
}
/** Position d'une baie dans l'épaisseur du mur : { o (ouverture recalée au milieu du mur), T (épaisseur) } ou null (mur intérieur). */
export function opBand(o) {
  const m = wallModel(o.lvl), h = o.dir === 'h';
  for (const s of m.fac) {
    if (h ? Math.abs(s.u[1]) > .01 : Math.abs(s.u[0]) > .01) continue;
    if (segDist([o.x, o.y], s.a, s.b) > .02) continue;
    const c = (s.o0 + s.o1) / 2;
    return { o: { ...o, x: o.x + s.m[0] * c, y: o.y + s.m[1] * c }, T: s.o1 - s.o0, n: s.m };
  }
  if (m.free.size) for (const w of wallsOf(o.lvl)) { const s = m.free.get(w.id); if (!s || (h ? Math.abs(w.a[1] - w.b[1]) : Math.abs(w.a[0] - w.b[0])) > .002 || segDist([o.x, o.y], w.a, w.b) > .02) continue; const t = wt(w); return { o: { ...o, x: o.x + s[0], y: o.y + s[1] }, T: t, n: [s[0] * 2 / t, s[1] * 2 / t] } }
  for (const s of m.inner) if (s.sh && (h ? Math.abs(s.u[1]) : Math.abs(s.u[0])) < .01 && segDist([o.x, o.y], s.a, s.b) <= .02) return { o: { ...o, x: o.x + s.sh[0], y: o.y + s.sh[1] }, T: s.t, n: [s.sh[0] * 2 / s.t, s.sh[1] * 2 / s.t] };
  // posée dans l'épaisseur d'un mur sans être pile sur son trait : elle le traverse quand même
  let c = null, bd = .06;
  const vu = (a, b, n, lo, hi) => { const q = [o.x - a[0], o.y - a[1]], l = Math.hypot(...sub(b, a)) || 1, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], x = q[0] * u[0] + q[1] * u[1], y = q[0] * n[0] + q[1] * n[1], d = Math.max(0, lo - y, y - hi); if ((h ? Math.abs(u[1]) : Math.abs(u[0])) > .01 || x < 0 || x > l || d >= bd) return; bd = d || 1e-6; const k = (lo + hi) / 2 - y; c = { o: { ...o, x: o.x + n[0] * k, y: o.y + n[1] * k }, T: hi - lo, n } };
  for (const s of m.fac) vu(s.a, s.b, s.m, s.o0, s.o1);
  for (const w of wallsOf(o.lvl)) if (!m.couv.has(w.id)) { const s = m.free.get(w.id) || [0, 0], l = Math.hypot(...sub(w.b, w.a)) || 1, n = [(w.a[1] - w.b[1]) / l, (w.b[0] - w.a[0]) / l], k = s[0] * n[0] + s[1] * n[1], t = wt(w); if (segDist([o.x, o.y], w.a, w.b) > .002) vu(w.a, w.b, n, k - t / 2, k + t / 2) }
  return c;
}
/** Bandes et murs intérieurs au plan de l'app. `hp` : motif des porteurs (hachures), u : taille d'un pixel. */
export function bodySvg(lid, u, rs, ws, noir = '#16171b', plein = 'url(#hpw)', lw, sh, bleu = null) {
  const m = wallModel(lid, rs, ws, sh || shellOf(lid)), w0 = lw ?? 1.2 * u, neuf = murNeuf(rs), T = [[], []];
  // les murs d'une pièce à créer d'abord, en bleu : ceux de la maison d'aujourd'hui restent noirs par-dessus
  for (const s of [...m.inner, ...m.fac.flatMap(f => bleu ? parNature(f, neuf) : [f])]) T[bleu && neuf(s) ? 0 : 1].push(s);
  return traits(T[0], bleu?.col, bleu?.fill, w0, u) + traits(T[1], noir, plein, w0, u);
}
const murNeuf = rs => { const P = id => id != null && (rs?.find(r => r.id === id) || C.rooms[id])?.ph === 'neuf'; return s => s.q ? s.w ? wPh(s.w) === 'neuf' : P(s.rid) : P(s.rid) && P(s.rv) };
/** Une façade d'un seul tenant peut longer une pièce d'aujourd'hui puis une pièce à créer : elle se coupe à leur jonction, pour le dessin seulement. */
function parNature(f, neuf) {
  if (f.w || !f.bouts || f.bouts.every(b => neuf({ q: 1, rid: b.rid }) === neuf(f))) return [f];
  const O = [], [A, B, B1, A1] = f.q, pose = p => { const d = sub(p, f.a), k = d[0] * f.u[0] + d[1] * f.u[1]; return [f.o0, f.o1].map(o => [f.a[0] + f.u[0] * k + f.m[0] * o, f.a[1] + f.u[1] * k + f.m[1] * o]) };
  for (const b of f.bouts) { const n = neuf({ q: 1, rid: b.rid }), v = O[O.length - 1]; if (v && v.n === n) v.b = b.b; else O.push({ n, rid: b.rid, a: b.a, b: b.b }) }
  O.forEach((x, i) => { const g = i ? pose(x.a) : [A, A1], h = i < O.length - 1 ? pose(x.b) : [B, B1]; x.q = [g[0], h[0], h[1], g[1]] });
  return O;
}
/** Façades à dessiner, avec leur nature : en bleu après travaux pour une pièce ou un mur à créer. */
export const facBleues = L => { const neuf = murNeuf(); return L.flatMap(f => parNature(f, neuf)).map(f => ({ f, neuf: neuf(f) })) };
function traits(L, col, fill, w0, u) {
  if (!L.length) return '';
  const inner = L.filter(s => !s.q), fac = L.filter(s => s.q);
  let o = '';
  // façade gardée entre la maison et une pièce ajoutée : elle se dessine toujours en façade
  const G = inner.filter(s => s.fe && s.qs), pl = q => polyArea(q) > 1e-5;
  for (const s of G) o += s.qs.filter(pl).map(q => `<path d="M${q.map(p => p.join(' ')).join('L')}Z" fill="${fill}"/>`).join('');
  for (const s of inner) if (!G.includes(s)) o += s.qs ? `<path d="${s.qs.map(q => `M${q.map(p => p.join(' ')).join('L')}Z`).join('')}" fill="${col}" stroke="${col}" stroke-width="${Math.max(2 * u - s.t, .3 * u)}"/>` : `<line x1="${s.a[0]}" y1="${s.a[1]}" x2="${s.b[0]}" y2="${s.b[1]}" stroke="${col}" stroke-width="${Math.max(s.t, 2 * u)}" stroke-linecap="square"/>`;
  for (const s of fac) o += `<path d="M${s.q.map(p => p.join(' ')).join('L')}Z" fill="${s.w && s.w.k !== 'porteur' ? col : fill}"/>`;
  // traits de contour : faces intérieure et extérieure des façades
  let d = '';
  for (const s of fac) d += `M${s.q[0].join(' ')}L${s.q[1].join(' ')}M${s.q[3].join(' ')}L${s.q[2].join(' ')}`;
  for (const s of G) for (const q of s.qs.filter(pl)) d += `M${q[0].join(' ')}L${q[1].join(' ')}M${q[3].join(' ')}L${q[2].join(' ')}`;
  if (d) o += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w0}" stroke-linecap="square"/>`;
  return o;
}
/** Un trait [a, b] prolonge-t-il une façade, vers l'extérieur de la maison ? Son épaisseur part alors du même côté qu'elle : { m } ou null. */
function carryOn(m, P, [a, b]) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) return null; const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  for (const [e, s] of [[a, 1], [b, -1]]) { const q = [e[0] + u[0] * s * .05, e[1] + u[1] * s * .05];
    for (const f of m.fac) for (const [z, k] of [[f.b, 1], [f.a, -1]]) {
      if (Math.abs(crs(f.u, u)) > .01 || (f.u[0] * u[0] + f.u[1] * u[1]) * s * k < 0) continue; const d = sub(e, z), o = d[0] * f.m[0] + d[1] * f.m[1];
      if (Math.abs(d[0] * f.u[0] + d[1] * f.u[1]) > .01 || o < -.01 || o > f.o1 + .01) continue;
      if (P.some(p => inPoly(p, q[0] - f.m[0] * .01, q[1] - f.m[1] * .01) || inPoly(p, q[0] + f.m[0] * .01, q[1] + f.m[1] * .01))) continue; // vers l'intérieur : c'est une cloison
      return { m: f.m };
    } }
  return null;
}
/** À l'angle, le mur suivant (sens v) garde son épaisseur du même côté que le précédent (sens d, normale n). */
export function turn(d, n, v) { const h = Math.sign(crs(d, n)), l = Math.hypot(v[0], v[1]) || 1; return [-v[1] / l * h, v[0] / l * h] }
/** Murs tracés qui prolongent une façade sans fermer encore de pièce : { id : décalage }. Le mur suivant, à l'angle, garde le même côté. */
/** Longueur à partir de laquelle une façade dessine tout le mur. Un mur tracé avec son côté se dessine aussi lui-même dès qu'il en dépasse un bout : ce bout ne disparaît pas. */
const presque = w => { const L = Math.hypot(...sub(w.b, w.a)); return w.cal == null ? .9 * L : L - .012 };
/** Murs tracés dessinés en entier avec les façades (ils bordent une pièce d'un bout à l'autre). */
const couverts = (m, ws) => new Set(ws.filter(w => m.onFac.has(w.id) && m.fac.reduce((a, s) => a + (s.w === w ? Math.hypot(...sub(s.b, s.a)) : 0), 0) >= presque(w)).map(w => w.id));
function freeShifts(m, rs, ws) {
  const out = new Map(), P = rs.filter(r => r.type !== 'exterieur').map(rpts), used = new Set(m.all.filter(s => s.w).map(s => s.w.id)), W = ws.filter(w => !used.has(w.id)), Q = [];
  const add = (w, n) => { out.set(w.id, [n[0] * wt(w) / 2, n[1] * wt(w) / 2]); Q.push([w, n]) };
  // mur tracé qui ne borde une pièce que sur une partie : le reste suit le même côté
  for (const w of ws) if (w.cal && used.has(w.id) && !m.free.has(w.id)) { const d = sub(w.b, w.a), l = Math.hypot(d[0], d[1]) || 1, k = w.cal * wt(w) / 2 / l; out.set(w.id, [-d[1] * k, d[0] * k]) }
  // le côté choisi au tracé (cal) passe avant celui qu'on déduit des façades
  for (const w of W) if (w.cal) { const d = sub(w.b, w.a), l = Math.hypot(d[0], d[1]) || 1; add(w, [-d[1] / l * w.cal, d[0] / l * w.cal]) }
  for (const w of W) if (w.cal == null) { const c = carryOn(m, P, [w.a, w.b]); if (c) add(w, c.m) }
  while (Q.length) { const [w, n] = Q.shift(); for (const e of ['a', 'b']) { const L = W.filter(x => x !== w && (same(x.a, w[e]) || same(x.b, w[e]))); if (L.length !== 1 || L[0].cal != null || out.has(L[0].id)) continue;
    const x = L[0], o = w[e === 'a' ? 'b' : 'a'], d = sub(w[e], o), far = same(x.a, w[e]) ? x.b : x.a; add(x, turn(d, n, sub(far, w[e]))) } }
  return out;
}
/** Raccords dans l'épaisseur : le bout d'un mur posé au centre ou au ras d'une face, relié au bout de mur qu'il prolonge.
    Sans eux, l'espace fermé par ces murs ne deviendrait pas une pièce. */
export function bridges(lid) {
  const m = wallModel(lid), ws = wallsOf(lid), out = [];
  const go = (e, z, u, n, lo, hi) => { const d = sub(e, z), o = d[0] * n[0] + d[1] * n[1]; if (Math.abs(d[0] * u[0] + d[1] * u[1]) < .005 && Math.abs(o) > .004 && o > lo - .005 && o < hi + .005) out.push([e, z]) };
  // un bout posé au ras de l'angle d'une maison, dans le prolongement d'une façade : relié à cet angle
  const coin = (e, z, u, f) => { const d = sub(e, z), x = d[0] * u[0] + d[1] * u[1], o = d[0] * f.m[0] + d[1] * f.m[1]; if (x < .005 || x > f.o1 + .005 || o < -.005 || o > f.o1 + .005) return; const p = [r3(z[0] + u[0] * x), r3(z[1] + u[1] * x)]; if (Math.abs(o) > .004) out.push([e, p]); out.push([p, z]) };
  // un bout posé sur l'autre face ou au centre d'un mur, le long de celui-ci : relié à son trait. Un mur posé contre un autre n'enferme rien.
  const le = (w, s) => { const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), u = [(s.b[0] - s.a[0]) / L, (s.b[1] - s.a[1]) / L], d = sub(w.b, w.a), t = (sub(w.a, s.a)[0] + d[0] / 2) * u[0] + (sub(w.a, s.a)[1] + d[1] / 2) * u[1]; return Math.abs(crs(d, u)) < .02 * Math.hypot(d[0], d[1]) && t > 0 && t < L };
  const mi = (w, e, s, n, lo, hi) => { const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]); if (L < .05) return; const u = [(s.b[0] - s.a[0]) / L, (s.b[1] - s.a[1]) / L], m = n || [-u[1], u[0]], d = sub(e, s.a), t = d[0] * u[0] + d[1] * u[1], o = d[0] * m[0] + d[1] * m[1]; if (t > .005 && t < L - .005 && Math.abs(o) > .004 && o > lo - .005 && o < hi + .005) out.push([e, [r3(s.a[0] + u[0] * t), r3(s.a[1] + u[1] * t)]]) };
  for (const w of ws) for (const e of [w.a, w.b]) {
    for (const f of m.fac) if (f.w !== w && !le(w, f)) mi(w, e, f, f.m, f.o0, f.o1);
    for (const x of [...m.inner, ...ws.filter(x => x !== w && !m.couv.has(x.id))]) if (!le(w, x)) mi(w, e, x, null, -(x.t || .07), x.t || .07);
    for (const f of m.fac) if (f.w !== w && !le(w, f)) { go(e, f.a, f.u, f.m, f.o0, f.o1); go(e, f.b, f.u, f.m, f.o0, f.o1); coin(e, f.a, [-f.u[0], -f.u[1]], f); coin(e, f.b, f.u, f) }
    for (const x of ws) if (x !== w && !le(w, x)) { const L = Math.hypot(x.b[0] - x.a[0], x.b[1] - x.a[1]); if (L < .05) continue; const u = [(x.b[0] - x.a[0]) / L, (x.b[1] - x.a[1]) / L], t = wt(x); go(e, x.a, u, [-u[1], u[0]], -t, t); go(e, x.b, u, [-u[1], u[0]], -t, t) }
  }
  return out;
}
/** Bouts d'un mur, de a puis de b : { x : ce qui dépasse de sa ligne, touch : il s'appuie contre un autre mur }. `sh` : son décalage.
    Mur centré : une demi-épaisseur, comme toujours. Mur décalé : jusqu'à l'angle extérieur qu'il forme avec le suivant, sinon rien.
    `lim` : ce qui le sépare, dans son sens, de la face extérieure de la façade qu'il rejoint : ses hachures ne la dépassent jamais. */
export function wallEnds(w, sh, lid = w.lvl, ws = wallsOf(lid)) {
  const m = wallModel(lid, undefined, ws), l = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1, v = [(w.b[0] - w.a[0]) / l, (w.b[1] - w.a[1]) / l], s = sh || [0, 0], h = Math.max(0, wt(w) / 2 - .01);
  return bouts(w, sh, lid, ws).map((e, i) => {
    const d = i ? v : [-v[0], -v[1]], p = i ? w.b : w.a; let lim = Infinity;
    for (const f of m.fac) {
      const k = f.m[0] * d[0] + f.m[1] * d[1]; if (k < .3 || f.w && f.w.id === w.id) continue; const L = Math.hypot(...sub(f.b, f.a));
      for (const z of [-h, h]) { const q = [p[0] + s[0] - d[1] * z, p[1] + s[1] + d[0] * z], x = (f.o1 - (q[0] - f.a[0]) * f.m[0] - (q[1] - f.a[1]) * f.m[1]) / k, c = (q[0] + d[0] * x - f.a[0]) * f.u[0] + (q[1] + d[1] * x - f.a[1]) * f.u[1]; if (x > -.02 && c > -.005 && c < L + .005) lim = Math.min(lim, x) }
    }
    return { ...e, lim: Math.max(lim, e.x) }; // à un angle, il va jusqu'à la face de l'autre mur, même si une façade plus mince s'arrête avant
  });
}
function bouts(w, sh, lid, ws) {
  const t = wt(w), m = wallModel(lid, undefined, ws);
  // un mur d'avant, sans côté choisi, dépasse toujours d'une demi-épaisseur
  const plat = !sh || Math.hypot(...sh) < 1e-4; if (plat && w.cal == null) return [{ x: t / 2 }, { x: t / 2 }];
  const l = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1, v = [(w.b[0] - w.a[0]) / l, (w.b[1] - w.a[1]) / l]; if (plat) sh = [0, 0];
  const W = Math.hypot(...sh) + t / 2, u = plat ? [-v[1], v[0]] : sh.map(k => k / (W - t / 2)); // son corps, en travers : de W - t à W le long de u
  // les autres murs, tracés ou façades d'une pièce : { ligne, décalage, épaisseur }
  const autres = [...ws.filter(o => o.id !== w.id).map(o => ({ o, so: m.free.get(o.id) || wallShift(o, undefined, ws) || [0, 0], to: wt(o) })), ...m.fac.filter(f => !f.w).map(f => ({ o: f, so: f.m.map(k => k * (f.o0 + f.o1) / 2), to: f.o1 - f.o0 }))];
  return [[w.a, [-v[0], -v[1]]], [w.b, v]].map(([p, d]) => {
    let x = 0, touch = m.fac.some(f => inPoly(f.q, p[0] + sh[0] - d[0] * .01, p[1] + sh[1] - d[1] * .01) || inPoly(f.q, p[0] + sh[0] + d[0] * .01, p[1] + sh[1] + d[1] * .01)) || m.inner.some(s => segDist(p, s.a, s.b) < s.t / 2 + .01);
    for (const { o, so, to } of autres) {
      const e = same(o.a, p) ? [o.a, o.b] : same(o.b, p) ? [o.b, o.a] : null;
      if (!e) { if (!o.m && segDist([p[0] - so[0], p[1] - so[1]], o.a, o.b) < to / 2 + .01) touch = true; continue }
      // d : le sens où il sort par ce bout ; g : le sens où l'autre mur s'en va ; no : en travers de l'autre mur, du côté de d.
      // Angle extérieur : il va jusqu'à la face la plus loin de l'autre mur, là où elle est vraiment. Si l'autre a son épaisseur de ce côté-ci, il s'arrête à sa ligne.
      const lo = Math.hypot(e[1][0] - p[0], e[1][1] - p[1]) || 1, g = [(e[1][0] - p[0]) / lo, (e[1][1] - p[1]) / lo], sn = -(g[0] * u[0] + g[1] * u[1]), F = sn > 0 ? W : W - t;
      if (Math.abs(sn) <= .05) { touch = true; continue }
      if (F * sn < 1e-3) continue; // tout son corps est du côté où l'autre s'en va : l'autre remplit l'angle
      const z = Math.sign(-g[1] * d[0] + g[0] * d[1]) || 1, no = [-g[1] * z, g[0] * z], R = so[0] * no[0] + so[1] * no[1] + to / 2;
      x = Math.max(x, Math.min(3 * to, (R - F * (u[0] * no[0] + u[1] * no[1])) / (d[0] * no[0] + d[1] * no[1])));
    }
    return { x, touch: (touch || plat) && !x }; // tracé centré, arrivé contre un mur : il s'arrête à sa face
  });
}
/** Mur tracé posé en bord de maison : décalage de son trait vers l'extérieur (il part du bord de la pièce), sinon null. */
export function wallShift(w, rs, ws) {
  const m = wallModel(w.lvl, rs, ws), S = m.fac.filter(s => s.w && s.w.id === w.id); if (!S.length) return null;
  const on = S.reduce((a, s) => a + Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), 0);
  if (on < presque(w)) return null;
  const c = (S[0].o0 + S[0].o1) / 2; return [S[0].m[0] * c, S[0].m[1] * c];
}
/** Mur tracé qui prolonge une façade sans fermer de pièce : son décalage, sinon null. Il se dessine lui-même, contrairement à ceux du bord. */
export const freeShift = (w, rs, ws) => wallModel(w.lvl, rs, ws).free.get(w.id) || null;
/** Le mur à l'endroit où on le voit : décalé s'il prolonge une façade. */
export function placed(w) { const s = freeShift(w); return s ? { ...w, a: [w.a[0] + s[0], w.a[1] + s[1]], b: [w.b[0] + s[0], w.b[1] + s[1]] } : w }
/** Le mur tel qu'il est dessiné, là où est vraiment son épaisseur : { a, b } au milieu, et `q`, son contour, élargi de `k`. Survol, sélection et mesures partent de lui, jamais du trait. */
export function murVu(w, k = 0, ws = undefined) {
  const s = wallShift(w, undefined, ws) || freeShift(w, undefined, ws), [dx, dy] = s || [0, 0], [p, q] = wallEnds(w, s, w.lvl, ws).map(e => e.x + k), l = Math.hypot(...sub(w.b, w.a)) || 1, v = [(w.b[0] - w.a[0]) / l, (w.b[1] - w.a[1]) / l], h = wt(w) / 2 + k;
  const a = [w.a[0] + dx, w.a[1] + dy], b = [w.b[0] + dx, w.b[1] + dy];
  // fa, fb : ses deux bouts dessinés, au milieu de son épaisseur ; ea, eb : ce qu'ils dépassent de son trait ; long : sa longueur dessinée
  return { a, b, sh: [dx, dy], ea: p - k, eb: q - k, fa: [a[0] - v[0] * (p - k), a[1] - v[1] * (p - k)], fb: [b[0] + v[0] * (q - k), b[1] + v[1] * (q - k)], long: l + p + q - 2 * k, q: [[a, -p, 1], [b, q, 1], [b, q, -1], [a, -p, -1]].map(([c, e, z]) => [c[0] + v[0] * e - v[1] * h * z, c[1] + v[1] * e + v[0] * h * z]) };
}
/** Distance d'un point au mur : à son trait ou au milieu de son épaisseur, au plus près. */
export const distMur = (p, w) => { const m = murVu(w); return Math.min(segDist(p, w.a, w.b), segDist(p, m.a, m.b)) };
export function init() {}
