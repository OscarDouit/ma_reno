// @ts-nocheck
/* Surfaces réglementaires (calcul indicatif, à faire confirmer pour un acte ou un permis).
   - Surface habitable (Code de la construction, art. R156-1) : surface nette des pièces (déjà sans murs,
     cloisons ni embrasures, voir thick.ts), moins les marches et trémies d'escalier et les parties de moins
     de 1,80 m de hauteur ; sans caves ni sous-sols, garages, cages d'escalier, combles non aménagés, terrasses, vérandas.
   - Surface de plancher (Code de l'urbanisme, art. R111-22) : à partir du nu intérieur des façades (cloisons
     et murs intérieurs compris), moins les trémies d'escalier, les parties de 1,80 m de hauteur ou moins,
     les garages et les combles non aménageables ; sans terrasses. */
import { C, levels, roomsOf, rpts } from './state';
import { netPts } from './thick';
import { polyArea } from './geom';
import { isStair, itemsOf, lvlBelow, stairOf } from './items';
import { roofCeil, roofOnce, underRoof } from './roof';

export const H_MIN = 1.8;
/** Niveau sous le rez-de-chaussée (sous-sol). */
const under = lid => { const L = levels(), g = L.find(l => l.ground), l = C.levels[lid]; return !!(g && l && l.o < g.o) };
/** Forme du plafond : plat, ou sous rampants (2 pans ou 1 pan ; côté(s) bas). */
export const PLAF = { '': 'Plat', '2y': 'Rampants, 2 pans (bas en haut et en bas du plan)', '2x': 'Rampants, 2 pans (bas à gauche et à droite)', '1n': 'Rampant, 1 pan (bas en haut du plan)', '1s': 'Rampant, 1 pan (bas en bas du plan)', '1w': 'Rampant, 1 pan (bas à gauche)', '1e': 'Rampant, 1 pan (bas à droite)' };
export const CMB = { non: 'Non aménageables (combles perdus)', able: 'Aménageables, pas encore aménagés', amg: 'Aménagés (pièces à vivre)' };

/** Pièce sous la toiture : hauteurs mesurées sous le toit (plus haute à l'intérieur, plus basse le long des murs). */
const roofH = (r) => roofOnce(() => roofH0(r));
function roofH0(r) {
  const N = netPts(r); if (N.length < 3) return { max: 0, min: 0 }; const B = box(N); let max = 0, min = 1e9;
  for (let i = 0; i <= 14; i++) for (let j = 0; j <= 14; j++) { const x = B.x0 + (B.x1 - B.x0) * i / 14, y = B.y0 + (B.y1 - B.y0) * j / 14; if (inP([x, y], N)) max = Math.max(max, roofCeil(r, x, y)) }
  for (let i = 0; i < N.length; i++) { const a = N[i], b = N[(i + 1) % N.length]; for (let k = 0; k <= 10; k++) { const t = k / 10; min = Math.min(min, roofCeil(r, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) } }
  return { max, min: min === 1e9 ? 0 : min };
}
const inP = (pt, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c } return c };
/** Surface d'un polygone où la hauteur sous toiture dépasse 1,80 m, hors emprises (échantillonnage). */
const roofTall = (r, P, cut = []) => roofOnce(() => roofTall0(r, P, cut));
function roofTall0(r, P, cut) {
  const A = area(P); if (A <= 0) return 0; const B = box(P), st = Math.min(.12, Math.max(.04, Math.sqrt(A / 4000)));
  let n = 0; for (let x = B.x0 + st / 2; x < B.x1; x += st) for (let y = B.y0 + st / 2; y < B.y1; y += st) { if (!inP([x, y], P) || cut.some(g => x >= g.x0 && x <= g.x1 && y >= g.y0 && y <= g.y1)) continue; if (roofCeil(r, x, y) > H_MIN) n++ }
  return n * st * st;
}
/** Surface réelle du plafond sous la toiture (rampants inclinés, plafond plat compris). */
export const roofCeilArea = (r) => roofOnce(() => roofCeilArea0(r));
function roofCeilArea0(r) {
  const P = netPts(r), A = area(P); if (A <= 0) return 0; const B = box(P), st = Math.min(.12, Math.max(.04, Math.sqrt(A / 4000))), e = .01; let s = 0;
  for (let x = B.x0 + st / 2; x < B.x1; x += st) for (let y = B.y0 + st / 2; y < B.y1; y += st) { if (!inP([x, y], P)) continue; const h = roofCeil(r, x, y), gx = (roofCeil(r, x + e, y) - roofCeil(r, x - e, y)) / (2 * e), gy = (roofCeil(r, x, y + e) - roofCeil(r, x, y - e)) / (2 * e); s += h > 0 ? Math.hypot(1, Math.hypot(gx, gy) > 5 ? 0 : Math.hypot(gx, gy)) : 1 }
  return s * st * st;
}
/** Part de la pièce hors de la toiture (hauteur nulle) : m². */
export const roofOut = (r) => roofOnce(() => roofOut0(r));
function roofOut0(r) {
  const P = netPts(r), A = area(P); if (A <= 0) return 0; const B = box(P), st = Math.min(.12, Math.max(.04, Math.sqrt(A / 4000))); let n = 0;
  for (let x = B.x0 + st / 2; x < B.x1; x += st) for (let y = B.y0 + st / 2; y < B.y1; y += st) if (inP([x, y], P) && roofCeil(r, x, y) <= .01) n++;
  return n * st * st;
}
/** Hauteur sous plafond (la plus haute, au faîtage pour des rampants ou sous la toiture). */
export const hsp = r => underRoof(r) ? roofH(r).max : +r.hsp > 0 ? +r.hsp : (+(C.levels[r.lvl] || {}).h || 2.5);
/** Hauteur au pied du rampant. */
export const lowH = r => underRoof(r) ? roofH(r).min : !r.plaf ? hsp(r) : (r.lo !== undefined && r.lo !== '' && +r.lo >= 0 ? Math.min(+r.lo, hsp(r)) : Math.min(.8, hsp(r)));

