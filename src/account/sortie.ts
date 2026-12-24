/* Le bouton qui fait sortir de la maison d'exemple (audit passe 5, NO12) : gate.ts le règle avant d'ouvrir l'exemple. */
export const sortie: { href: string; txt: string; maison: string | null } = { href: '/', txt: 'Créer ma maison', maison: null };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const lienSortie = (cls: string): string => `<a class="${cls}" href="${esc(sortie.href)}" data-sortie title="${esc(sortie.txt)}">${esc(sortie.txt)}</a>`;
