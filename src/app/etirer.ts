// @ts-nocheck
/* Taper la valeur d'une cote posée (demande d'Oscar, 25 décembre) : l'espace mesuré prend cette valeur, le reste du plan ne bouge pas.
   Le mur touché par un bout de la cote se déplace, les murs qui le rejoignent s'allongent ou se raccourcissent. L'espace peut être une pièce ou
   seulement quelques murs tracés. Chaque côté est essayé sur une copie : s'il change une autre cote intérieure, rien n'est fait sans le demander.
   Chargé avec le menu du plan. */
import { $, C, S, esc, fromPoly, inRoom, isPoly, mm, r3, roomsOf, rpts, toU, uid, unit, ust } from './state';
import { commit, put, toast } from './save';
import { netArea, netDims, netPts, wallModel } from './thick';
import { inPoly, sides, signedArea, simplify } from './geom';
import { corps, moveSide, wallUnder, wallsOf } from './walls';
import { overlaps } from './overlap';
import { pushNet } from './push';
import { annotAt, dimGeo, dimsOf } from './guides';
import { avec } from './releve-placer';
import { askLen } from './saisie';
import { Z, drawPlan, focusPlan, held, pt, pu } from './plan';
import { logo } from './logos';
import { prendreOutil } from './tools';
import { V } from './vars';

const COLS = ['rooms', 'walls', 'openings', 'items', 'elec', 'plomb', 'levels'], T = .02;
const dot = (p, q) => p[0] * q[0] + p[1] * q[1], sub = (p, q) => [p[0] - q[0], p[1] - q[1]], plus = (p, d, k = 1) => [r3(p[0] + d[0] * k), r3(p[1] + d[1] * k)];
const al = (c, p) => dot(sub(p, c.A), c.v), ac = (c, p) => dot(sub(p, c.A), c.n);
const long = w => Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), sens = w => { const l = long(w) || 1; return [(w.b[0] - w.a[0]) / l, (w.b[1] - w.a[1]) / l] };
export const coteDe = (lid, id) => dimsOf(lid).find(d => d.id === id);
/** Nom du mur au bout de la cote, tel qu'on le voit à l'écran. */
const nomMur = o => Math.abs(o[0]) > Math.abs(o[1]) ? o[0] > 0 ? 'de droite' : 'de gauche' : o[1] > 0 ? 'du bas' : 'du haut';

/** Le mur touché par un bout de la cote : { c : sa bande, o : vers l'extérieur de l'espace mesuré, f : la face touchée }, ou null. */
function bout(d, e, lid) {
  const g = dimGeo(d), o = e === 'b' ? g.u : g.u.map(x => -x), s = Math.sign(+d.o || 0), P = [s * .03, -s * .03, 0].map(k => [d[e][0] + g.n[0] * k, d[e][1] + g.n[1] * k]);
  for (const p of P) {
    let best = null;
    for (const c of corps(lid)) {
      if (Math.abs(dot(c.n, o)) < .999) continue; const x = al(c, p), y = ac(c, p); if (x < c.x0 - .001 || x > c.x1 + .001 || y < c.lo - .006 || y > c.hi + .006) continue;
      for (const f of ['lo', 'hi', 'mi']) { const k = Math.abs(y - (f === 'mi' ? (c.lo + c.hi) / 2 : c[f])); if (!best || k < best.k - 1e-4) best = { c, o, p, f, k } }
    }
    if (best) return best;
  }
  return null;
}
/** La pièce mesurée : celle qui se trouve juste derrière les deux murs, sinon null. */
function mesuree(d, lid) {
  const g = dimGeo(d), R = ['a', 'b'].map(e => {
    const B = bout(d, e, lid), s = Math.sign(+d.o || 0) * .03, k = B ? Math.max(...[B.c.lo, B.c.hi].map(y => dot(sub([B.c.A[0] + B.c.n[0] * y, B.c.A[1] + B.c.n[1] * y], d[e]), B.o) * -1), 0) + .03 : .03, z = e === 'a' ? k : -k;
    const p = [d[e][0] + g.u[0] * z + g.n[0] * s, d[e][1] + g.u[1] * z + g.n[1] * s]; return roomsOf(lid).filter(r => r.type !== 'exterieur' && inPoly(netPts(r), p[0], p[1])).sort((q, r) => netArea(q) - netArea(r))[0];
  });
  return R[0] && R[0] === R[1] ? R[0] : null;
}
const parallele = (c, w) => Math.abs(dot(sens(w), c.n)) < .01;

