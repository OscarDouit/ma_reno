/* Porte d'entrée des réglages du plan : menu-plan.ts n'est chargé qu'à la première ouverture du plan, hors téléphone,
   pour rester sous le seuil de démarrage. */
import { $, C, S } from './state';
import { V } from './vars';

/** Le plan a une seule colonne à droite, posée sur le quadrillage : les réglages de ce qui est choisi, sinon rien (refonte, étape 2).
    La 3D prend toute la largeur : la fiche d'une pièce s'y pose par-dessus.
    Sa place est toujours réservée, pour que le plan ne bouge pas quand on choisit quelque chose. */
export function colonne(): void {
  const s = S as any;
  const oui = !s.phone && s.ready && Object.keys(C.levels).length > 0, a = $('#app').classList;
  a.toggle('colonne', s.mode === 'plan' && oui); a.toggle('large', s.mode === '3d' && oui);
}

let AA: Promise<void> | null = null;
/** Les deux images de la maison, avant et après travaux, sur le plan comme en 3D (refonte, étape 3). */
const redessiner = (): void => { if (document.body.classList.contains('ap') && (S as any).mode === 'plan') void import('./plan').then((p) => { p.drawPlan(); menuPlan(true); }); };
// redessiner reste à part : un import dans l'autre, Vite oublie la feuille de style du premier
const avantApres = (): void => { AA ||= import('./avant-apres').then((m) => { m.monter(); redessiner(); }).catch(() => { AA = null; }); };

let M: typeof import('./menu-plan') | null = null, attente: Promise<void> | null = null;
/** À appeler après chaque dessin du panneau (force) ou des barres du plan. */
export function menuPlan(force = false): void {
  const d = V.deux; if (d) d(); else if ((S as any).ready && !force) avantApres();
  if (M) { M.dessiner(force); return; }
  const s = S as any;
  if (attente || s.mode !== 'plan' || s.phone || !s.ready) return;
  attente = import('./menu-plan').then((m) => { M = m; m.dessiner(); }).catch(() => { attente = null; });
}
