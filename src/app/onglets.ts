/* Les trois onglets de l'ordinateur et leurs vues (refonte de l'interface) : Maison (Plan, 3D), Travaux (Tâches,
   Calendrier, Autorisations) et Budget. L'en-tête garde l'onglet, chaque écran montre ses vues en haut.
   Un onglet rouvre la vue où on l'avait laissé. Calcul seul : rien ici ne touche la page. */
import { section } from './adresse';

type Vue = [vue: string, nom: string];
export const ONGLETS: Record<string, Vue[]> = {
  maison: [['plan', 'Plan'], ['maison', '3D']],
  travaux: [['chantier', 'Tâches'], ['planning', 'Calendrier'], ['dossier', 'Autorisations']],
  budget: [['budget', 'Budget']],
};
const NOMS: Record<string, string> = { maison: 'Plan ou 3D', travaux: 'Façon de voir les travaux' };
/** Onglet qui contient cette vue. */
export const ongletDeVue = (vue: string): string => Object.keys(ONGLETS).find((o) => ONGLETS[o].some(([v]) => v === vue)) || 'maison';

const derniere: Record<string, string> = {};
/** Retient la vue affichée, pour y revenir. */
export const retenirVue = (vue: string): void => { derniere[ongletDeVue(vue)] = vue; };
export const vueDe = (onglet: string): string => derniere[onglet] || ONGLETS[onglet][0][0];

/** Choix de la vue, en haut de l'écran. */
export const choixVue = (onglet: string, ici = section()): string => `<div class="grp sous" role="group" aria-label="${NOMS[onglet]}">${ONGLETS[onglet].map(([v, n]) => `<button data-go="${v}" aria-pressed="${v === ici}">${n}</button>`).join('')}</div>`;
