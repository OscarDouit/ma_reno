// @ts-nocheck
/* Les portes et fenêtres suivent leur pièce (audit passe 4, Q12).
   Une ouverture ne connaît pas sa pièce : on la rattache au côté qui la porte AVANT le changement, puis on la pose sur le
   même côté APRÈS. Même idée que la mesure relevée sur le chantier (measfx.ts), pour toutes les façons de changer une pièce.
   - pièce déplacée : ses ouvertures gardent leur place sur le mur ;
   - pièce agrandie : celles du mur qui bouge partent avec lui, les autres ne bougent que si leur mur devient trop court ;
   - mur commun avec une voisine, ou mur tracé à part : l'ouverture y reste, puisque ce mur, lui, ne bouge pas. */
import { C, axSides, r3, roomIn } from './state';
import { OK, wallSide } from './openings';
import { wallUnder } from './walls';
import { put } from './save';

const onSide = (o, s) => Math.abs((o.dir === 'h' ? o.y : o.x) - s.line);
/** Pièces du niveau dans l'un ou l'autre mode : une ouverture « à créer » suit aussi quand on regarde l'existant. */
const others = (r) => Object.values(C.rooms).filter((q) => q.id !== r.id && q.lvl === r.lvl && q.type !== 'exterieur' && (roomIn(q, 'existant') && roomIn(r, 'existant') || roomIn(q, 'projet') && roomIn(r, 'projet')));

/** Effet du passage de la pièce de r0 à r1 : { ops : ouvertures déplacées, left : [{ o, q }] restées sur un mur que la pièce quitte (q : voisine) }.
    `all` : ouvertures avant le changement. */
export function followOpens(r0, r1, all = C.openings) {
  const ops = [], left = [];
  if (r0.type === 'exterieur') return { ops, left }; // une terrasse n'a pas de mur : la baie appartient à la maison
  const S0 = axSides(r0), S1 = axSides(r1);
  if (S0.length !== S1.length) return { ops, left };
  const near = others(r0);
  for (const o of Object.values(all || {})) {
    const s0 = wallSide(o, r0); if (!s0) continue;
    const i = S0.findIndex((s) => s.dir === s0.dir && s.line === s0.line && s.a0 === s0.a0 && s.n === s0.n), s1 = S1[i];
    if (!s1 || s1.dir !== s0.dir) continue;
    const q = near.find((x) => { const s = wallSide(o, x); return s && onSide(o, s) <= onSide(o, s0) + .002 });
    if (q || wallUnder(o)) { if (!wallSide(o, r1)) left.push({ o, q }); continue }
    const h = o.dir === 'h', w = +o.w || .8, c0 = h ? o.x : o.y, L0 = s0.a1 - s0.a0, L1 = s1.a1 - s1.a0;
    let c = c0;
    if (Math.abs(L1 - L0) < .0015) c = c0 + s1.a0 - s0.a0;
    else if (c - w / 2 < s1.a0 - .001 || c + w / 2 > s1.a1 + .001) c = L1 >= w ? Math.min(s1.a1 - w / 2, Math.max(s1.a0 + w / 2, c)) : (s1.a0 + s1.a1) / 2;
    c = r3(c); const ln = r3((h ? o.y : o.x) + s1.line - s0.line);
    const n = h ? { ...o, x: c, y: ln } : { ...o, x: ln, y: c };
    if (n.x !== o.x || n.y !== o.y) ops.push(n);
  }
  return { ops, left };
}
/** À appeler dans un commit, juste après la pièce : écrit les ouvertures qui la suivent. Renvoie ce qu'il faut dire. */
export function putFollow(r0, r1) { const f = followOpens(r0, r1); f.ops.forEach((o) => put('openings', o)); return followTxt(f) }
/** Aperçu pendant le geste : { id : ouverture déplacée }. */
export const followMap = (r0, r1) => Object.fromEntries(followOpens(r0, r1).ops.map((o) => [o.id, o]));

const PORTE = (o) => (OK[o.kind] || OK.porte).t === 'door';
/** « 2 portes », « 1 fenêtre », « 3 portes et fenêtres ». */
export function nOpens(L) {
  const p = L.filter(PORTE).length, n = L.length, s = n > 1 ? 's' : '';
  return !n ? '' : p === n ? `${n} porte${s}` : p ? `${n} portes et fenêtres` : `${n} fenêtre${s}`;
}
/** Seules les ouvertures laissées sur place se signalent : celles qui suivent se voient. */
export function followTxt({ left }) {
  if (!left.length) return '';
  const Q = [...new Set(left.map((x) => x.q?.n).filter(Boolean))], n = left.length;
  return ` · ${nOpens(left.map((x) => x.o))} reste${n > 1 ? 'nt' : ''} sur le mur${Q.length === 1 && left.every((x) => x.q) ? ` de ${Q[0]}` : ''}`;
}