/** Le mur au bout e de la cote recule de k (vers l'extérieur de l'espace si k > 0). Rend ce qui change, ou { err }. Rien n'est écrit. */
function deplacer(d, e, k, lid) {
  const B = bout(d, e, lid); if (!B) return { err: 'Ce bout de la cote ne touche pas de mur.' };
  const { c, o } = B, D = o.map(x => x * k), up = k > 0, r = mesuree(d, lid), M = wallModel(lid), Z = corps(lid), x0 = al(c, B.p), out = Object.fromEntries(COLS.map(q => [q, []]));
  let t0, t1, base = 0; // étendue du mur qui bouge, le long de la bande c ; base : sa ligne
  if (c.w) {
    // mur tracé seul : d'un mur qui le rejoint du côté de l'espace mesuré au suivant ; ce qui continue plus loin borde un autre espace
    const X = Z.filter(z => z !== c && Math.abs(dot(z.v, c.v)) < .7).flatMap(z => {
      const E = [z.x0, z.x1].map(x => [z.A[0] + z.v[0] * x, z.A[1] + z.v[1] * x]), y = E.map(p => ac(c, p)), s = Math.sign(-dot(o, c.n)), bord = s > 0 ? c.hi : c.lo;
      if (Math.max(...y.map(v => (v - bord) * s)) < .05 || Math.min(...y.map(v => (v - bord) * s)) > T) return []; // il part du côté mesuré et touche le mur
      return [{ z, t: al(c, z.A) + (0 - ac(c, z.A)) * dot(z.v, c.v) / (dot(z.v, c.n) || 1), m: z.t }];
    });
    const L = wallsOf(lid).filter(w => parallele(c, w) && Math.abs(ac(c, w.a)) < T && !M.couv.has(w.id)).map(w => [al(c, w.a), al(c, w.b)].sort((p, q) => p - q));
    const loin = s => {
      const lim = X.map(q => q.t).filter(t => (t - x0) * s > .02).sort((p, q) => (p - q) * s)[0]; let fin = s > 0 ? c.x1 : c.x0, w = L.find(q => x0 > q[0] - c.t - T && x0 < q[1] + c.t + T); if (w) fin = w[s > 0 ? 1 : 0];
      for (let n = 0; n < 99; n++) { const q = L.find(q => (q[s > 0 ? 1 : 0] - fin) * s > T && Math.abs(q[s > 0 ? 0 : 1] - fin) < T); if (!q || lim != null && (lim - fin) * s < T) break; fin = q[s > 0 ? 1 : 0] }
      return lim != null && (fin - lim) * s > 0 ? lim : fin;
    };
    t0 = loin(-1); t1 = loin(1);
  } else {
    // côté d'une pièce : celui de la pièce mesurée, sinon celui de la pièce à qui est ce mur
    const q = r || C.rooms[c.f ? c.f.rid : c.i.rid]; if (!q) return { err: 'Ce mur ne peut pas se déplacer.' };
    const F = sides(simplify(rpts(q))).filter(s => Math.abs(dot(sens(s), c.n)) < .01).filter(s => { const y = ac(c, s.a), x = [al(c, s.a), al(c, s.b)]; return y > c.lo - .01 - c.t && y < c.hi + .01 + c.t && x0 > Math.min(...x) - c.t && x0 < Math.max(...x) + c.t })
      .sort((s, z) => Math.abs(ac(c, s.a) - ac(c, B.p)) - Math.abs(ac(c, z.a) - ac(c, B.p)))[0]; if (!F) return { err: 'Ce mur ne peut pas se déplacer.' };
    
    [t0, t1] = [al(c, F.a), al(c, F.b)].sort((p, q2) => p - q2); base = ac(c, F.a);
  }
  // les pièces posées contre ce mur, des deux côtés : leur bord part avec lui (cloison de l'entrée, 25 décembre). Une voisine un peu plus longue garde un mur droit.
  const B0 = roomsOf(lid).filter(q => !q.okOver).flatMap(q => { const P = rpts(q); return sides(simplify(P)).filter(s => Math.abs(dot(sens(s), c.n)) < .01).map(s => {
    const y = ac(c, s.a), [x, z] = [al(c, s.a), al(c, s.b)].sort((p, q) => p - q), m = plus(plus(c.A, c.v, (x + z) / 2), c.n, y); return { q, y, x, z, loin: inPoly(P, m[0] + o[0] * .01, m[1] + o[1] * .01) } }) })
    .filter(b => Math.abs(b.y - base) < .002 || b.y > c.lo - T && b.y < c.hi + T), commun = (b, x, z) => Math.min(b.z, z) - Math.max(b.x, x);
  if (c.w && r) for (const b of B0) if (b.q === r && commun(b, t0, t1) > .05) { t0 = Math.min(t0, b.x); t1 = Math.max(t1, b.z) }
  const [u0, u1] = [t0, t1], seule = (x, z) => z - x < .001 || (r || z - x < .3) && !B0.some(b => b.q !== r && !b.loin && commun(b, x, z) > .05);
  const avecLui = new Set(B0.filter(b => (b.loin || b.q === r) && commun(b, u0, u1) > .05).map(b => b.q));
  // deux passages : le contour d'une pièce peut avoir un petit cran dans l'épaisseur du mur
  for (let i = 0; i < 2; i++) for (const b of B0) if (avecLui.has(b.q) && commun(b, t0, t1) > -T) { if (b.x < t0 && seule(b.x, u0)) t0 = b.x; if (b.z > t1 && seule(u1, b.z)) t1 = b.z }
  // celui de devant part le premier, pour ne pas être emporté deux fois
  const cote = Math.sign(dot(c.n, o)) * (up ? 1 : -1), Y = [...new Set([...(c.w ? [] : [base]), ...B0.filter(b => commun(b, t0, t1) > (avecLui.has(b.q) ? .002 : .05)).map(b => b.y)].map(y => +y.toFixed(3)))].sort((p, q) => (q - p) * cote).filter((y, i, L) => !i || Math.abs(y - L[i - 1]) > .0021);
  let res = null; for (const y of Y) { const f = t => plus(plus(c.A, c.v, t), c.n, y), v = { lvl: lid, a: f(t0), b: f(t1) }, w = sens(v); res = moveSide(v, k * dot(o, [-w[1], w[0]]), res); if (res.err) return { err: 'Pas assez de place : ' + res.err.replace(/^(.+) deviendrait/, (_, n) => n === 'Une pièce' ? 'une pièce deviendrait' : `la pièce « ${n} » deviendrait`) } }
  if (res) for (const y of ['rooms', 'openings', 'items']) out[y].push(...res[y]);
  const W = new Map(), at = (t, y = base) => [c.A[0] + c.v[0] * t + c.n[0] * y, c.A[1] + c.v[1] * t + c.n[1] * y], dansE = t => t > t0 - T && t < t1 + T;
  // les murs tracés sur cette ligne : le morceau concerné se déplace, le reste demeure
  const ligne = wallsOf(lid).filter(w => parallele(c, w) && (w === c.w || [base, ...Y].some(y => Math.abs(ac(c, w.a) - y) < T)) && Math.max(al(c, w.a), al(c, w.b)) > t0 + T && Math.min(al(c, w.a), al(c, w.b)) < t1 - T), bouges = new Set(ligne.map(w => w.id));
  for (const w of ligne) {
    const y0 = ac(c, w.a), inv = al(c, w.a) > al(c, w.b), [p, q] = inv ? [al(c, w.b), al(c, w.a)] : [al(c, w.a), al(c, w.b)], marge = c.t + T, i0 = p < t0 - marge ? t0 : p, i1 = q > t1 + marge ? t1 : q;
    const fait = (x, y, bouge) => { let a = x === p ? inv ? w.b : w.a : at(x, y0).map(r3), b = y === q ? inv ? w.a : w.b : at(y, y0).map(r3); if (bouge) { a = plus(a, D); b = plus(b, D) } return inv ? { a: b, b: a } : { a, b } };
    const Mx = [[p, i0, 0], [i0, i1, 1], [i1, q, 0]].filter(([x, y]) => y - x > .005), gros = Mx.reduce((x, y) => y[1] - y[0] > x[1] - x[0] ? y : x);
    for (const m of Mx) { const id = m === gros ? w.id : uid('w'); W.set(id, { ...w, id, ...fait(...m) }) }
  }
  // le mur continue-t-il, à sa place, au-delà d'un bout ?
  const suite = s => { const t = s > 0 ? t1 : t0; return Z.some(z => Math.abs(dot(z.v, c.n)) < .01 && Math.abs(ac(c, z.A) + dot(z.n, c.n) * (z.lo + z.hi) / 2 - (c.lo + c.hi) / 2) < c.t && [z.x0, z.x1].some(x => (al(c, plus(z.A, z.v, x)) - t) * s > c.t + .1) && [z.x0, z.x1].some(x => (al(c, plus(z.A, z.v, x)) - t) * s < c.t + .1)) };
  const reste = { [-1]: suite(-1), 1: suite(1) }, tient = { [-1]: false, 1: false };
  // les murs qui le rejoignent s'allongent ou se raccourcissent
  for (const z of Z) if (Math.abs(dot(z.v, c.v)) < .7) for (const s of [-1, 1]) if (Math.abs(al(c, z.A) + (base - ac(c, z.A)) * dot(z.v, c.v) / (dot(z.v, c.n) || 1) - (s > 0 ? t1 : t0)) < z.t + T) { const y = [z.x0, z.x1].map(x => ac(c, plus(z.A, z.v, x))); if (Math.min(...y) < c.hi + T && Math.max(...y) > c.lo - T) tient[s] = true }
  for (const w of wallsOf(lid)) {
    if (bouges.has(w.id)) continue; const v = sens(w), ep = +w.t || .07; if (Math.abs(dot(v, o)) < .3) continue; let n = null;
    for (const q of ['a', 'b']) {
      const p = w[q], t = al(c, p), y = ac(c, p); if (y < c.lo - T || y > c.hi + T || t < t0 - ep - T || t > t1 + ep + T) continue;
      const bord = Math.abs(t - t0) < ep + T ? -1 : Math.abs(t - t1) < ep + T ? 1 : 0, z = q === 'a' ? 'b' : 'a', dev = plus(p, v, k / dot(v, o)), l0 = long(w), l1 = dot(sub(dev, w[z]), sub(p, w[z])) / (l0 || 1);
      if (bord && reste[bord] && l1 < l0) continue; // il tient encore le mur qui reste
      if (l1 < .05) return { err: 'Pas assez de place : un mur qui rejoint celui-ci disparaîtrait.' };
      n = { ...(n || w), [q]: dev };
    }
    if (n) W.set(w.id, n);
  }
  // un mur contre lequel il s'appuie doit aller jusqu'à sa nouvelle place
  for (const x of ligne) { const n = W.get(x.id); if (!n) continue; for (const q of ['a', 'b']) for (const z of Z) {
    if (!z.w || W.has(z.w.id) || Math.abs(dot(z.v, o)) < .3) continue; const p = x[q], y = ac(z, p), t = al(z, p); if (y < z.lo - T || y > z.hi + T || t < z.x0 - T || t > z.x1 + T || !dansE(al(c, p))) continue;
    const l = long(z.w), t2 = al(z, plus(p, D)); if (t2 > l) W.set(z.w.id, { ...z.w, b: plus(z.A, z.v, t2) }); else if (t2 < 0) W.set(z.w.id, { ...z.w, a: plus(z.A, z.v, t2) });
  } }
  // le mur continue sans mur en travers : un retour ferme le décroché
  for (const s of [-1, 1]) if (reste[s] && !tient[s] && ligne.length) {
    const m = ligne[0], a = at(s > 0 ? t1 : t0, ac(c, ligne[0].a)).map(r3), b = plus(a, D), v = sens({ a, b }), vers = up ? s : -s;
    W.set('+' + s, { ...m, id: uid('w'), a, b, cal: Math.sign(dot([-v[1], v[0]], c.v)) * vers || 1 });
  }
  out.walls = [...W.values()];
  // ce qui est posé sur le mur le suit
  for (const x of Object.values(C.openings)) {
    if (x.lvl !== lid) continue; const p = [x.x, x.y], t = al(c, p), l = (+x.w || .8) / 2, w = wallUnder(x);
    if (w && bouges.has(w.id) && t > t0 && t < t1) { if (t - l < t0 - .01 || t + l > t1 + .01) return { err: 'Une porte ou une fenêtre est à cheval sur la limite de cet espace : déplacez-la d\'abord.' }; if (!out.openings.some(y => y.id === x.id)) { const q = plus(p, D); out.openings.push({ ...x, x: q[0], y: q[1] }) } }
    else if (w && W.has(w.id) && !bouges.has(w.id)) { const n = W.get(w.id), v = sens(n), q = dot(sub(p, n.a), v); if (q - l < -.01 || q + l > long(n) + .01) return { err: 'Pas assez de place : une porte ou une fenêtre ne tiendrait plus dans son mur.' } }
  }
  for (const y of ['elec', 'plomb']) for (const x of Object.values(C[y] || {})) if (x.lvl === lid && x.x != null) { const p = [x.x, x.y], t = al(c, p), z = ac(c, p); if (t > t0 && t < t1 && z > c.lo - .15 && z < c.hi + .15) { const q = plus(p, D); out[y].push({ ...x, x: q[0], y: q[1] }) } }
  // rien ne doit se trouver sur son chemin
  const su = cote, dessus = z => { const y = ac(c, z.A), x = [z.x0, z.x1].map(x => al(c, plus(z.A, z.v, x))); return Y.some(q => Math.abs(q - y) < T) && Math.min(...x) > t0 - c.t - .65 && Math.max(...x) < t1 + c.t + .65 }, face = su > 0 ? c.hi : c.lo, touches = new Set(out.rooms.map(q => q.id));
  for (let f = .06; f < Math.abs(k); f += .05) for (let j = 1; j < 12; j++) {
    const t = t0 + (t1 - t0) * j / 12, p = [c.A[0] + c.v[0] * t + c.n[0] * (face + su * f), c.A[1] + c.v[1] * t + c.n[1] * (face + su * f)];
    const q = roomsOf(lid).find(x => x.type !== 'exterieur' && !x.okOver && !touches.has(x.id) && x !== r && inPoly(netPts(x), p[0], p[1])); if (q) return { err: `Pas assez de place : « ${q.n} » est sur le chemin du mur ${nomMur(o)}.` };
    if (Z.some(z => z !== c && !dessus(z) && !(z.w && bouges.has(z.w.id)) && !(z.f?.w && bouges.has(z.f.w.id)) && Math.abs(dot(z.v, c.n)) < .1 && inPoly(z.q, p[0], p[1]))) return { err: `Pas assez de place : un autre mur est sur le chemin du mur ${nomMur(o)}.` };
  }
  // les cotes posées dont un bout touche ce mur
  const L = C.levels[lid], dims = dimsOf(lid).map(x => { const f = p => { const t = al(c, p), y = ac(c, p); return y > c.lo - .006 && y < c.hi + .006 && t > t0 - c.t - .006 && t < t1 + c.t + .006 ? plus(p, D) : p }; return x.id === d.id ? { ...x, [e]: plus(d[e], D) } : { ...x, a: f(x.a), b: f(x.b) } });
  out.levels = [{ ...L, dims, ...(res?.shell ? { shell: res.shell } : {}) }];
  return out;
}

