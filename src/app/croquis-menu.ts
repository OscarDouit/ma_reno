// @ts-nocheck
/* Croquis cotés en haut du menu flottant du plan : l'élément choisi, les couleurs des pièces voisines, et chaque mesure à sa vraie place.
   Toujours dans le sens de l'écran : ce qui est en haut ou à gauche sur le plan l'est aussi ici. Chargé avec menu-plan.ts. */
import { C, esc, inRoom, m2, rlabel, roomsOf } from './state';
import { TYPES } from './ref';
import { OK, opSvg } from './openings';
import { area } from './derive';
import { netPts } from './thick';
import { stairOf } from './items';
import { bas } from './zoom';

const L = 256, NOIR = '#16171b', ORANGE = '#ff5b1f', FONCE = '#c2410c', DEHORS = '#e9e7e1';
const doigt = matchMedia('(pointer:coarse)'), etroit = matchMedia('(max-width:860px)');
/** Champs plus hauts au doigt et dans le panneau du bas : le croquis s'agrandit d'autant. */
const grand = () => doigt.matches || etroit.matches || bas();
const teinte = (r) => r ? `color-mix(in srgb,${(TYPES[r.type] || TYPES.autre).c} 76%,#fff)` : DEHORS;
const svg = (h, d) => `<svg viewBox="0 0 ${L} ${h}" width="${L}" height="${h}" fill="none" aria-hidden="true">${d}</svg>`;
const trait = (d, c, e) => `<path d="${d}" stroke="${c}" stroke-width="${e}"/>`;
const boite = (cl, style, h) => `<div class="cq-b ${cl}" style="${style}">${h}</div>`;
const fond = (style, r) => `<i class="cq-f" style="${style};background:${teinte(r)}"></i>`;
const croquis = (h, d) => `<div class="fm-cq" style="height:${h}px">${d}</div>`;
/** Pièce dessinée juste à côté d'un point, dans la direction (nx, ny) : derrière le mur le plus épais aussi. */
function voisine(lvl, x, y, nx, ny, de = 0) {
  for (const e of [.08, .2, .35, .6]) { const r = roomsOf(lvl).find((q) => inRoom(q, x + nx * (de + e), y + ny * (de + e))); if (r) return r; }
  return null;
}
/** Nom d'un côté ; sans pièce, « Extérieur » seulement si l'autre côté en a une. */
const nom = (r, autre) => r ? esc(r.n) : autre ? 'Extérieur' : '';
const titre = (n, sous = '') => (n ? `<b>${n}</b>` : '') + (sous ? `<span>${sous}</span>` : '');

/** Porte, fenêtre ou passage. `F` : ses champs déjà écrits { w, h, sill, l, r } ; `G` : ses mesures (opGeo) ; `ou` : d'où partent les distances, sans pièce. */
export function croquisOuverture(o, G, F, ou = '') {
  const K = OK[o.kind] || OK.porte, v = o.dir === 'v', g = grand(), s = o.side || 1;
  const A = voisine(o.lvl, o.x, o.y, v ? -1 : 0, v ? 0 : -1), B = voisine(o.lvl, o.x, o.y, v ? 1 : 0, v ? 0 : 1);
  // le côté libre porte le battant, le nom et la hauteur ; l'autre, les trois mesures le long du mur
  const tourne = ['leaf1', 'leaf2', 'slide', 'garage'].includes(K.sym) || o.kind === 'pf', apres = tourne ? s > 0 : !!G?.r && G.r.id === B?.id && G.r.id !== A?.id;
  const libre = apres ? B : A, autre = apres ? A : B;
  const sous = !G ? '' : !G.r ? ou : G.r.id === libre?.id ? 'entre les murs' : `mesure côté ${esc(G.r.n)}`;
  const range = (nomme, hauteur, suite) => apres ? suite + nomme + hauteur : nomme + hauteur + suite; // l'ordre du clavier suit l'écran
  const texte = titre(nom(libre, autre), sous), haut = F.h + (F.sill || '');
  const dessin = (x, y, w, T) => `<g class="cq-o">${opSvg({ id: '_c', dir: o.dir, x, y, w, kind: o.kind, side: s, hinge: o.hinge }, 1.6, T, 'icon')}</g>`;
  if (!v) {
    const hl = 88, hc = g ? 91 : 84, H = hl + hc, my = apres ? hc + 8 : hl - 8, yc = apres ? hc - 11 : hl + 11;
    const c = `M8 ${yc}H88M8 ${yc - 4}V${yc + 4}M89 ${yc - 4}V${yc + 4}M157 ${yc - 4}V${yc + 4}M158 ${yc}H248M248 ${yc - 4}V${yc + 4}`;
    return croquis(H, fond(`left:0;right:0;top:0;height:${my}px`, A) + fond(`left:0;right:0;top:${my}px;bottom:0`, B)
      + svg(H, trait(`M0 ${my}H90M156 ${my}H${L}`, NOIR, 16) + trait(`M90 ${my}H156`, '#fff', 16) + dessin(123, my, 66, 16) + (G ? trait(c, NOIR, 1.3) : '') + trait(`M90 ${yc}H156`, FONCE, 2.2))
      + range(boite('cq-t', `left:10px;top:${apres ? hc + 22 : 8}px;width:${F.sill ? 76 : 80}px`, texte),
        boite('cq-r', `right:8px;top:${apres ? hc + (g ? 20 : 24) : g ? 5 : 8}px`, haut),
        boite('cq-3', `left:8px;right:8px;top:${apres ? 5 : hl + 20}px`, `<span>${F.l}</span><span class="fort">${F.w}</span><span>${F.r}</span>`)));
  }
  const H = g ? 206 : 172, a = H / 2 - 29, b = H / 2 + 29, mx = 128, x = apres ? 106 : 150;
  const c = `M${x} 4V${a - 1}M${x - 4} 4H${x + 4}M${x - 4} ${a}H${x + 4}M${x - 4} ${b}H${x + 4}M${x} ${b + 1}V${H - 4}M${x - 4} ${H - 4}H${x + 4}`;
  return croquis(H, fond(`left:0;width:${mx}px;top:0;bottom:0`, A) + fond(`left:${mx}px;right:0;top:0;bottom:0`, B)
    + svg(H, trait(`M${mx} 0V${a}M${mx} ${b}V${H}`, NOIR, 14) + trait(`M${mx} ${a}V${b}`, '#fff', 14) + dessin(mx, H / 2, 58, 14) + (G ? trait(c, NOIR, 1.3) : '') + trait(`M${x} ${a + 1}V${b - 1}`, FONCE, 2.2))
    + range(boite('cq-t', `${apres ? 'left:146px' : 'left:10px'};top:8px;width:102px`, texte),
      boite('cq-c', `${apres ? 'right' : 'left'}:8px;bottom:6px`, haut),
      boite('cq-c', `${apres ? 'left' : 'right'}:8px;top:3px`, F.l + `<span class="fort">${F.w}</span>` + F.r)));
}

