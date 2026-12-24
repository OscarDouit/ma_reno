/* Porte d'entrée du menu flottant du plan : menu-plan.ts n'est chargé qu'à la première ouverture du plan, hors téléphone,
   pour rester sous le seuil de démarrage. */
import { S } from './state';

let M: typeof import('./menu-plan') | null = null, attente: Promise<void> | null = null;
/** À appeler après chaque dessin du panneau (force) ou des barres du plan. */
export function menuPlan(force = false): void {
  if (M) { M.dessiner(force); return; }
  const s = S as any;
  if (attente || s.mode !== 'plan' || s.phone || !s.ready) return;
  attente = import('./menu-plan').then((m) => { M = m; m.dessiner(); }).catch(() => { attente = null; });
}
