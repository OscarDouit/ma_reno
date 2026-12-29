/* Les trois onglets de l'ordinateur et leurs vues (refonte de l'interface) : Maison (Plan, 3D), Travaux (Tâches,
   Artisans, Calendrier, Autorisations) et Budget. L'en-tête garde l'onglet, chaque écran montre ses vues en haut.
   Un onglet rouvre la vue où on l'avait laissé. Calcul seul : rien ici ne touche la page. */
import { section } from './adresse';
import { S } from './state';

type Vue = [vue: string, nom: string];
export const ONGLETS: Record<string, Vue[]> = {
  maison: [['plan', 'Plan'], ['maison', '3D']],
  travaux: [['chantier', 'Tâches'], ['artisans', 'Artisans'], ['planning', 'Calendrier'], ['dossier', 'Autorisations']],
  budget: [['budget', 'Budget']],
};
const NOMS: Record<string, string> = { maison: 'Plan ou 3D', travaux: 'Façon de voir les travaux' };
/** Onglet qui contient cette vue. */
export const ongletDeVue = (vue: string): string => Object.keys(ONGLETS).find((o) => ONGLETS[o].some(([v]) => v === vue)) || 'maison';

const derniere: Record<string, string> = {};
/** Retient la vue affichée, pour y revenir. */
export const retenirVue = (vue: string): void => { derniere[ongletDeVue(vue)] = vue; };
export const vueDe = (onglet: string): string => derniere[onglet] || ONGLETS[onglet][0][0];

const DESSINS: Record<string, string> = {
  chantier: 'M4 12.5 9.5 18 20 7', artisans: 'M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4.5 20.5a7.5 7.5 0 0 1 15 0',
  planning: 'M4 6h16v14H4ZM4 10h16M8 3.5V7M16 3.5V7', dossier: 'M6 3h8l4 4v14H6ZM14 3v4h4M9 12h6M9 16h6',
};
const dessin = (v: string) => (DESSINS[v] ? `<i aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${DESSINS[v]}"/></svg></i>` : '');
/** Choix de la vue, en haut de l'écran. L'artisan n'a que ses tâches : pas de liste des artisans. */
export const choixVue = (onglet: string, ici = section()): string => `<div class="grp sous" role="group" aria-label="${NOMS[onglet]}">${ONGLETS[onglet].filter(([v]) => v !== 'artisans' || !(S as any).art).map(([v, n]) => `<button data-go="${v}" aria-pressed="${v === ici}">${dessin(v)}${n}</button>`).join('')}</div>`;
