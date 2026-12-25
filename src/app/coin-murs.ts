// @ts-nocheck
/* Murs tracés autour d'un coin coupé : ils s'arrêtent sur le biais, et reviennent jusqu'à l'angle quand le coin est remis droit.
   Tout se lit sur les murs dessinés, avec leur épaisseur. Un bout de mur qui sert ailleurs (autre pièce, mur qui s'y appuie, ouverture) reste en place. */
import { C, inRoom, r3, roomsOf, rpts, uid } from './state';
import { inPoly, orient, segDist, simplify } from './geom';
import { corps, wallsOf } from './walls';
import { murVu, netArea, netDims, netPts, shellOf } from './thick';
import { opens } from './openings';
import { inState, keepAsDemol, wPh } from './phase';

/** Lit `fn` avec ces pièces et ces murs en plus, et ces murs en moins. */
function essai(P, fn) {
  const { rooms, walls } = C, W = { ...walls, ...Object.fromEntries((P.walls || []).map(w => [w.id, w])) }; for (const id of P.del || []) delete W[id];
  C.rooms = { ...rooms, ...Object.fromEntries((P.rooms || []).map(r => [r.id, r])) }; C.walls = W;
  try { return fn() } finally { C.rooms = rooms; C.walls = walls }
}
/** Un des deux murs de l'angle X : i = 0, il va en long (x) ; i = 1, en travers (y). t : distance à l'angle vers la pièce ; e : profondeur derrière la face. */
const repere = (o, i) => { const s = [o.k[1] === 'w' ? 1 : -1, o.k[0] === 'n' ? 1 : -1], j = 1 - i, X = o.X; return { i, s: s[i], t: p => (p[i] - X[i]) * s[i], e: p => -(p[j] - X[j]) * s[j], at: (t, e) => { const p = []; p[i] = X[i] + t * s[i]; p[j] = X[j] - e * s[j]; return p } } };
/** Murs tracés dont la face dessinée est ce côté de l'angle : [{ w, m, t0, t1 : du plus près au plus loin de l'angle, h : épaisseur, bout : son bout côté angle }]. */
function faceDe(lid, R) {
  return wallsOf(lid).map(w => { const m = murVu(w), T = m.q.map(R.t), E = m.q.map(R.e), lo = Math.min(...E), h = Math.max(...E); return { w, m, t0: Math.min(...T), t1: Math.max(...T), lo, h, bout: R.t(w.a) < R.t(w.b) ? 'a' : 'b' } })
    .filter(x => Math.abs(R.t(x.w.a) - R.t(x.w.b)) > .03 && Math.abs(R.e(x.w.a) - R.e(x.w.b)) < .003 && Math.abs(x.lo) < .013 && x.h > .01).sort((a, b) => a.t0 - b.t0);
}
/** Le mur w avec son bout dessiné du côté de l'angle à t. */
function jusqua(P, x, R, t) {
  let w = x.w;
  for (let n = 0; n < 3; n++) { const vu = essai({ ...P, walls: [...P.walls.filter(q => q.id !== w.id), w] }, () => Math.min(...murVu(w).q.map(R.t))), d = t - vu; if (Math.abs(d) < .0006) break; const p = w[x.bout].slice(); p[R.i] = r3(p[R.i] + d * R.s); w = { ...w, [x.bout]: p } }
  return w;
}
const pose = (P, w) => { P.walls = P.walls.filter(q => q.id !== w.id).concat(w) };
/** Contour tracé de r : là où il quitte ce côté pour le biais (coin coupé) ou tourne (coin droit), sur la ligne e du mur ; null s'il passe par une autre ligne. */
function sommet(r, R, e, t) { const L = orient(simplify(rpts(r))).filter(p => Math.abs(R.e(p) - e) < .012).map(R.t).filter(x => Math.abs(x - t) < 1.3); return L.length ? L.reduce((a, b) => Math.abs(b - t) < Math.abs(a - t) ? b : a) : null }

/** Le mur en biais de r, coupé de c à cet angle : sa bande dessinée (corps), ou undefined. */
const biais = (r, RR, c) => corps(r.lvl).find(q => q.f && !q.f.w && q.f.rid === r.id && [0, 1].every(i => { if (Math.abs(q.n[i]) < .01) return false; const z = RR[i].at(c[i], 0), d = [z[0] - q.A[0], z[1] - q.A[1]]; return Math.abs(d[0] * q.n[0] + d[1] * q.n[1] - q.lo) < .02 && segDist(z, q.f.a, q.f.b) < .8 }));

