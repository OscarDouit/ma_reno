/* Le Dossier fait sortir pour se compléter (« Situer la maison », « Dessiner la toiture ») : au retour, on retrouve
   la même étape à la même hauteur (audit passe 5, NO3). */
import { S } from './state';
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
  if (p) setTimeout(() => {
    const s = etape(p.id); if (!s) return;
    defileur().scrollTop += haut(s) - p.dy;
    s.querySelector<HTMLElement>(p.bouton)?.focus({ preventScroll: true });
  }, 0);
}

// ------------------------------------------------------------------ étape dans l'adresse : #dossier/3 (audit passe 5, NO4)
/** Étape ouverte, à partir de 1 ; 0 : la première à faire ; -1 : toutes refermées. */
export const ETAPE = { n: 0 };
export const etapeLue = (): number => ((S as any).v?.k === 'dossier' ? Math.max(0, ETAPE.n) : 0);
/** Ouvre une étape au prochain dessin. */
export function allerEtape(n: number): void { ETAPE.n = n; }
