// @ts-nocheck
/* Enveloppe de façades d'un niveau (level.shell) : les contours des faces intérieures des façades, indépendants des pièces.
   - figée d'après les pièces avant une suppression : supprimer une pièce ne déplace plus la façade, la place libérée
     est bordée de cloisons et reste dans la maison ;
   - reprise du niveau du dessous, ou rectangle saisi, pour partir d'un niveau vide avec ses seules façades ;
   - « Recalculer d'après les pièces » l'efface : les façades suivent à nouveau les pièces. */
import { C, S, levels, roomsOf, r3, uid, inRoom, fromPoly, rpts } from './state';
import { labelPt, polyArea } from './geom';
import { newPh } from './phase';
import { put } from './save';
import { shellOf, wallModel } from './thick';
import { newCond } from './suppose';

const K = p => Math.round(p[0] * 200) + ',' + Math.round(p[1] * 200);
const withEx = fn => { const o = S.phase; S.phase = 'existant'; try { return fn() } finally { S.phase = o } };
/** Contours intérieurs des façades d'un niveau, d'après son modèle de murs (état existant : pas d'extension en projet). */
export function facLoops(lid, existant = true) {
  const run = () => { const fac = wallModel(lid).fac, from = new Map(); for (const s of fac) from.set(K(s.a), s);
    const seen = new Set(), out = [];
    for (const s0 of fac) { if (seen.has(s0)) continue; const P = []; let s = s0, g = 0;
      while (s && !seen.has(s) && g++ < 999) { seen.add(s); P.push([r3(s.a[0]), r3(s.a[1])]); s = from.get(K(s.b)) }
      if (s === s0 && P.length >= 3) out.push(P) }
    return out };
  return existant ? withEx(run) : run();
}
/** Écrit l'enveloppe d'un niveau (dans un commit en cours). */
export function putShell(lid, sh) { const l = C.levels[lid]; if (l) put('levels', { ...l, shell: sh && sh.length ? sh : null }) }
/** Avant de supprimer des pièces : fige les façades actuelles si le niveau n'a pas encore d'enveloppe. */
export function freezeShell(lid, ids = null) {
  if (!lid || shellOf(lid).length || !roomsOf(lid).length) return;
  // toutes les pièces du niveau partent : rien à garder, sinon il resterait des façades vides impossibles à retirer
  if (ids && roomsOf(lid).every(r => ids.includes(r.id))) return;
  const L = facLoops(lid); if (L.length) putShell(lid, L)
}
/** Après une suppression de pièces (dans le commit) : retire les contours de façades qui n'entourent plus aucune pièce.
    Une pièce isolée supprimée part avec sa façade ; une pièce retirée d'un ensemble laisse la façade aux autres. */
export function pruneShell(lid, pts) { const sh = shellOf(lid); if (!sh.length || !pts.length) return; const E = new Set(emptyLoops(lid).filter(([P]) => pts.some(([x, y]) => inPoly(P, x, y))).map(([, i]) => i)); if (E.size) putShell(lid, sh.filter((_, i) => !E.has(i))) }
/** Points de repère des pièces (à prendre avant de les supprimer, pour pruneShell). */
export const roomPts = ids => ids.map(id => C.rooms[id]).filter(Boolean).map(r => labelPt(rpts(r)));
/** Contours de façades sans aucune pièce dedans. */
export const emptyLoops = lid => shellOf(lid).map((P, i) => [P, i]).filter(([P]) => !roomsOf(lid).some(r => { const [x, y] = labelPt(rpts(r)); return inPoly(P, x, y) }));
/** Contour de façades le plus proche d'un point (indice), ou -1. */
export function loopNear(lid, p) {
  let best = -1, bd = 1e9;
  shellOf(lid).forEach((P, i) => { for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], d = segD(p, a, b); if (d < bd) { bd = d; best = i } } });
  return bd < 1 ? best : -1;
}
const segD = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy) };
const inPoly = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c } return c };
/** Façades du niveau du dessous (sinon du dessus), ou []. */
export function shellBelow(lid) {
  const L = levels(), i = L.findIndex(l => l.id === lid);
  for (const j of [i - 1, i + 1]) { const b = L[j]; if (!b) continue; const sh = shellOf(b.id); if (sh.length) return sh; const f = facLoops(b.id); if (f.length) return f }
  return [];
}
/** Rectangle de façades (faces intérieures) de w × d m, coin en (x, y). */
export const shellRect = (w, d, x = 0, y = 0) => [[[x, y], [r3(x + w), y], [r3(x + w), r3(y + d)], [x, r3(y + d)]]];

/** Façades sans pièce dedans : chaque contour encore vide devient une pièce (des combles sur un niveau de combles).
    Renvoie le nombre de pièces créées. À appeler dans un commit. */
export function shellRooms(lid, attic = false) {
  let n = 0;
  for (const P of shellOf(lid)) {
    if (polyArea(P) < .8) continue; const [x, y] = labelPt(P);
    if (roomsOf(lid).some(r => inRoom(r, x, y))) continue;
    const k = roomsOf(lid).length + 1;
    put('rooms', { id: uid('r'), lvl: lid, n: attic ? (k > 1 ? 'Combles ' + k : 'Combles') : 'Pièce ' + k, type: attic ? 'combles' : 'autre', ...newCond(), ph: newPh(), notes: '', floor: '', ...fromPoly(P) }); n++;
  }
  return n;
}
