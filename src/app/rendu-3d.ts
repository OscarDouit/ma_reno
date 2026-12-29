// @ts-nocheck
/* Ce qui appartient à un seul rendu WebGL : reflets et motifs calculés par la carte graphique. La vue 3D, la vignette du toit, le
   photomontage et les échantillons ont chacun leur rendu ; une texture calculée dans l'un est noire dans l'autre. */
import { G3 } from './scene3d';

let PAR = new WeakMap();
/** Valeur gardée pour le rendu en cours ; f la calcule au premier besoin. */
export function duRendu(k, f) { let m = PAR.get(G3.r); if (!m) PAR.set(G3.r, m = new Map()); if (!m.has(k)) m.set(k, f()); return m.get(k) }
/** La carte graphique a repris la main (téléphone mis en veille) : tout est à recalculer. */
export const oublier = r => PAR.delete(r);
