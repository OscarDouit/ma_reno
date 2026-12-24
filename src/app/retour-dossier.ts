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
  if (p) setTimeout(() => { // après le rangement des étapes en cartes, qui change les hauteurs (mountToc)
    const s = etape(p.id); if (!s) return;
    defileur().scrollTop += haut(s) - p.dy;
    s.querySelector<HTMLElement>(p.bouton)?.focus({ preventScroll: true });
  }, 0);
}

// ------------------------------------------------------------------ étape dans l'adresse : #dossier/3 (audit passe 5, NO4)
let lue = 0, visee = 0; // visee : étape vers laquelle on va, le temps que le Dossier se dessine
/** Étape en cours de lecture, à partir de 1 ; 0 hors du Dossier ou tant qu'il n'est pas dessiné. */
export function etapeLue(): number {
  if ((S as any).v?.k !== 'dossier') return (lue = 0);
  if (visee) return visee;
  const a = document.querySelector<HTMLElement>('.dtoc [data-dtoc][aria-current=step]');
  return (lue = a ? +a.dataset.dtoc! + 1 : lue); // sommaire en train de se redessiner : l'étape n'a pas changé
}
let vers = 0;
/** Amène à une étape, dès que le Dossier est dessiné (il se charge à part), sauf si l'on est déjà passé à autre chose. */
export function allerEtape(n: number): void {
  clearInterval(vers); visee = 0;
  if (n < 2) return;
  visee = n; let essais = 0, bouge = false;
  const touche = () => { bouge = true; };
  const EV = ['wheel', 'pointerdown', 'keydown'];
  EV.forEach((e) => addEventListener(e, touche, { once: true, capture: true }));
  const t = vers = window.setInterval(() => {
    const s = etape('dsec' + (n - 1)), pret = !!document.querySelector('.dosc > .dsec');
    if ((S as any).v?.k === 'dossier' && !pret && !bouge && ++essais < 100) return;
    clearInterval(t); visee = 0; EV.forEach((e) => removeEventListener(e, touche, true));
    if (s && !bouge) s.scrollIntoView({ block: 'start' });
  }, 100);
}
let attente = 0;
/** L'adresse suit la lecture, une fois le défilement fini. */
export function suivreEtape(adresse: (etape: number) => string): void {
  document.getElementById('sheet')?.addEventListener('scroll', () => {
    if ((S as any).v?.k !== 'dossier') return;
    clearTimeout(attente);
    attente = window.setTimeout(() => {
      if ((S as any).v?.k !== 'dossier' || !etapeLue()) return;
      const a = adresse(etapeLue());
      if (location.hash.startsWith('#dossier') && a !== location.hash) try { history.replaceState(history.state, '', location.pathname + location.search + a); } catch { /* trop de changements : sans gravité */ }
    }, 500);
  }, { passive: true });
}
