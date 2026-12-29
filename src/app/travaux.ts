/* Porte d'entrée des écrans Travaux et Budget de l'ordinateur (refonte, étape 4) : tâches, artisans, calendrier, budget, et la
   fiche qui s'ouvre à droite. Leur code (travaux-lib.ts) se charge à part, dès que l'application est là : le démarrage reste léger. */
import { recharger } from './recharge';
import { S } from './state';

const App = S as any;
let L: typeof import('./travaux-lib') | null = null, enCours: Promise<void> | null = null, rate = false;
const charger = (): Promise<void> => enCours ??= recharger('travaux-lib', () => import('./travaux-lib')).then((m) => { L = m; rate = false; }, (e) => { enCours = null; rate = true; throw e; });

const PAGES = ['chantier', 'artisans', 'planning', 'budget'];
/** Page affichée derrière une fiche : celle d'où on l'a ouverte, sinon la liste des tâches. */
export const pageDe = (v: any = App.v): string => (v.k === 'artisan' ? 'artisans' : v.k === 'task' ? (PAGES.includes(v.from?.k) ? v.from.k : 'chantier') : v.k);
/** Cette vue est-elle dessinée ici ? */
export const estTravaux = (v: any = App.v): boolean => !App.phone && (PAGES.includes(v.k) || v.k === 'task' || v.k === 'artisan');

/** Au repos, une fois la maison affichée. */
export function precharger(): void { if (!App.phone) charger().catch(() => { rate = false; }); }
export function vTravaux(v: any): string {
  if (L) return L.dessiner(v);
  if (rate) return '<h2>Travaux</h2><p class="note" role="alert">Cette page n\'a pas pu se charger. Vérifiez votre connexion, puis réessayez.</p><button class="b p" data-retrav style="margin-top:12px">Réessayer</button>';
  const redessiner = () => { if (estTravaux()) void import('./panels').then((m) => m.sheet()); };
  charger().then(redessiner, redessiner);
  return '<h2>Travaux</h2><p class="note" role="status">Chargement…</p>';
}
/** Carte de saisie à droite : 'tache', 'devis', 'artisan', 'aides', 'imprevus'. */
export function saisir(k: string, o: Record<string, unknown> = {}): void { charger().then(() => L!.saisir(k, o), () => { rate = true; }); }
/** Échap : ferme ce qui est ouvert par-dessus la page. Vrai si quelque chose s'est fermé. */
export const fermer = (): boolean => !!L?.fermer();
/** L'écran affiché n'est plus un des nôtres : les lignes cochées reprennent leur place. */
export const quitter = (): void => { L?.quitter(); };

if (typeof document !== 'undefined') document.addEventListener('click', (e) => { if ((e.target as Element).closest?.('[data-retrav]')) { rate = false; void import('./panels').then((m) => m.sheet()); } });