/** Tous les murs situés au-delà du mur touché par le bout e reculent ensemble de k, avec tout ce qu'ils portent (demande d'Oscar, 25 décembre, 18 h 28).
    Les alignements restent ; une pièce à cheval sur cette ligne s'étire, et c'est annoncé. `jeu` : un mur presque aligné, un peu en deçà, part aussi. */
function decaler(d, e, k, lid, jeu) {
  const B = bout(d, e, lid); if (!B) return { err: 'Ce bout de la cote ne touche pas de mur.' };
  const { c, o } = B, sg = Math.sign(dot(c.n, o)), D = o.map(x => x * k), X = p => dot(p, o), ligne = dot(c.A, o) + Math.min(c.lo * sg, c.hi * sg) - jeu - .006;
  const va = p => X(p) > ligne, m = p => va(p) ? plus(p, D) : p, L = k => Object.values(C[k] || {}).filter(x => x.lvl === lid), out = Object.fromEntries(COLS.map(q => [q, []])), serre = { err: `Pas assez de place : tout ne peut pas se décaler autant du côté ${nomMur(o)}.` };
  for (const r of L('rooms')) {
    const P = rpts(r), N = P.map(m); if (P.every(p => !va(p))) continue; const S0 = signedArea(P), S1 = signedArea(N); if (S0 * S1 <= 0 || Math.abs(S1) < .25) return serre;
    const n = P.every(va) ? { ...r, ...Object.fromEntries(['x', 'y'].map((z, i) => [z, r3(r[z] + D[i])])) } : { ...r, ...fromPoly(simplify(N)) }; if (Math.min(n.w, n.d) < .3 && Math.min(r.w, r.d) >= .3) return serre; out.rooms.push(n);
  }
  for (const w of L('walls')) if (va(w.a) || va(w.b)) { const n = { ...w, a: m(w.a), b: m(w.b) }; if (dot(sub(n.b, n.a), sub(w.b, w.a)) <= 0 || long(n) < .05 && long(w) >= .05) return serre; out.walls.push(n) }
  // en rétrécissant, un mur qui part ne doit pas en rejoindre un qui reste
  if (k < 0) { const Z = corps(lid).filter(z => Math.abs(dot(z.n, o)) > .99), pos = z => { const y = [z.lo, z.hi].map(y => X(z.A) + y * dot(z.n, o)); return [Math.min(...y), Math.max(...y)] }, large = z => z.q.map(p => al(c, p));
    for (const a of Z) if (va(a.A)) for (const b of Z) if (!va(b.A) && pos(b)[1] < pos(a)[0] + .01 && pos(b)[1] > pos(a)[0] + k + .05) { const x = large(a), y = large(b); if (Math.min(Math.max(...x), Math.max(...y)) - Math.max(Math.min(...x), Math.min(...y)) > .1) return serre } }
  for (const x of L('openings')) {
    const p = [x.x, x.y], w = wallUnder(x), n = w && out.walls.find(q => q.id === w.id), le = w && parallele(c, w), q = (le ? va(w.a) : va(p)) ? plus(p, D) : p, l = (+x.w || .8) / 2;
    if (w && !le) { const f = n || w, t = dot(sub(q, f.a), sens(f)); if (t < l - .01 || t > long(f) - l + .01) { const t0 = dot(sub(p, w.a), sens(w)); if (t0 > l - .02 && t0 < long(w) - l + .02) return { err: 'Pas assez de place : une porte ou une fenêtre ne tiendrait plus dans son mur.' } } }
    if (q !== p) out.openings.push({ ...x, x: q[0], y: q[1] });
  }
  const bord = corps(lid).filter(z => Math.abs(dot(z.n, o)) > .99 && va(z.A));
  for (const y of ['items', 'elec', 'plomb']) for (const x of L(y)) {
    if (x.a) { if (va(x.a) || va(x.b)) out[y].push({ ...x, a: m(x.a), b: m(x.b) }); continue } if (x.x == null) continue;
    const p = [x.x, x.y]; if (va(p) || y !== 'items' && bord.some(z => { const a = al(z, p), b = ac(z, p); return a > z.x0 && a < z.x1 && b > z.lo - .15 && b < z.hi + .15 })) { const q = plus(p, D); out[y].push({ ...x, x: q[0], y: q[1] }) }
  }
  const l = C.levels[lid]; out.levels = [{ ...l, dims: dimsOf(lid).map(x => x.id === d.id ? { ...x, [e]: plus(d[e], D) } : { ...x, a: m(x.a), b: m(x.b) }),
    ...(Array.isArray(l.guides) ? { guides: l.guides.map(g => ({ ...g, p: m(g.p), ...(g.o ? { o: m(g.o) } : {}) })) } : {}), ...(Array.isArray(l.shell) ? { shell: l.shell.map(P => simplify(P.map(m))) } : {}) }];
  return out;
}

