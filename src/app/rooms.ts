// @ts-nocheck
/* Pièces de forme libre : fusion de deux pièces voisines, et pièces créées quand des murs se referment. */
import { keepAsDemol, newPh } from './phase';
import { faces, inPoly, labelPt, polyArea, segDist, union } from './geom';
import { onWall, opens } from './openings';
import { commit, del, put, toast } from './save';
import { C, S, axSides, fromPoly, isPoly, inRoom, r3, rArea, roomsOf, rpts, uid } from './state';
import { corps, moveSide, wallsOf } from './walls';
import { freezeShell, pruneShell, roomPts } from './shell';
import { shellOf, bridges, netDims, netPts, neuve, nuSuit, wallModel } from './thick';
import { newCond } from './suppose';
import { V } from './vars';
import { vides } from './vides';
import { without } from './forme';

/** Pièces du même niveau qui touchent celle-ci par un côté (fusion possible). */
export const mergeable = r => roomsOf(r.lvl).filter(o => o.id !== r.id && union(rpts(r), rpts(o)));

/** Fusionne b dans a : un seul contour, a garde son nom, son type et ses notes ; les tâches de b passent à a ;
    les portes qui séparaient les deux pièces disparaissent. */
export function mergeRooms(aid, bid) {
  const a = C.rooms[aid], b = C.rooms[bid]; if (!a || !b) return;
  const U = union(rpts(a), rpts(b));
  if (!U) { toast('Ces deux pièces ne se touchent pas par un côté', false); return }
  const n = nuSuit([a, b], { ...a, ...fromPoly(U) }), between = opens(a.lvl).filter(o => onWall(o, a) && onWall(o, b));
  S.sel = a.id; S.v = { k: 'room', id: a.id };
  commit(`« ${a.n} » et « ${b.n} » fusionnées`, () => {
    put('rooms', n);
    for (const t of Object.values(C.tasks)) if ((t.rooms || []).includes(b.id)) put('tasks', { ...t, rooms: [...new Set(t.rooms.map(x => x === b.id ? a.id : x))] });
    for (const o of between) if (!onWall(o, n)) del('openings', o.id);
    keepAsDemol(b) ? put('rooms', { ...b, nul: a.id }) : del('rooms', b.id); // après travaux : la pièce reste dans l'avant
  });
}

/** À appeler dans un commit après un changement de murs : chaque espace fermé par des murs qui n'est pas
    déjà une pièce en devient une. Renvoie le nombre de pièces créées. */