// ------------------------------------------------------------------ découpe de polygones
function clipHalf(P, ax, v, keepGreater) {
  const inside = p => keepGreater ? p[ax] >= v - 1e-9 : p[ax] <= v + 1e-9, out = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], ia = inside(a), ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) { const t = (v - a[ax]) / (b[ax] - a[ax]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]) }
  }
  return out;
}
const clipBand = (P, ax, a, b) => clipHalf(clipHalf(P, ax, a, true), ax, b, false);
const clipRect = (P, g) => clipBand(clipBand(P, 0, g.x0, g.x1), 1, g.y0, g.y1);
const area = P => P.length >= 3 ? polyArea(P) : 0;
const box = P => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of P) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) } return { x0, y0, x1, y1 } };

/** Partie de la pièce où la hauteur dépasse 1,80 m : null (toute la pièce), 'none' (aucune), ou { ax, a, b } (bande). */
export function tallBand(r) {
  if (underRoof(r)) return { roof: true };
  const H = hsp(r);
  if (H <= H_MIN) return 'none';
  if (!r.plaf) return null;
  const lo = lowH(r); if (lo > H_MIN) return null;
  const B = box(netPts(r)), ax = /x|w|e/.test(r.plaf) ? 0 : 1, v0 = ax ? B.y0 : B.x0, v1 = ax ? B.y1 : B.x1, f = (H_MIN - lo) / (H - lo);
  if (r.plaf[0] === '2') { const D = (v1 - v0) / 2; return { ax, a: v0 + D * f, b: v1 - D * f } }
  const D = v1 - v0, lowStart = r.plaf === '1n' || r.plaf === '1w';
  return lowStart ? { ax, a: v0 + D * f, b: v1 } : { ax, a: v0, b: v1 - D * f };
}
const tall = (P, band) => band === 'none' ? [] : band && !band.roof ? clipBand(P, band.ax, band.a, band.b) : P;
/** Emprises d'escaliers : ceux du niveau (marches) et ceux du niveau du dessous (trémie dans ce plancher). */
function stairBoxes(lid) {
  const own = itemsOf(lid).filter(isStair).map(stairOf), dn = lvlBelow(lid), below = dn ? itemsOf(dn.id).filter(isStair).map(stairOf) : [];
  return { own, below };
}

/** Surfaces d'une pièce : nette, habitable, de plancher, avec la raison d'une exclusion. */
export const roomSurf = (r) => roofOnce(() => roomSurf0(r));
function roomSurf0(r) {
  const t = r.type, N = netPts(r), net = area(N), band = tallBand(r), St = stairBoxes(r.lvl);
  let hab = 0, why = '';
  if (t === 'exterieur') why = 'Terrasse ou véranda : hors surface habitable';
  else if (t === 'garage') why = 'Garage : hors surface habitable';
  else if (t === 'cave') why = 'Cave : hors surface habitable';
  else if (t === 'escalier') why = "Cage d'escalier : hors surface habitable";
  else if (under(r.lvl)) why = 'Sous-sol : hors surface habitable';
  else if (t === 'combles' && r.cmb !== 'amg') why = 'Combles non aménagés : hors surface habitable';
  else if (band && band.roof) hab = roofTall(r, N, [...St.own, ...St.below]);
  else { const T = tall(N, band); hab = Math.max(0, area(T) - [...St.own, ...St.below].reduce((a, g) => a + area(clipRect(T, g)), 0)) }
  let sdp = 0, whyP = '';
  if (t === 'exterieur') whyP = 'Terrasse : hors surface de plancher';
  else if (t === 'garage') whyP = 'Stationnement : déduit de la surface de plancher';
  else if (t === 'combles' && (r.cmb || 'non') === 'non') whyP = 'Combles non aménageables : déduits de la surface de plancher';
  else if (band && band.roof) sdp = roofTall(r, rpts(r), St.below);
  else { const T = tall(rpts(r), band); sdp = Math.max(0, area(T) - St.below.reduce((a, g) => a + area(clipRect(T, g)), 0)) }
  return { net, hab, sdp, why, whyP, band, low: band === 'none' ? net : band && band.roof ? Math.max(0, net - roofTall(r, N)) : band ? net - area(tall(N, band)) : 0 };
}
export const levelSurf = (lid) => roofOnce(() => levelSurf0(lid));
function levelSurf0(lid) { let hab = 0, sdp = 0, net = 0; for (const r of roomsOf(lid)) { const s = roomSurf(r); hab += s.hab; sdp += s.sdp; if (r.type !== 'exterieur') net += s.net } return { hab, sdp, net } }
export const houseSurf = () => roofOnce(() => houseSurf0());
function houseSurf0() { let hab = 0, sdp = 0, net = 0; const L = levels().map(l => { const s = levelSurf(l.id); hab += s.hab; sdp += s.sdp; net += s.net; return { l, ...s } }); return { hab, sdp, net, L } }
export function init() {}