const releve = lid => new Map(roomsOf(lid).filter(r => r.type !== 'exterieur').map(r => [r.id, { ...netDims(r), s: netArea(r), c: netPts(r).length, o: r.okOver ? 0 : overlaps(r).length, n: r.n }]));
/** Cotes intérieures qui changeraient, en dehors de celle qu'on tape : [{ n : pièce, k, de, a }]. */
function autres(lid, m0, r, axe) {
  const out = [], m1 = releve(lid);
  for (const [id, a] of m0) {
    const b = m1.get(id); if (!b) { out.push({ n: a.n, k: 's' }); continue } if (b.o > a.o) return null; const elle = r && r.id === id; let vu = elle;
    if (a.c !== b.c) { out.push({ n: a.n, k: 's', de: a.s, a: b.s }); continue } // sa plus grande largeur ne dirait rien d'un décroché
    if (!elle && Math.min(b.w, b.d) < .3 && Math.min(a.w, a.d) >= .3) return { err: `Pas assez de place : « ${a.n} » n'aurait plus que ${mm(Math.max(0, Math.min(b.w, b.d)))}.` };
    for (const k of ['w', 'd']) if (!(elle && k === axe) && Math.abs(a[k] - b[k]) > .0031) { out.push({ n: a.n, k, de: a[k], a: b[k] }); vu = true }
    if (!vu && Math.abs(a.s - b.s) > .03) out.push({ n: a.n, k: 's' });
  }
  return out;
}
/** Où est maintenant la face touchée par le bout e, par rapport à `p` (en mètres vers l'extérieur) ; null si elle a disparu. */
function ecartFace(p, o, f, lid) {
  let best = null;
  for (const c of corps(lid)) if (Math.abs(dot(c.n, o)) > .999 && al(c, p) > c.x0 - .04 && al(c, p) < c.x1 + .04) for (const y of f === 'mi' ? [(c.lo + c.hi) / 2] : [c.lo, c.hi]) { const k = (y - ac(c, p)) * Math.sign(dot(c.n, o)); if (best == null || Math.abs(k) < Math.abs(best)) best = k }
  return best;
}
/** La cote d vaut maintenant v, le mur du bout e bouge : { P, autres, o, k } ou { err }. */
export function essai(d, e, v, lid = S.lvl, bouger = deplacer) {
  const g = dimGeo(d), B = bout(d, e, lid), z = e === 'a' ? 'b' : 'a', F = bout(d, z, lid); if (!B) return { err: 'Ce bout de la cote ne touche pas de mur.' };
  const r = mesuree(d, lid), axe = Math.abs(g.u[0]) > .7 ? 'w' : 'd', m0 = releve(lid), k0 = v - g.L; let k = k0, P;
  for (let n = 0; n < 4; n++) {
    P = bouger(d, e, k, lid); if (P.err) return { err: P.err, o: B.o };
    const p = [B.p[0] + B.o[0] * k0, B.p[1] + B.o[1] * k0], x = avec(P, () => wallModel(lid).failed ? null : ecartFace(p, B.o, B.f, lid)); if (x == null || Math.abs(x) > .7) return { err: 'Ce mur ne peut pas se déplacer autant.', o: B.o };
    if (Math.abs(x) < .0015) { k = null; break } k -= x;
  }
  if (k !== null) return { err: 'Ce mur ne peut pas se déplacer autant.', o: B.o };
  P.levels[0] = { ...P.levels[0], dims: P.levels[0].dims.map(x => x.id === d.id ? { ...x, [e]: plus(d[e], B.o, k0) } : x) };
  const A = avec(P, () => { if (F) { const x = ecartFace(F.p, F.o, F.f, lid); if (x == null || Math.abs(x) > .003) return null } return autres(lid, m0, r, axe) });
  if (A?.err) return { err: A.err, o: B.o };
  return A ? { P, autres: A, o: B.o, k: k0, e, poids: P.rooms.length * 10 + P.walls.length } : { err: `Pas assez de place du côté du mur ${nomMur(B.o)}.`, o: B.o };
}
/** Tous les murs au-delà du bout e se décalent : le réglage qui change le moins d'autres cotes. */
function ensemble(d, e, v, lid) {
  let best = null;
  for (const jeu of [0, .1, .25, .45]) { const x = essai(d, e, v, lid, (...a) => decaler(...a, jeu)); if (x.P && (!best || x.autres.length < best.autres.length)) best = { ...x, tout: 1 }; if (best && !best.autres.length) break }
  return best;
}
/** Les pièces de la suite se décalent, aucune cote intérieure ne change : { P, n } ou null. Seulement quand la cote mesure une pièce d'un mur à l'autre. */
function decalage(d, v, lid) {
  const g = dimGeo(d), r = mesuree(d, lid), axe = Math.abs(g.u[0]) > .999 ? 'w' : Math.abs(g.u[1]) > .999 ? 'd' : null; if (!r || !axe || isPoly(r) || Math.abs(netDims(r)[axe] - g.L) > .004) return null;
  const Q = pushNet(r, axe, v); if (Q.bad || !Q.moved?.length || Q.apart.length) return null;
  const i = axe === 'w' ? 0 : 1, e = d.b[i] > d.a[i] ? 'b' : 'a', D = i ? [0, v - g.L] : [v - g.L, 0], ids = new Set(Q.moved.map(q => q.id));
  const suit = p => { const q = Object.values(C.rooms).filter(x => x.lvl === lid && inRoom(x, p[0], p[1], .02)); return q.length && q.every(x => ids.has(x.id)) };
  const dims = dimsOf(lid).map(x => x.id === d.id ? { ...x, [e]: plus(d[e], D) } : suit(x.a) && suit(x.b) ? { ...x, a: plus(x.a, D), b: plus(x.b, D) } : x);
  const P = { ...Object.fromEntries(COLS.map(k => [k, Q[k] || []])), rooms: [...new Map([Q.r1, ...Q.rooms].map(x => [x.id, x])).values()], levels: [{ ...C.levels[lid], dims, ...(Q.shell ? { shell: Q.shell } : {}) }] }, m0 = releve(lid);
  const A = avec(P, () => autres(lid, m0, r, axe)); return A && !A.err && !A.length ? { P, moved: Q.moved, o: i ? [0, 1] : [1, 0] } : null;
}

