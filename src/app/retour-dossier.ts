/* Le Dossier fait sortir pour se compléter (« Situer la maison », « Dessiner la toiture ») : au retour, on retrouve
   la même étape à la même hauteur (audit passe 5, NO3). */
import { defileur } from './zoom';

let place: { id: string; dy: number; bouton: string } | null = null;
const etape = (id: string) => document.getElementById(id);
const haut = (e: Element) => e.getBoundingClientRect().top - defileur().getBoundingClientRect().top;

/** Retient l'étape que l'on quitte, d'après le bouton touché. */
export function quitterDossier(bouton: Element, selecteur: string): void {
  const s = bouton.closest('.dsec');
  place = s ? { id: s.id, dy: haut(s), bouton: selecteur } : null;
}
/** À appeler juste après avoir redessiné le Dossier, et reprendre() : voir backTo dans nav.ts. */
export function revenirAuDossier(): void {
  const p = place; place = null;
  if (p) setTimeout(() => { // après le rangement des étapes en cartes, qui change les hauteurs (mountToc)
    const s = etape(p.id); if (!s) return;
    defileur().scrollTop += haut(s) - p.dy;
    s.querySelector<HTMLElement>(p.bouton)?.focus({ preventScroll: true });
  }, 0);
}
