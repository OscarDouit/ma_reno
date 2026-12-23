/* Ordinateur : « Précédent » ferme la tâche, et chaque écran se rouvre à la même hauteur (audit passe 4, Q17).
   Une tâche ouverte a son entrée dans l'historique du navigateur. Tout passe par `suivre()`, appelé après chaque dessin
   du panneau : peu importe qui a ouvert ou fermé la tâche. Au téléphone, voir retour.ts. */
import { $, C, S } from './state';
import { defileur, ecouter } from './zoom';

const App = S as any, Data = C as any;
type Fiche = { id: string; from?: any };
const entree = () => history.state?.fiche as Fiche | undefined;

const tops = new Map<string, number>();
const cle = (v: any) => `${v.k === 'home' || v.k === 'room' ? App.mode : ''}|${v.k}|${v.id ?? ''}`;
const panneau = defileur;
let top: number | null = null; // hauteur à rendre au prochain dessin
/** Retient la hauteur de l'écran que l'on va quitter. */
const garder = () => { if (App.v) tops.set(cle(App.v), panneau().scrollTop); };
/** Le prochain dessin de cette vue reprend la hauteur où on l'avait laissée. */
export const reprendre = (v: any) => { top = tops.get(cle(v)) ?? 0; };

/** Après « Précédent » vers un autre onglet : il se rouvre là où on l'avait laissé. */
export const replacer = () => reprendre(App.v);

let vu = false; // premier dessin fait
let adresse = ''; // adresse de la page au dernier dessin
let seul = false; // retour en arrière demandé d'ici : la vue est déjà la bonne
const pousser = () => { const { id, from } = App.v; try { history.pushState({ fiche: { id, from } }, ''); } catch { /* trop d'entrées d'un coup : sans gravité */ } };

function suivre(): void {
  if (App.phone || !App.ready) return;
  if (top != null) { panneau().scrollTop = top; top = null; }
  adresse = location.hash;
  // page rechargée sur une tâche : on repart de l'écran affiché
  if (!vu) { vu = true; if (entree()) history.replaceState(null, ''); }
  const la = entree(), v = App.v;
  if (seul) return; // en attente du retour demandé : voir popstate
  if (v.k === 'task' && Data.tasks[v.id]) { if (la?.id !== v.id) pousser(); }
  else if (la && v.k !== 'gloss') { seul = true; history.back(); } // fermée autrement que par « Précédent »
}

// Enregistré au chargement du module, donc avant l'écouteur général de nav.ts, qui ne connaît que les adresses.
addEventListener('popstate', (e) => {
  if (App.phone) return;
  if (seul) { seul = false; e.stopImmediatePropagation(); suivre(); return; } // une autre tâche a pu s'ouvrir entre-temps
  garder();
  const f = e.state?.fiche as Fiche | undefined;
  (document.activeElement as HTMLElement | null)?.blur?.(); // un champ en cours de saisie s'enregistre avant de partir
  if (f && Data.tasks[f.id]) { // « Suivant », ou retour depuis un autre onglet
    e.stopImmediatePropagation();
    const ailleurs = location.hash !== adresse, v = { k: 'task', id: f.id, from: f.from };
    import('./nav').then((n) => { if (ailleurs) n.go(location.hash.slice(1) || 'plan', false); App.v = v; reprendre(v); import('./panels').then((p) => p.sheet()); });
  } else if (App.v.k === 'task' && !f && location.hash === adresse) {
    e.stopImmediatePropagation();
    import('./nav').then((n) => n.backTo());
  }
});
addEventListener('click', garder, true);
ecouter();
new MutationObserver(suivre).observe($('#sc') as HTMLElement, { childList: true });