/** Un mur tel qu'il est dessiné, pour comparer deux plans. */
const cle = c => c.q.map(p => p.map(v => v.toFixed(2)).join()).sort().join(' ');
const ordre = d => { const i = Math.abs(d.b[0] - d.a[0]) > Math.abs(d.b[1] - d.a[1]) ? 0 : 1; return d.b[i] >= d.a[i] ? ['b', 'a'] : ['a', 'b'] };
/** Les façons d'obtenir la valeur v, à proposer dans tous les cas (demande d'Oscar, 25 décembre, 18 h 51) : { choix, non : murs qui ne peuvent pas bouger seuls } ou { err }.
    Celles qui ne changent aucune autre cote d'abord ; à égalité, un seul mur avant toute la maison. */
export function etirer(d, v, lid = S.lvl) {
  const E = ordre(d).map(e => essai(d, e, v, lid)), seuls = E.filter(x => x.P).sort((x, y) => x.poids - y.poids), G = ordre(d).map(e => ensemble(d, e, v, lid)).filter(Boolean);
  const s = [...G, ...seuls].some(x => !x.autres.length) ? null : decalage(d, v, lid), dessin = x => avec(x.P, () => corps(lid).map(cle).sort().join('|'));
  const L = [...(s ? [{ ...s, autres: [], suite: 1 }] : []), ...seuls.filter(x => !x.autres.length), ...G, ...seuls.filter(x => x.autres.length)].sort((x, y) => x.autres.length - y.autres.length).map(x => ({ x, m: dessin(x) }));
  // même résultat : « Bouger le mur » le dit mieux
  const choix = L.filter((a, i) => !L.some((b, j) => j !== i && a.m === b.m && (a.x.tout && !b.x.tout || !!a.x.tout === !!b.x.tout && j < i))).map(a => a.x);
  return choix.length ? { choix, non: E.filter(x => !x.P && x.o).map(x => ({ o: x.o, err: x.err })) } : { err: E.find(x => x.o)?.err || E[0].err };
}

