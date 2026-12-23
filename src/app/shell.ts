// @ts-nocheck
/* Enveloppe de façades d'un niveau (level.shell) : les contours des faces intérieures des façades, indépendants des pièces.
   - figée d'après les pièces avant une suppression : supprimer une pièce ne déplace plus la façade, la place libérée
     est bordée de cloisons et reste dans la maison ;
   - reprise du niveau du dessous, ou rectangle saisi, pour partir d'un niveau vide avec ses seules façades ;
   - « Recalculer d'après les pièces » l'efface : les façades suivent à nouveau les pièces. */
import { C, S, levels, roomsOf, r3, uid, inRoom, fromPoly } from './state';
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
export function freezeShell(lid) { if (!lid || shellOf(lid).length || !roomsOf(lid).length) return; const L = facLoops(lid); if (L.length) putShell(lid, L) }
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