/** Mur : ses deux voisines, son épaisseur, et sa longueur (une, ou entre les murs puis murs compris). `lg` : les champs de longueur. */
export function croquisMur(w, ep, lg, ext = false) {
  const x = (w.a[0] + w.b[0]) / 2, y = (w.a[1] + w.b[1]) / 2, dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], l = Math.hypot(dx, dy) || 1, v = Math.abs(dy) > Math.abs(dx);
  // normale vers le haut de l'écran, ou vers la gauche pour un mur vertical
  let n = [-dy / l, dx / l]; if ((v ? n[0] : n[1]) > 0) n = [-n[0], -n[1]];
  const de = (+w.t || 0) / 2, cherche = (k) => { for (const f of [0, -.25, .25, -.42, .42]) { const r = voisine(w.lvl, x + dx * f, y + dy * f, n[0] * k, n[1] * k, k ? de : 0); if (r) return r; } return null; };
  let A = cherche(1), B = cherche(-1);
  // mur déplacé depuis qu'on l'a choisi : ses deux pièces, chacune de son côté
  if (A && A === B && w.rids?.length === 2) { const c = (r) => { const [p, q] = rlabel(r); return (p - x) * n[0] + (q - y) * n[1]; }; [A, B] = w.rids.map((id) => C.rooms[id]).filter(Boolean).sort((p, q) => c(q) - c(p)); }
  const g = grand(), H = g ? 190 : 172, deux = lg.length > 1, dehors = (r, q) => r ? esc(r.n) : ext && q ? 'Extérieur' : '';
  if (!v) {
    const m = H / 2;
    return croquis(H, fond(`left:0;right:0;top:0;height:${m}px`, A) + fond(`left:0;right:0;top:${m}px;bottom:0`, B)
      + svg(H, (deux ? trait(`M10 ${m - 57}V${m + 57}`, NOIR, 8) : '') + trait(`M15 ${m}H160`, ORANGE, 18) + trait(`M15 ${m}H160`, NOIR, 12)
        + trait(`M15 ${m - 18}H160M15 ${m - 23}V${m - 13}M160 ${m - 23}V${m - 13}` + (deux ? `M6 ${m + 18}H160M6 ${m + 13}V${m + 23}M160 ${m + 13}V${m + 23}` : ''), FONCE, 1.6)
        + trait(`M170 ${m - 26}V${m - 10}M170 ${m + 26}V${m + 10}M166 ${m - 14}L170 ${m - 9}L174 ${m - 14}M166 ${m + 14}L170 ${m + 9}L174 ${m + 14}`, FONCE, 1.8))
      + boite('cq-t', 'left:10px;top:8px;width:58px', titre(dehors(A, B))) + boite('cq-t', 'left:10px;bottom:8px;width:58px', titre(dehors(B, A)))
      + boite('cq-m', `left:72px;top:${g ? 2 : 5}px`, lg[0]) + (deux ? boite('cq-m', `left:72px;bottom:${g ? 2 : 5}px`, lg[1]) : '')
      + boite('cq-e fort', `right:8px;top:${m - (g ? 40 : 36)}px`, ep));
  }
  const m = L / 2, e = H - (g ? 76 : 72); // bas du mur dessiné ; l'épaisseur se lit dessous
  return croquis(H, fond(`left:0;width:${m}px;top:0;bottom:0`, A) + fond(`left:${m}px;right:0;top:0;bottom:0`, B)
    + svg(H, (deux ? trait(`M${m - 44} 8H${m + 44}`, NOIR, 8) : '') + trait(`M${m} 13V${e - 8}`, ORANGE, 18) + trait(`M${m} 13V${e - 8}`, NOIR, 12)
      + trait(`M${m - 18} 13V${e - 8}M${m - 23} 13H${m - 13}M${m - 23} ${e - 8}H${m - 13}` + (deux ? `M${m + 18} 4V${e - 8}M${m + 13} 4H${m + 23}M${m + 13} ${e - 8}H${m + 23}` : ''), FONCE, 1.6)
      + trait(`M${m - 27} ${e}H${m - 11}M${m + 27} ${e}H${m + 11}M${m - 15} ${e - 4}L${m - 10} ${e}L${m - 15} ${e + 4}M${m + 15} ${e - 4}L${m + 10} ${e}L${m + 15} ${e + 4}`, FONCE, 1.8))
    + boite('cq-t', `left:10px;bottom:8px;width:76px`, titre(dehors(A, B))) + boite('cq-t cq-d', `right:10px;bottom:8px;width:76px`, titre(dehors(B, A)))
    + boite('cq-m', 'left:10px;top:24px', lg[0]) + (deux ? boite('cq-m', 'right:10px;top:24px', lg[1]) : '')
    + boite('cq-e fort', `left:${m - 36}px;bottom:${g ? 3 : 5}px`, ep));
}