/** La mesure k ('w' ou 'd') d'une pièce droite dont les murs sont tracés sur des lignes différentes vaut maintenant v : ses murs bougent, aucune autre cote ne change. */
export function mesurePiece(r, k, v) {
  const N = netPts(r), i = k === 'w' ? 0 : 1, Z = [0, 1].map(j => { const z = N.map(p => p[j]); return [Math.min(...z), Math.max(...z)] });
  const B = Z[i], T0 = Z[1 - i], p = (x, y) => i ? [r3(y), r3(x)] : [r3(x), r3(y)];
  let err = '';
  for (const f of [.5, .3, .7]) { const y = T0[0] + (T0[1] - T0[0]) * f, E = etirer({ id: '_mesure', a: p(B[0], y), b: p(B[1], y), o: 0 }, v, r.lvl); if (E.err) { err ||= E.err; continue }
    const x = E.choix.find(x => !x.autres.length); if (!x) continue;
    held(() => commit(`${r.n} : ${LIB[k]} ${mm(v)} · les autres cotes ne changent pas`, () => { for (const c of COLS) for (const o of x.P[c] || []) put(c, o) }, { label: 'Pièce modifiée' })); return true }
  toast(err || 'Cette mesure ne peut pas changer sans toucher à une autre cote. Posez une cote dessus avec « Mesurer », puis tapez sa valeur : les façons d\'y arriver s\'affichent.', false); redire(); return false;
}