export function autoRooms(lid) {
  // Les bords des pièces déjà là ferment aussi le contour : un mur tracé contre une pièce voisine suffit.
  const W = wallsOf(lid).map(w => [w.a, w.b]);
  if (!W.length) return 0;
  const facades = wallModel(lid).fac.filter(f => !f.w);
  const R = [...roomsOf(lid).map(rpts), ...shellOf(lid)].flatMap(p => p.map((q, i) => [q, p[(i + 1) % p.length]]));
  const F = faces([...W, ...R, ...bridges(lid)]), onWall = P => P.some((q, i) => { const n = P[(i + 1) % P.length], m = [(q[0] + n[0]) / 2, (q[1] + n[1]) / 2]; return W.some(([a, b]) => segDist(m, a, b) < .005) });
  let made = 0;
  // Une cloison qui traverse une pièce la coupe : la plus grande part garde la pièce (nom, tâches), les autres deviennent des pièces.
  // On ignore les parts recouvertes par une autre pièce posée dedans (un WC dessiné dans l'entrée ne coupe rien).
  for (const r of roomsOf(lid)) {
    const parts = F.filter(P => { const [x, y] = labelPt(P); return inRoom(r, x, y) && !roomsOf(lid).some(o => o.id !== r.id && inRoom(o, x, y) && rArea(o) < rArea(r)) });
    if (parts.length < 2 || parts.some(P => polyArea(P) < .8) || !parts.some(onWall)) continue;
    parts.sort((p, q) => polyArea(q) - polyArea(p));
    put('rooms', nuSuit([r], { ...r, ...fromPoly(parts[0]) }));
    for (const P of parts.slice(1)) { put('rooms', nuSuit([r], { id: uid('r'), lvl: lid, n: 'Pièce ' + (roomsOf(lid).length + 1), type: 'autre', cond: r.cond || 'renover', ...(r.sup ? { sup: 1 } : {}), ...(r.rk ? { rk: r.rk } : {}), ...(r.fe ? { fe: 1 } : {}), notes: '', floor: '', ph: r.ph, ...(keepAsDemol(r) || r.ne ? { ne: 1 } : {}), ...fromPoly(P) })); made++ }
  }
  // espace fermé par les murs dessinés, avec leur épaisseur, même si leurs lignes ne se touchent pas
  for (let i = 0; i < 20; i++) {
    const v = vides(lid)[0]; if (!v) break;
    const m = wallModel(lid), vus = v.ws.filter(w => w.cal == null && !m.all.some(s => s.w === w)).map(w => { const s = m.free.get(w.id); return { ...w, cal: s ? Math.sign(Math.round((-(w.b[1] - w.a[1]) * s[0] + (w.b[0] - w.a[0]) * s[1]) * 1e4)) : 0 } });
    for (const w of vus) put('walls', w); // murs d'avant : chacun reste où on le voit
    put('rooms', { id: uid('r'), lvl: lid, ...neuve(lid), col: 1, n: 'Pièce ' + (roomsOf(lid).length + 1), type: 'autre', ...newCond(), ph: newPh(), notes: '', floor: '', ...fromPoly(v.P) });
    made++;
  }
  for (const P of F) {
    if (polyArea(P) < .8) continue; // un placard de moins de 0,8 m² ne devient pas une pièce
    // il faut au moins un mur tracé autour : un vide entre des pièces n'en devient pas une à lui seul
    if (!onWall(P)) continue;
    const [x, y] = labelPt(P);
    if (roomsOf(lid).some(r => inRoom(r, x, y)) || corps(lid).some(c => inPoly(c.q, x, y))) continue; // l'épaisseur d'un mur n'est pas une pièce
    const id = uid('r');
    put('rooms', { id, lvl: lid, ...neuve(lid), col: 1, n: 'Pièce ' + (roomsOf(lid).length + 1), type: 'autre', ...newCond(), ph: newPh(), notes: '', floor: '', ...fromPoly(P) });
    made++;
  }
  // une façade contre laquelle une pièce vient de se fermer reste le mur porteur qu'elle était, avec son épaisseur : elle ne devient pas une cloison
  if (made) {
    const seg = [];
    for (const s of wallModel(lid).inner) {
      const M = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2], f = facades.find(f => Math.abs(f.u[0] * s.u[1] - f.u[1] * s.u[0]) < .01 && segDist(M, f.a, f.b) < .005); if (!f) continue;
      const [a, b] = f.u[0] * s.u[0] + f.u[1] * s.u[1] > 0 ? [s.a, s.b] : [s.b, s.a], p = seg.find(p => p.f === f && (segDist(a, p.b, p.b) < .005 || segDist(b, p.a, p.a) < .005));
      if (!p) seg.push({ f, a, b }); else if (segDist(a, p.b, p.b) < .005) p.b = b; else p.a = a;
    }
    for (const { f, a, b } of seg) put('walls', { id: uid('w'), lvl: lid, a: a.map(r3), b: b.map(r3), k: 'porteur', t: r3(f.o1 - f.o0), cal: Math.round(Math.sign(f.u[0] * f.m[1] - f.u[1] * f.m[0]) * (f.o0 + f.o1) / (f.o1 - f.o0) * 1e6) / 1e6 + 0, ph: 'garde' });
  }
  return made;
}

/** Bouton « Créer la pièce » d'un espace déjà fermé. */
function creer() { let n = 0; commit('', () => { n = autoRooms(S.lvl) }); toast(n ? n > 1 ? n + ' pièces créées' : 'Pièce créée' : 'Cet espace n\'est pas fermé', !!n) }
export function init() {
  document.addEventListener('pointerdown', e => { if (e.target.closest?.('[data-ferme]')) e.stopPropagation() }, true);
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('[data-ferme]')) { e.preventDefault(); creer() } });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-ferme]')) { creer(); return }
    const b = e.target.closest('[data-rmerge]'); if (!b) return;
    if (S.ro) { toast('Lecture seule', false); return }
    if (S.v.k === 'room' && C.rooms[S.v.id]) mergeRooms(S.v.id, b.dataset.rmerge);
  });
}

/** Ce qu'il faut faire des murs tracés quand la pièce disparaît : les parts posées sur son contour, et sur celui
    d'aucune autre pièce, s'en vont ; un mur qui longeait aussi une voisine est raccourci à la part qui la borde. */
export function wallCuts(r) {
  const on = (q, m) => { const p = rpts(q); return p.some((v, i) => segDist(m, v, p[(i + 1) % p.length]) < .01) };
  const others = roomsOf(r.lvl).filter(o => o.id !== r.id), gone = [], cut = [];
  for (const w of wallsOf(r.lvl)) {
    const dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], L2 = dx * dx + dy * dy; if (L2 < 1e-9) continue;
    const at = t => [w.a[0] + dx * t, w.a[1] + dy * t];
    // coupures : les sommets des pièces posés sur le mur
    const ts = [0, 1];
    for (const q of [r, ...others]) for (const v of rpts(q)) if (segDist(v, w.a, w.b) < .01) ts.push(((v[0] - w.a[0]) * dx + (v[1] - w.a[1]) * dy) / L2);
    const T = [...new Set(ts.map(t => Math.round(Math.max(0, Math.min(1, t)) * 1e6) / 1e6))].sort((a, b) => a - b);
    const keep = [];
    for (let k = 1; k < T.length; k++) { const m = at((T[k - 1] + T[k]) / 2), K = !on(r, m) || others.some(o => on(o, m)); const l = keep[keep.length - 1]; if (K) l && l[1] === T[k - 1] ? (l[1] = T[k]) : keep.push([T[k - 1], T[k]]) }
    if (keep.length === 1 && keep[0][0] === 0 && keep[0][1] === 1) continue; // mur intact
    gone.push(w); for (const [t0, t1] of keep) if ((t1 - t0) * Math.sqrt(L2) > .01) cut.push({ ...w, a: at(t0).map(r3), b: at(t1).map(r3) });
  }
  return { gone, cut };
}

