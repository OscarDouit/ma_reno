// @ts-nocheck
/* Surface nette au sol d'une maison qui n'est pas ouverte, pour « Mes maisons » (audit passe 4, Q51).
   Même calcul que houseSurf().net dans surfaces.ts : pièces de l'état affiché (Aujourd'hui ou Après travaux), hors terrasses, murs déduits.
   Le calcul des murs lit la maison ouverte (C) : on lui prête celle-ci le temps du calcul, sans rien attendre entre-temps. */
import { C, levels, roomsOf } from './state';
import { netArea } from './thick';

export type HouseDocs = { levels: Record<string, any>; rooms: Record<string, any>; walls: Record<string, any> };
export function netOf(h: HouseDocs): number {
  const { levels: l, rooms: r, walls: w } = C;
  Object.assign(C, { levels: h.levels, rooms: h.rooms, walls: h.walls });
  try {
    return levels().reduce((a, x) => a + roomsOf(x.id).reduce((b, y) => b + (y.type === 'exterieur' ? 0 : netArea(y)), 0), 0);
  } finally {
    Object.assign(C, { levels: l, rooms: r, walls: w });
  }
}