// ------------------------------------------------------------------ menu
let Q = null; // question en cours
const m2 = v => (Math.round(v * 10) / 10).toLocaleString('fr-FR');
const LIB = { w: 'largeur', d: 'profondeur' }, VERS = { 'de droite': 'à droite', 'de gauche': 'à gauche', 'du bas': 'en bas', 'du haut': 'en haut' };
const change = q => q.k === 's' ? `« ${q.n} » change de forme${q.de ? ` : ${m2(q.de)} → ${m2(q.a)} m²` : ''}` : `« ${q.n} » : ${LIB[q.k]} ${mm(q.de).replace(/\s\S+$/, '')} → ${mm(q.a)}`;
/** Ce que fait une réponse : son titre, puis ce qui change ailleurs, une ligne par pièce. */
function phrase(x) {
  const n = x.moved?.length, t = x.suite ? n > 1 ? `Décaler ${n} pièces ${VERS[nomMur(x.o)]}` : `Décaler « ${x.moved[0].n} »` : x.tout ? `Décaler tous les murs ${VERS[nomMur(x.o)]}` : `Bouger le mur ${nomMur(x.o)}`;
  const L = x.autres.slice(0, 3).map(change); if (x.autres.length > 3) L.push(`et ${x.autres.length - 3} de plus`);
  return [t, L.length ? L : ['Aucune autre cote ne change', ...(x.suite ? ['Crée un décroché'] : [])]];
}
/** Croquis d'une réponse : le vrai plan après le changement, ce qui a bougé en orange. */
function croquis(d, x, lid) {
  const avant = new Set(corps(lid).map(cle)), g = dimGeo(d), tr = q => 'M' + q.map(p => p.map(v => Math.round(v * 100) / 100).join(' ')).join('L') + 'Z';
  return avec(x.P, () => {
    const Z = corps(lid), n = x.P.levels[0].dims.find(q => q.id === d.id), h = dimGeo(n), c = [(h.A[0] + h.B[0]) / 2, (h.A[1] + h.B[1]) / 2], R = Math.max(g.L, h.L) * .5 + 2.4, W = Z.flatMap(z => z.q);
    let [x0, x1] = [0, 1].map(i => i ? Math.max(...W.map(p => p[0])) : Math.min(...W.map(p => p[0]))), [y0, y1] = [0, 1].map(i => i ? Math.max(...W.map(p => p[1])) : Math.min(...W.map(p => p[1])));
    if (!x.tout && !x.suite) { x0 = Math.max(x0, c[0] - R); x1 = Math.min(x1, c[0] + R); y0 = Math.max(y0, c[1] - R * .8); y1 = Math.min(y1, c[1] + R * .8) }
    // seuls les murs en travers de la cote bougent vraiment : ceux qui s'allongent restent gris
    const bouge = z => !avant.has(cle(z)) && Math.abs(dot(z.n, g.u)) > .7, e = Math.max(x1 - x0, y1 - y0) / 64, P = roomsOf(lid).filter(r => r.type !== 'exterieur').map(r => tr(netPts(r))).join('');
    return `<svg class="fm-cr" viewBox="${[x0 - e, y0 - e, x1 - x0 + 2 * e, y1 - y0 + 2 * e].map(v => v.toFixed(2)).join(' ')}" aria-hidden="true"><path class="pi" d="${P}"/><path class="mu" d="${Z.filter(z => !bouge(z)).map(z => tr(z.q)).join('')}"/><path class="pl" vector-effect="non-scaling-stroke" d="${Z.filter(bouge).map(z => tr(z.q)).join('')}"/><path class="ct" vector-effect="non-scaling-stroke" d="M${h.A.join(' ')}L${h.B.join(' ')}"/></svg>`;
  });
}
/** La question ne vaut plus dès que le plan ou la cote change. */
export const etat = d => JSON.stringify([d, roomsOf(S.lvl).map(r => [r.id, r.x, r.y, r.w, r.d, r.poly]), wallsOf(S.lvl).map(w => [w.id, w.a, w.b, w.t, w.cal]), C.levels[S.lvl]?.ext, C.levels[S.lvl]?.int]);
/** Vrai tant qu'une question est posée : le menu ne montre qu'elle. */
export const questionCote = d => !!Q && Q.id === d.id;
/** Contenu du menu pour une cote choisie. */
export function blocCote(d, { ligne, note }) {
  if (Q && (Q.id !== d.id || Q.d !== etat(d))) Q = null;
  const g = dimGeo(d); if (!ordre(d).some(e => bout(d, e, S.lvl))) return note('Cette cote ne touche aucun mur à angle droit : sa valeur ne se change pas.');
  const h = ligne(logo('cote'), 'Longueur', `type="number" inputmode="decimal" step="${ust()}" min="${toU(.05)}" data-clen value="${toU(r3(g.L))}" aria-label="Longueur de la cote"`, 'Tapez la longueur voulue, puis Entrée : les façons d\'y arriver s\'affichent');
  if (Q) {
    const un = (i, no, svg, t, L) => `<button type="button" class="fm-pr" data-cchoix="${i}"><i class="fm-no" aria-hidden="true">${no}</i>${svg}<span><b>${esc(t)}</b>${L.map(x => `<small>${esc(x)}</small>`).join('')}</span></button>`, autre = Object.values(C.rooms).some(r => r.lvl !== S.lvl);
    return h + `<div class="fm-ec" role="group" aria-label="Façon d'obtenir ${esc(mm(Q.v))}"><b>Pour passer à ${esc(mm(Q.v))}</b><p class="note">${Q.L.some(x => !x.autres.length && !x.tout && !x.suite) ? 'Rien n\'est enregistré avant votre choix.' : Q.L.some(x => !x.autres.length) ? 'Un mur seul ne peut pas bouger sans toucher au reste.' : 'Chaque choix change aussi une autre cote.'}${autre && Q.L.some(x => x.tout || x.suite) ? ' Les autres niveaux ne bougent pas.' : ''}</p>${Q.L.map((x, i) => un(i, i + 1, x.svg, ...phrase(x))).join('')}${Q.non.map(x => `<div class="fm-pr non"><i class="fm-no" aria-hidden="true">–</i>${Q.svg}<span><b>Bouger le mur ${esc(nomMur(x.o))}</b><small>Impossible. ${esc(x.err)}</small></span></div>`).join('')}${un('non', Q.L.length + 1, Q.svg, `Garder ${mm(g.L)}`, ['Rien ne change'])}</div>`;
  }
  return h;
}
function ecrire(d, x, v) {
  Q = null; const n = mm(Math.abs(v - dimGeo(d).L));
  const A = x.autres.length ? '' : ', les autres cotes ne changent pas', dit = x.suite ? `${x.moved.length > 1 ? x.moved.length + ' pièces décalées' : `« ${x.moved[0].n} » décalée`} de ${n}${A}` : x.tout ? `tous les murs ${VERS[nomMur(x.o)]} ont bougé de ${n}${A}` : `le mur ${nomMur(x.o)} a bougé de ${n}${A}`;
  held(() => commit(`Cote à ${mm(v)} · ${dit}`, () => { for (const k of COLS) for (const o of x.P[k]) put(k, o) }, { label: 'Cote modifiée' }));
}
function taper(d, v) {
  if (Math.abs(v - dimGeo(d).L) < .0005) { Q = null; return }
  const x = etirer(d, v);
  if (x.err) { toast(x.err, false); Q = null } else { if (S.tool !== 'select') prendreOutil('select'); Q = { id: d.id, v, non: x.non, L: x.choix.map(y => ({ ...y, svg: croquis(d, y, S.lvl) })), svg: croquis(d, { P: { levels: [C.levels[S.lvl]] }, tout: 1 }, S.lvl), d: etat(d) } } // on répond avant de poser une autre cote
  redire();
}
const redire = () => import('./menu-plan').then(m => m.dessiner(true));
const choisie = () => S.v.k === 'annot' && S.v.g === 'd' && !S.ro && S.mode === 'plan' && !V.ct && coteDe(S.v.lvl, S.v.id);
/** Ouvre le champ de la cote choisie, avec le premier chiffre tapé s'il y en a un. */
function ouvrir(c = '') {
  $('#fmenu.plie [data-fmmin]')?.click(); const i = $('#fmenu [data-clen]'); if (!i) return false;
  i.focus(); if (c) i.value = c; else i.select(); return true;
}
let montre = false;
/** Survoler une réponse montre le résultat sur le plan, comme pour les écarts. */
function apercu(i) {
  const x = Q?.L[i]; if (!x) { finApercu(); return } montre = true;
  // le cadrage ne bouge pas pendant l'aperçu, même si la maison s'allonge
  const z = { ...Z }, p = V.hold; V.hold = p || V.vbP.slice(); try { avec(x.P, drawPlan) } finally { V.hold = p; Object.assign(Z, z) } $('#plan').dataset.apercu = '1';
}
function finApercu() { if (!montre) return; montre = false; delete $('#plan').dataset.apercu; drawPlan() }
export function brancherCote(E) {
  const rep = e => e.target.closest?.('[data-cchoix]');
  E.addEventListener('pointerover', e => { const b = rep(e); if (b && e.pointerType === 'mouse') apercu(b.dataset.cchoix); else if (!b) finApercu() });
  E.addEventListener('pointerleave', finApercu);
  E.addEventListener('focusin', e => { const b = rep(e); if (b && b.matches(':focus-visible')) apercu(b.dataset.cchoix) });
  E.addEventListener('focusout', e => { if (rep(e)) finApercu() });
  const P = $('#plan');
  E.addEventListener('change', e => { if (e.target.dataset?.clen === undefined) return; e.stopPropagation(); const d = choisie(), v = d && askLen(e.target, 'Longueur', .05, 100); if (d && v !== null) taper(d, v) });
  E.addEventListener('keydown', e => {
    if (e.target.dataset?.clen === undefined || e.key !== 'Enter' && e.key !== 'Escape') return; e.preventDefault(); e.stopPropagation();
    if (e.key === 'Escape') { e.target.value = e.target.defaultValue; focusPlan(); return }
    e.target.blur(); if (!document.getElementById('ferr') && !Q) focusPlan();
  });
  E.addEventListener('click', e => {
    const b = e.target.closest('[data-cchoix]'), d = b && choisie(); if (!d) return;
    const x = Q?.L[b.dataset.cchoix], v = Q?.v; Q = null; montre = false; delete P.dataset.apercu; if (x) ecrire(d, x, v); else { drawPlan(); redire() } if (e.detail) focusPlan();
  });
  // cote choisie : un chiffre tapé, ou un second clic sur elle, ouvre sa valeur
  document.addEventListener('keydown', e => { if (/^[0-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.matches('input,select,textarea') && choisie() && ouvrir(e.key)) { e.preventDefault(); e.stopPropagation() } }, true);
  let avant = null;
  P.addEventListener('pointerdown', e => { const d = choisie(); avant = d && { id: d.id, x: e.clientX, y: e.clientY } }, true);
  // au relâchement : le plan s'est redessiné entre-temps, un « click » n'arriverait pas toujours
  P.addEventListener('pointerup', e => { const d = choisie(), v = avant; avant = null; if (d && v && d.id === v.id && !e.button && !e.shiftKey && Math.hypot(e.clientX - v.x, e.clientY - v.y) < 5 && annotAt(S.lvl, pt(e), pu())?.id === d.id) ouvrir() });
}