/** Portes et fenêtres qui ne seraient plus sur aucun mur une fois ces pièces supprimées (ni autre pièce, ni façade fixe, ni mur tracé). */
export function orphanOps(lid, gone) {
  const G = new Set(gone), left = roomsOf(lid).filter(r => !G.has(r.id)), SH = shellOf(lid), W = wallsOf(lid);
  const onSh = o => SH.some(P => P.some((a, i) => segDist([o.x, o.y], a, P[(i + 1) % P.length]) < .03)) || W.some(w => segDist([o.x, o.y], w.a, w.b) < .05);
  return opens(lid).filter(o => gone.some(id => C.rooms[id] && onWall(o, C.rooms[id])) && !left.some(r => onWall(o, r)) && !onSh(o));
}
/** La voisine partie, le mur commun ne se prend plus sur la pièce qui reste : son côté recule d'autant, elle garde sa mesure (T2). */
function holdDims(was) {
  for (const [q0, n0] of was) for (const [k, dir] of [['w', 'v'], ['d', 'h']]) {
    const q = C.rooms[q0.id], e = r3(netDims(q)[k] - n0[k]); if (e < .005 || q[k] - e < .3) continue;
    const i = k === 'w' ? 0 : 1, nw = netPts(q).map(p => p[i]);
    // le côté où la face du mur touche maintenant le bord de la pièce
    const s = axSides(q).filter(x => x.dir === dir && !roomsOf(q.lvl).some(o => o.id !== q.id && o.type !== 'exterieur' && axSides(o).some(y => y.dir === dir && y.n === -x.n && Math.abs(y.line - x.line) < .005 && Math.min(y.a1, x.a1) - Math.max(y.a0, x.a0) > .02)) && Math.min(...nw.map(v => Math.abs(v - x.line))) < .002 && was.touch(q0, x))[0]; if (!s) continue;
    const v = { lvl: q.lvl, a: dir === 'v' ? [s.line, s.a0] : [s.a0, s.line], b: dir === 'v' ? [s.line, s.a1] : [s.a1, s.line] }, sg = dir === 'v' ? -1 : 1, m = moveSide(v, sg * s.n * e);
    if (!m.err) { for (const c of ['rooms', 'walls', 'openings', 'items']) for (const o of m[c]) put(c, o); if (m.shell) put('levels', { ...C.levels[q.lvl], shell: m.shell }) }
  }
}
/** Supprime une pièce et les murs tracés qui l'entouraient (ceux partagés avec une voisine restent, raccourcis s'il le faut). */
export function delRoom(id, sur = false) {
  const r = C.rooms[id]; if (!r || !sur && V.demander?.(r)) return;
  const { gone, cut } = wallCuts(r), n = gone.filter(g => !cut.some(c => c.id === g.id)).length;
  if (keepAsDemol(r)) { S.sel = r.id; S.v = { k: 'room', id: r.id }; // la fiche reste ouverte, pour proposer la tâche
    commit('Pièce à démolir (en jaune)', () => put('rooms', { ...r, ph: 'demol' })); return }
  S.sel = null; S.v = { k: 'home' };
  // pièce logée : sa place revient à celle qui l'entoure (T5)
  const H = without(r);
  if (H) { const own = opens(r.lvl).filter(o => onWall(o, r) && !onWall(o, H)); commit(`Pièce supprimée, sa place revient à « ${H.n} »`, () => { for (const o of own) del('openings', o.id); del('rooms', id); put('rooms', H); for (const w of gone) del('walls', w.id) }); return }
  const was = roomsOf(r.lvl).filter(q => q.id !== id && q.rk != null && !isPoly(q) && q.type !== 'exterieur').map(q => [q, netDims(q)]);
  was.touch = (q, x) => axSides(r).some(y => y.dir === x.dir && y.n === -x.n && Math.abs(y.line - x.line) < .005 && Math.min(y.a1, x.a1) - Math.max(y.a0, x.a0) > .02); // côté qu'elle partageait avec la pièce supprimée
  commit((n > 0 ? `Pièce et ${n > 1 ? n + ' murs' : 'son mur'} supprimés` : 'Pièce supprimée') + (cut.length ? ' · murs voisins raccourcis' : ''), () => {
    const at = roomPts([id]);
    freezeShell(r.lvl, [id]); // la façade reste où elle est (sauf pour la dernière pièce du niveau)
    for (const o of orphanOps(r.lvl, [id])) del('openings', o.id);
    del('rooms', id);
    for (const w of gone) del('walls', w.id);
    const used = new Set();
    for (const w of cut) { const nid = used.has(w.id) ? uid('w') : w.id; used.add(w.id); put('walls', { ...w, id: nid }) }
    pruneShell(r.lvl, at); // une pièce isolée part avec sa façade
    holdDims(was);
  });
}
