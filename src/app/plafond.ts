// @ts-nocheck
/* Hauteur sous plafond et toiture, pour les quantités et la 3D. À part des façades et de la coupe (elev.ts), qui ne
   servent qu'aux planches PDF et ne pèsent donc pas au démarrage. */
import { netPts } from './thick';
import { hsp, lowH } from './surfaces';
import { roofCeil, roofGeom, underRoof } from './roof';

/** Toiture (roof.ts) ; ridge = sous-face au faîtage, ridge + th = point le plus haut. */
export function roofModel() { const G = roofGeom(); return G ? { ...G, ridge: G.ridge - G.th } : null }
/** Hauteur sous plafond d'une pièce en un point (rampants compris). */
export function ceilAt(r, x, y) {
  if (underRoof(r)) return roofCeil(r, x, y);
  const H = hsp(r); if (!r.plaf) return H;
  const lo = lowH(r), P = netPts(r), ax = /x|w|e/.test(r.plaf) ? 0 : 1, vs = P.map(p => p[ax]), v0 = Math.min(...vs), v1 = Math.max(...vs), v = ax ? y : x;
  if (r.plaf[0] === '2') { const D = (v1 - v0) / 2; return lo + (H - lo) * Math.min(1, Math.max(0, Math.min(v - v0, v1 - v) / D)) }
  const f = Math.min(1, Math.max(0, (v - v0) / (v1 - v0)));
  return lo + (H - lo) * (r.plaf === '1n' || r.plaf === '1w' ? f : 1 - f);
}
