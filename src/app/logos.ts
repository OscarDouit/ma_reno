/* Logos des menus du plan : un dessin par choix, tous au trait, sur deux grilles (36 × 24 pour les murs et les menuiseries,
   24 × 24 pour les pièces et les actions). Dessins de la maquette validée par Oscar (audit passe 6). Chargé avec menu-plan.ts. */
import { TYPES } from './ref';

const large = (h: string) => `<svg viewBox="0 0 36 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">${h}</svg>`;
const carre = (h: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${h}</svg>`;
/** Mur vu de dessus, ouvert de a à b. */
const mur = (a: number, b: number) => `<path d="M0 18H${a}M${b} 18H36" stroke-width="5"/>`;
const tirets = 'stroke-dasharray="2.6 2.2" stroke-width="1.3"';
/** Cadre vu de face. */
const cadre = (x: number, y: number, w: number, h: number, d = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>${d ? `<path d="${d}"/>` : ''}`;
const barre = (o = '') => `<rect x="2" y="8" width="32" height="8" ${o}/>`;
const profil = '<path d="M11 4.5H25M11 19.5H25M18 4.5V19.5" stroke-width="2.6"/>';

const LARGES: Record<string, string> = {
  porte: mur(10, 25) + '<path d="M10 18V3"/><path d="M10 3A15 15 0 0 1 25 18" stroke-width="1.1"/>',
  double: mur(5, 31) + '<path d="M5 18V5M31 18V5"/><path d="M5 5A13 13 0 0 1 18 18A13 13 0 0 1 31 5" stroke-width="1.1"/>',
  entree: mur(10, 25) + '<path d="M11.2 18V3" stroke-width="3"/><path d="M12 3A14 15 0 0 1 25 18" stroke-width="1.1"/><path d="M8 22.6H27"/>',
  coulissante: mur(10, 25) + '<path d="M5 11.5H20" stroke-width="2.6"/><path d="M24 11.5H31M28.5 9L31 11.5L28.5 14" stroke-width="1.3"/>',
  galandage: '<path d="M25 18H36" stroke-width="5"/><path d="M12 15.8H1V20.4H12" stroke-width="1.4"/><path d="M4 18H20" stroke-width="2"/><path d="M14 11H21M18.5 8.5L21 11L18.5 13.5" stroke-width="1.3"/>',
  garage: mur(4, 32) + `<path d="M4 18H32" stroke-width="2"/><path d="M4 15V4H32V15" ${tirets}/>`,
  passage: mur(9, 27) + `<path d="M9 16H27M9 20H27" ${tirets}/>`,
  fenetre: cadre(8, 4, 20, 16, 'M18 4V20M16 11V14M20 11V14'),
  fen1: cadre(11, 4, 14, 16, 'M22 11V14'),
  pf: cadre(10, 1.5, 16, 21, 'M18 1.5V22.5M16 11V14M20 11V14'),
  baie: cadre(3, 3, 30, 18, 'M18 3V21M7 12H13M11 10L13 12L11 14M29 12H23M25 10L23 12L25 14'),
  fixe: cadre(11, 4, 14, 16, 'M14.5 11L18 7.5M14.5 16L21.5 9'),
  oeil: '<circle cx="18" cy="12" r="8.5"/><path d="M18 3.5V20.5M9.5 12H26.5" stroke-width="1.1"/>',
  soupirail: cadre(7, 8, 22, 8, 'M12.5 8V16M18 8V16M23.5 8V16'),
  verriere: cadre(4, 3, 28, 18, 'M11 3V21M18 3V21M25 3V21M4 9H32'),
  trou: `<rect x="9" y="4" width="18" height="16" ${tirets}/>`,
  cloison: '<path d="M2 12H34" stroke-width="4"/>',
  porteur: barre() + '<path d="M5 16L13 8M12 16L20 8M19 16L27 8M26 16L33 9"/>',
  ipn: profil, IPN: profil, acier: profil,
  bois: cadre(8, 5, 20, 14, 'M8 9.5C14 7.5 21 11.5 28 9.5M8 14.5C14 12.5 21 16.5 28 14.5'),
  beton: cadre(8, 5, 20, 14) + '<g fill="currentColor" stroke="none"><circle cx="13" cy="9.5" r="1.3"/><circle cx="19" cy="14.5" r="1.3"/><circle cx="23.5" cy="9" r="1.3"/><circle cx="13" cy="15" r=".9"/><circle cx="18" cy="9" r=".9"/></g>',
  brique: cadre(8, 5, 20, 14, 'M8 9.7H28M8 14.3H28M15 5V9.7M21 9.7V14.3M13 14.3V19'),
  poutre: barre(tirets), poteau: '<rect x="12" y="6" width="12" height="12" fill="currentColor"/>',
  cote: '<path d="M4 12H32M4 7V17M32 7V17"/>', metre: `<path d="M2 12H34" ${tirets}/>`,
};

const CARRES: Record<string, string> = {
  // pièces
  sejour: '<path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M3 12.5a1.8 1.8 0 0 1 3.6 0V14h10.8v-1.5a1.8 1.8 0 0 1 3.6 0V18H3ZM5.5 18v2M18.5 18v2"/>',
  cuisine: '<path d="M5 10h14v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3ZM2.5 12.5H5M19 12.5h2.5M9 3.5c-1 1.2 1 2 0 3.2M14 3.5c-1 1.2 1 2 0 3.2"/>',
  chambre: '<path d="M3 5v14M3 16h18v3M21 16v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="12" r="1.9"/>',
  sdb: '<path d="M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5ZM6 12V5.5a2 2 0 0 1 4 0M7 19l-1 2M17 19l1 2"/>',
  wc: '<path d="M6 3h5v8H6ZM6 11h13a6 6 0 0 1-6 6v4H8v-4.5A6 6 0 0 1 6 11Z"/>',
  entree: '<path d="M6 21V3h12v18M3.5 21h17"/><path d="M14.5 12v.6"/>',
  escalier: '<path d="M3 20h4.5v-4.5H12V11h4.5V6.5H21"/>',
  bureau: '<path d="M3 12h18M5 12v8M19 12v8M8 12V5h8v7"/>',
  buanderie: '<path d="M5 3h14v18H5ZM5 7.5h14M8 5.3h.01"/><circle cx="12" cy="14" r="4"/>',
  cave: '<path d="M10 3h4v5l2 3v10H8V11l2-3ZM8 14h8"/>',
  garage: '<path d="M3 17v-4l2-1 2-5h10l2 5 2 1v4ZM5 12h14"/><circle cx="7.5" cy="17.5" r="1.8"/><circle cx="16.5" cy="17.5" r="1.8"/>',
  combles: '<path d="M2.5 19 12 5l9.5 14ZM9 19v-4.5h6V19"/>',
  exterieur: '<path d="M12 21v-7M12 15a5.5 5.5 0 1 1 0-11 5.5 5.5 0 0 1 0 11ZM8 21h8"/>',
  autre: '<path d="M4 4h16v16H4Z" stroke-dasharray="3 3"/>',
  // actions et réglages
  supprimer: '<path d="M4 6.5h16M9 6.5V4h6v2.5M6 6.5l1 14h10l1-14M10 10.5v6M14 10.5v6"/>',
  dupliquer: '<path d="M4 4h11v11H4ZM18.5 9H20v11H9v-1.5"/>',
  dimensions: '<path d="M4 9h16v11H4ZM4 5h16M4 3v4M20 3v4"/>',
  hauteur: '<path d="M5 3h14M5 21h14M12 6v12M9 8.5 12 6l3 2.5M9 15.5l3 2.5 3-2.5"/>',
  position: '<path d="M12 3v18M3 12h18M9.5 5.5 12 3l2.5 2.5M9.5 18.5 12 21l2.5-2.5M5.5 9.5 3 12l2.5 2.5M18.5 9.5 21 12l-2.5 2.5"/>',
  reunir: '<path d="M3 5h18v14H3ZM12 5v3M12 16v3M7 12h10"/>',
  rectangle: '<path d="M3 5h18v14H3Z"/>',
  gauche: '<path d="M4 4v16M20 12H8M12 8l-4 4 4 4"/>', droite: '<path d="M20 4v16M4 12h12M12 8l4 4-4 4"/>',
  haut: '<path d="M4 4h16M12 20V8M8 12l4-4 4 4"/>', bas: '<path d="M4 20h16M12 4v12M8 12l4 4 4-4"/>',
  versDehors: '<path d="M17 4v16" stroke-width="2.4"/><path d="M13 12H4M7.5 8.5 4 12l3.5 3.5"/><path d="M21 4v16" stroke-dasharray="2 3"/>', versDedans: '<path d="M7 4v16" stroke-width="2.4"/><path d="M11 12h9M16.5 8.5 20 12l-3.5 3.5"/><path d="M3 4v16" stroke-dasharray="2 3"/>',
  centrer: '<path d="M3 5v14M21 5v14M6.5 12h11M9 9.5 6.5 12 9 14.5M15 9.5l2.5 2.5-2.5 2.5"/>',
  voir: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>',
  sens: '<path d="M4 8h15M15.5 4.5 19 8l-3.5 3.5M20 16H5M8.5 12.5 5 16l3.5 3.5"/>',
  finition: '<path d="M4 4h13v5H4ZM17 6.5h3V12h-9v3M9.5 15h3v6h-3Z"/>',
  linteau: '<path d="M2 5h20v4H2ZM5 9v12M19 9v12"/>',
  niveaux: '<path d="m12 3 9 4.5-9 4.5-9-4.5ZM3 12l9 4.5 9-4.5M3 16.5 12 21l9-4.5"/>',
  effacer: '<path d="M3 12h4M10 12h4M17 12h4M6 19 18 5"/>',
  retirer: '<path d="M8 5 4 9l4 4M4.5 9H15a5 5 0 0 1 0 10h-4"/>',
  epaisseur: '<path d="M8 3v18M16 3v18" stroke-width="2.4"/><path d="M1.5 12H5M3.5 10 5.5 12l-2 2M22.5 12H19M20.5 10l-2 2 2 2" stroke-width="1.4"/>',
  plusieurs: '<path d="M3 3h11v11H3ZM10 17.5V21h11V10h-3.5"/>',
  fini: '<path d="M4 12.5 9.5 18 20 7"/>',
  porteDim: '<path d="M7 3h10v18H7ZM14 12v.6M3 21h18"/>',
  fenetreDim: '<path d="M4 4h16v16H4ZM12 4v16"/>',
};

/** Logo d'un choix, ou rien s'il n'en a pas. Les pièces l'ont sur leur couleur. */
export function logo(k: string): string {
  if (LARGES[k]) return large(LARGES[k]);
  return CARRES[k] ? carre(CARRES[k]) : '';
}
export function tuile(type: string): string {
  const T = TYPES as Record<string, { c: string }>, k = T[type] ? type : 'autre';
  return `<span class="fm-tu" style="--c:${T[k].c}">${carre(CARRES[k] || CARRES.autre)}</span>`;
}
