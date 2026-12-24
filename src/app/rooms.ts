// @ts-nocheck
/* Pièces de forme libre : fusion de deux pièces voisines, et pièces créées quand des murs se referment. */
import { keepAsDemol, newPh } from './phase';
import { faces, labelPt, polyArea, segDist, union } from './geom';
import { onWall, opens } from './openings';
import { commit, del, put, toast } from './save';
import { C, S, fromPoly, inRoom, r3, rArea, roomsOf, rpts, uid } from './state';
import { wallsOf } from './walls';
import { freezeShell, pruneShell, roomPts } from './shell';
import { shellOf, bridges } from './thick';
import { newCond } from './suppose';

/** Pièces du même niveau qui touchent celle-ci par un côté (fusion possible). */
export const mergeable = r => roomsOf(r.lvl).filter(o => o.id !== r.id && union(rpts(r), rpts(o)));

/** Fusionne b dans a : un seul contour, a garde son nom, son type et ses notes ; les tâches de b passent à a ;
    les portes qui séparaient les deux pièces disparaissent. */
export function mergeRooms(aid, bid) {
  const a = C.rooms[aid], b = C.rooms[bid]; if (!a || !b) return;
  const U = union(rpts(a), rpts(b));
  if (!U) { toast('Ces deux pièces ne se touchent pas par un côté', false); return }
  const n = { ...a, ...fromPoly(U) }, between = opens(a.lvl).filter(o => onWall(o, a) && onWall(o, b));
  S.sel = a.id; S.v = { k: 'room', id: a.id };
  commit(`« ${a.n} » et « ${b.n} » fusionnées`, () => {
    put('rooms', n);
    for (const t of Object.values(C.tasks)) if ((t.rooms || []).includes(b.id)) put('tasks', { ...t, rooms: [...new Set(t.rooms.map(x => x === b.id ? a.id : x))] });
    for (const o of between) if (!onWall(o, n)) del('openings', o.id);
    del('rooms', b.id);
  });
}

/** Revient à un rectangle (la boîte qui englobe la pièce). */
export function toRect(id) { const r = C.rooms[id]; if (r) commit('Pièce redevenue rectangulaire', () => put('rooms', { ...r, poly: null })) }

/** À appeler dans un commit après un changement de murs : chaque espace fermé par des murs qui n'est pas
    déjà une pièce en devient une. Renvoie le nombre de pièces créées. */
export function autoRooms(lid) {
  // Les bords des pièces déjà là ferment aussi le contour : un mur tracé contre une pièce voisine suffit.
  const W = wallsOf(lid).map(w => [w.a, w.b]);
  if (!W.length) return 0;
  const R = [...roomsOf(lid).map(rpts), ...shellOf(lid)].flatMap(p => p.map((q, i) => [q, p[(i + 1) % p.length]]));
  const F = faces([...W, ...R, ...bridges(lid)]), onWall = P => P.some((q, i) => { const n = P[(i + 1) % P.length], m = [(q[0] + n[0]) / 2, (q[1] + n[1]) / 2]; return W.some(([a, b]) => segDist(m, a, b) < .005) });
  let made = 0;
  // Une cloison qui traverse une pièce la coupe : la plus grande part garde la pièce (nom, tâches), les autres deviennent des pièces.
  // On ignore les parts recouvertes par une autre pièce posée dedans (un WC dessiné dans l'entrée ne coupe rien).
  for (const r of roomsOf(lid)) {
    const parts = F.filter(P => { const [x, y] = labelPt(P); return inRoom(r, x, y) && !roomsOf(lid).some(o => o.id !== r.id && inRoom(o, x, y) && rArea(o) < rArea(r)) });
    if (parts.length < 2 || parts.some(P => polyArea(P) < .8) || !parts.some(onWall)) continue;
    parts.sort((p, q) => polyArea(q) - polyArea(p));
    put('rooms', { ...r, ...fromPoly(parts[0]) });
    for (const P of parts.slice(1)) { put('rooms', { id: uid('r'), lvl: lid, n: 'Pièce ' + (roomsOf(lid).length + 1), type: 'autre', cond: r.cond || 'renover', ...(r.sup ? { sup: 1 } : {}), notes: '', floor: '', ph: r.ph, ...fromPoly(P) }); made++ }
  }
  for (const P of F) {
    if (polyArea(P) < .8) continue; // un placard de moins de 0,8 m² ne devient pas une pièce
    // il faut au moins un mur tracé autour : un vide entre des pièces n'en devient pas une à lui seul
    if (!onWall(P)) continue;
    const [x, y] = labelPt(P);
    if (roomsOf(lid).some(r => inRoom(r, x, y))) continue;
    const id = uid('r');
    put('rooms', { id, lvl: lid, n: 'Pièce ' + (roomsOf(lid).length + 1), type: 'autre', ...newCond(), ph: newPh(), notes: '', floor: '', ...fromPoly(P) });
    made++;
  }
  return made;
}

export function init() {
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-rmerge],[data-rrect]'); if (!b) return;
    if (S.ro) { toast('Lecture seule', false); return }
    if (b.dataset.rrect) toRect(b.dataset.rrect);
    else if (S.v.k === 'room' && C.rooms[S.v.id]) mergeRooms(S.v.id, b.dataset.rmerge);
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
/** Supprime une pièce et les murs tracés qui l'entouraient (ceux partagés avec une voisine restent, raccourcis s'il le faut). */
export function delRoom(id) {
  const r = C.rooms[id]; if (!r) return;
  const { gone, cut } = wallCuts(r), n = gone.filter(g => !cut.some(c => c.id === g.id)).length;
  S.sel = null; S.v = { k: 'home' };
  if (keepAsDemol(r)) { commit('Pièce à démolir (en jaune)', () => put('rooms', { ...r, ph: 'demol' })); return }
  commit((n > 0 ? `Pièce et ${n > 1 ? n + ' murs' : 'son mur'} supprimés` : 'Pièce supprimée') + (cut.length ? ' · murs voisins raccourcis' : ''), () => {
    const at = roomPts([id]);
    freezeShell(r.lvl, [id]); // la façade reste où elle est (sauf pour la dernière pièce du niveau)
    for (const o of orphanOps(r.lvl, [id])) del('openings', o.id);
    del('rooms', id);
    for (const w of gone) del('walls', w.id);
    const used = new Set();
    for (const w of cut) { const nid = used.has(w.id) ? uid('w') : w.id; used.add(w.id); put('walls', { ...w, id: nid }) }
    pruneShell(r.lvl, at); // une pièce isolée part avec sa façade
  });
}
