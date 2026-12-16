// @ts-nocheck
/* Pièces de forme libre : fusion de deux pièces voisines, et pièces créées quand des murs se referment. */
import { faces, labelPt, polyArea, segDist, union } from './geom';
import { onWall, opens } from './openings';
import { commit, del, put, toast } from './save';
import { C, S, fromPoly, inRoom, roomsOf, rpts, uid } from './state';
import { wallsOf } from './walls';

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
  const R = roomsOf(lid).flatMap(r => { const p = rpts(r); return p.map((q, i) => [q, p[(i + 1) % p.length]]) });
  let made = 0;
  for (const P of faces([...W, ...R])) {
    if (polyArea(P) < .8) continue; // un placard de moins de 0,8 m² ne devient pas une pièce
    // il faut au moins un mur tracé autour : un vide entre des pièces n'en devient pas une à lui seul
    if (!P.some((q, i) => { const n = P[(i + 1) % P.length], m = [(q[0] + n[0]) / 2, (q[1] + n[1]) / 2]; return W.some(([a, b]) => segDist(m, a, b) < .005) })) continue;
    const [x, y] = labelPt(P);
    if (roomsOf(lid).some(r => inRoom(r, x, y))) continue;
    const id = uid('r');
    put('rooms', { id, lvl: lid, n: 'Pièce ' + (roomsOf(lid).length + 1), type: 'autre', cond: 'renover', notes: '', floor: '', ...fromPoly(P) });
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

/** Murs tracés qui ne servent qu'à fermer la pièce : posés sur son contour, et sur celui d'aucune autre pièce. */
export function ownWalls(r) {
  const on = (q, w) => { const p = rpts(q); return [w.a, w.b, [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2]].every(m => p.some((v, i) => segDist(m, v, p[(i + 1) % p.length]) < .01)) };
  const others = roomsOf(r.lvl).filter(o => o.id !== r.id);
  return wallsOf(r.lvl).filter(w => on(r, w) && !others.some(o => on(o, w)));
}

/** Supprime une pièce et les murs tracés qui l'entouraient (ceux partagés avec une voisine restent). */
export function delRoom(id) {
  const r = C.rooms[id]; if (!r) return;
  const ws = ownWalls(r);
  S.sel = null; S.v = { k: 'home' };
  commit(ws.length ? `Pièce et ${ws.length > 1 ? ws.length + ' murs' : 'son mur'} supprimés` : 'Pièce supprimée', () => { del('rooms', id); for (const w of ws) del('walls', w.id) });
}