/** Ce que les murs tracés deviennent quand le coin o de la pièce r0 passe à `c` ([en long, en haut], ou null : coin droit) et la pièce à r1.
    { walls, del, garde : raisons des bouts laissés en place } */
export function mursDuCoin(r0, r1, o, c) {
  const lid = r0.lvl, P = { rooms: [r1], walls: [], del: [], garde: [] }, RR = [0, 1].map(i => repere(o, i)), ext = [0, 1].map(i => faceDe(lid, RR[i])), prof = [0, 1].map(i => Math.max(0, ...ext[i].map(x => x.h)));
  const b0 = o.c && biais(r0, RR, o.c);
  // le coin s'ouvre, ou se redresse : les murs coupés reviennent jusqu'à l'angle ; ils seront recoupés plus bas
  let A = r0.angles || []; const note = () => { if (A.length || r0.angles) P.rooms = [{ ...r1, angles: A.length ? A : undefined }]; return P };
  if (o.c) for (const i of [0, 1]) {
    const R = RR[i]; for (const w of Object.values(C.walls)) if (w.lvl === lid && w.anc === r0.id + o.k && Math.abs(R.e(w.a) - R.e(w.b)) < .003) P.del.push(w.id);
    // ceux qu'on avait raccourcis ou enlevés, tels qu'ils étaient, si rien n'a bougé depuis
    let vus = 0;
    for (const { k, w } of A) {
      const v = C.walls[w.id], x = k === o.k && essai({ ...P, walls: [...P.walls.filter(q => q.id !== w.id), w] }, () => faceDe(lid, R)).find(x => x.w.id === w.id); if (!x || Math.abs(x.t0) > 3) continue;
      const loin = x.bout === 'a' ? 'b' : 'a'; if (v && !(inState(wPh(v)) && v.t === w.t && v.cal === w.cal && Math.hypot(v[loin][0] - w[loin][0], v[loin][1] - w[loin][1]) < .002 && Math.abs(R.e(v[x.bout]) - R.e(w[x.bout])) < .002)) continue;
      pose(P, { ...w, ...v, a: w.a, b: w.b }); A = A.filter(q => q.w !== w); vus = 1;
    }
    if (vus) continue;
    const x = ext[i].slice().sort((p, q) => R.t(p.w[p.bout]) - R.t(q.w[q.bout]))[0]; if (!x || !b0 || R.t(x.w[x.bout]) < .03) continue; const e = x.w[x.bout];
    if (!inPoly(b0.q, ...e) && !b0.q.some((p, j) => segDist(e, p, b0.q[(j + 1) % 4]) < .06) && segDist(e, b0.f.a, b0.f.b) > .06) continue; const S = c ? null : sommet(r1, R, R.e(e), 0);
    if (S == null) pose(P, jusqua(P, x, R, -prof[1 - i])); else { const p = e.slice(); p[i] = r3(R.at(S, 0)[i]); pose(P, { ...x.w, [x.bout]: p }) }
  }
  if (!c || shellOf(lid).length) return note();
  const b = essai(P, () => biais(r1, RR, c)); if (!b) return note();
  for (const i of [0, 1]) {
    const R = RR[i], D = prof[1 - i];
    for (const x0 of essai(P, () => faceDe(lid, R))) {
      if (x0.t0 > c[i] - .02) continue; const base = C.walls[x0.w.id] || x0.w;
      // son bout : sur le contour de la pièce s'il suit sa ligne, sinon là où sa face extérieure rencontre celle du biais
      const S = sommet(r1, R, R.e(x0.w[x0.bout]), c[i]), z = R.at(0, x0.h), u = R.at(1, x0.h), n = b.n, k = (u[0] - z[0]) * n[0] + (u[1] - z[1]) * n[1], M = (b.hi - (z[0] - b.A[0]) * n[0] - (z[1] - b.A[1]) * n[1]) / k, fin = S ?? Math.min(c[i], M);
      if (x0.t0 > fin - .01) continue;
      const t1 = Math.min(fin, x0.t1), dans = (p, k = 0) => { const t = R.t(p), e = R.e(p); return t < t1 - .02 + k && t > x0.t0 - k && e > -k && e < x0.h + k }, raison = essai(P, () => {
        if (x0.t0 < -D - .65) return 'ce mur continue plus loin';
        for (const p of roomsOf(lid)) if (p.id !== r0.id && p.type !== 'exterieur') for (let t = x0.t0 + .03; t < t1 - .03; t += .05) for (const e of [x0.h / 2, x0.h + .03, x0.h - .02]) if (inRoom(p, ...R.at(t, e)) && (t > 0 || e < x0.h)) return `il sert aussi à « ${p.n} »`;
        for (const w of opens(lid)) if (dans([w.x, w.y], .02) || dans([w.x - (Math.abs(R.at(1, 0)[0] - R.at(0, 0)[0])) * (+w.w || .8) / 2, w.y - Math.abs(R.at(1, 0)[1] - R.at(0, 0)[1]) * (+w.w || .8) / 2], .02) && Math.abs(R.e([w.x, w.y])) < x0.h + .03) return 'il porte une porte ou une fenêtre';
        for (const q of corps(lid)) { if (q.w?.id === x0.w.id || q.f && (q.f.rid === r1.id || q.f.w?.id === x0.w.id) || q.w && faceDe(lid, RR[1 - i]).some(y => y.w.id === q.w.id) || q.w && faceDe(lid, R).some(y => y.w.id === q.w.id)) continue;
          for (let t = Math.max(.02, x0.t0 + .02); t < Math.min(t1, c[i]) - .03; t += .05) for (const e of [-.02, x0.h + .02]) if (inPoly(q.q, ...R.at(t, e)) && q !== b) return 'un autre mur s\'y appuie' }
      });
      if (raison) { P.garde.push(raison); continue }
      const demol = keepAsDemol(base) && (C.walls[x0.w.id] ? 1 : 0), entier = Math.min(x0.t1, Math.max(R.t(x0.w.a), R.t(x0.w.b))) < fin + .03;
      const reste = entier ? null : S != null ? { ...x0.w, [x0.bout]: x0.w[x0.bout].map((v, j) => j === i ? r3(R.at(S, 0)[i]) : v) } : jusqua(P, x0, R, fin);
      if (demol) { const y = { ...x0.w, id: entier ? x0.w.id : uid('w'), ph: 'demol', anc: r0.id + o.k }; if (reste) y[x0.bout === 'a' ? 'b' : 'a'] = reste[x0.bout]; pose(P, y) }
      const w0 = P.walls.find(q => q.id === x0.w.id) || x0.w; A = [...A.filter(q => q.k !== o.k || q.w.id !== w0.id), { k: o.k, w: w0 }];
      if (reste) pose(P, reste); else if (!demol) { P.walls = P.walls.filter(q => q.id !== x0.w.id); P.del.push(x0.w.id) }
    }
  }
  return note();
}
/** Le même résultat, vérifié : la surface attendue `A`, la largeur et la profondeur de la pièce, et le sol des autres. Null si la pièce n'y tient pas.
    Si raccourcir les murs changeait une cote, ils restent comme ils sont. */
export function ajusterMurs(r0, r1, o, c, A) {
  const P = mursDuCoin(r0, r1, o, c), n0 = netDims(r0), autres = () => roomsOf(r0.lvl).filter(q => q.id !== r1.id).map(q => netPts(q).map(p => p.map(v => Math.round(v * 100)))) + '', S0 = autres();
  P.walls = P.walls.filter(w => { const v = C.walls[w.id]; return !v || JSON.stringify([v.a, v.b, v.ph]) !== JSON.stringify([w.a, w.b, w.ph]) });
  const bon = (P, tout) => essai(P, () => { const n = netDims(r1); return Math.abs(netArea(r1) - A) < .03 && (!tout || Math.abs(n0.w - n.w) < .006 && Math.abs(n0.d - n.d) < .006 && S0 === autres()) });
  if (bon(P, P.walls.length + P.del.length > 0)) return P;
  const vide = { rooms: [r1],  walls: [], del: [], garde: P.walls.length + P.del.length ? ['les raccourcir changerait une cote'] : [] }; return bon(vide) ? vide : null;
}