/** Pièce entre ses murs : largeur sous la cote du haut, profondeur contre celle de droite, puis son nom. */
export function croquisPiece(r, w, d, n) {
  const g = grand(), H = g ? 160 : 136;
  return croquis(H, fond('inset:0', r) + svg(H, `<rect x="3" y="3" width="${L - 6}" height="${H - 6}" rx="9" stroke="${NOIR}" stroke-width="6"/>`
    + trait(`M11 15H228M11 10V20M228 10V20M241 10V${H - 10}M236 10H246M236 ${H - 10}H246`, FONCE, 1.6))
    + boite('cq-2', `left:14px;width:214px;top:${g ? 22 : 23}px`, w + d + n));
}
/** Pièce de forme libre : son contour à l'échelle et sa surface, puis son nom. */
export function croquisForme(r, n) {
  const P = netPts(r), X = P.map((p) => p[0]), Y = P.map((p) => p[1]), x = Math.min(...X), y = Math.min(...Y), w = Math.max(...X) - x || 1, h = Math.max(...Y) - y || 1, k = Math.min(224 / w, 78 / h);
  const g = grand(), H = g ? 164 : 156, d = P.map((p) => `${(L / 2 + (p[0] - x - w / 2) * k).toFixed(1)} ${(51 + (p[1] - y - h / 2) * k).toFixed(1)}`).join('L');
  return croquis(H, '<i class="cq-f" style="inset:0;background:#efede8"></i>' + svg(H, `<path d="M${d}Z" style="fill:${teinte(r)}" stroke="${NOIR}" stroke-width="5" stroke-linejoin="round"/>`)
    + boite('cq-t cq-a', 'left:98px;width:60px;top:42px', `<b>${m2(area(r))}</b>`) + boite('cq-2', 'left:18px;width:220px;bottom:7px', n));
}
/** Escalier vu de dessus, sa flèche dans le sens de montée du plan. */
export function croquisEscalier(s, w, l) {
  const { rot } = stairOf(s), g = grand(), H = g ? 144 : 124, cx = 66, cy = H / 2, v = rot === 90 || rot === 270, a = v ? 26 : 50, b = v ? H / 2 - 14 : 26;
  let m = ''; for (let i = 1; i < 7; i++) m += v ? `M${cx - a} ${(cy - b + i * 2 * b / 7).toFixed(1)}H${cx + a}` : `M${(cx - a + i * 2 * a / 7).toFixed(1)} ${cy - b}V${cy + b}`;
  const t = v ? b - 8 : a - 8;
  return croquis(H, fond('inset:0', { type: 'escalier' }) + svg(H, `<rect x="${cx - a}" y="${cy - b}" width="${2 * a}" height="${2 * b}" fill="#fff" stroke="${NOIR}" stroke-width="3"/>` + trait(m, NOIR, 1.2)
    + `<g transform="rotate(${rot} ${cx} ${cy})">${trait(`M${cx - t} ${cy}H${cx + t}M${cx + t - 8} ${cy - 7}L${cx + t} ${cy}L${cx + t - 8} ${cy + 7}`, ORANGE, 3)}</g>`)
    + boite('cq-l', `right:10px;top:${g ? 8 : 10}px`, w + l));
}
