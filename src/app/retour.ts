/* Téléphone : le geste retour (audit passe 4, Q17).
   Chaque fiche a son entrée dans l'historique du navigateur : le geste retour d'Android ou d'iPhone
   ferme la fiche, à la même hauteur de page, au lieu de quitter l'application. Les écrans qui remplissent la page (racines)
   partagent une seule entrée, au-dessus de celui de départ : le geste y ramène, puis sort (audit passe 5, NT11).
   Fermer une fiche rend l'écran qui est dessous : ce qui a été ouvert entre-temps sort de l'historique.
   Tout passe par `retour()`, appelé après chaque dessin du panneau : peu importe qui a changé la vue. */
import { $, C, S } from './state';
import { busy } from './loader';
import { adresse, lire, morceaux, poser } from './adresse';
import { absent } from './arrivee';
import { etapeLue } from './retour-dossier';

const App = S as any, Data = C as any;
type Vue = { k: string; id?: string; m?: string };
/** Ce que retient une entrée. n : son rang · trail : les dernières vues, la sienne comprise. */
type Entree = { n: number; trail: string[]; v: Vue; mode: string; sel: string | null; lvl: string };

const ONGLETS = ['chantier', 'artisans', 'planning', 'dossier', 'budget', 'home'];
let cur: { n: number; trail: string[] } | null = null;
let ended = false; // formulaire enregistré : le geste retour ne doit pas le rouvrir vide
let restoring = false;
let top: number | null = null; // hauteur à rendre une fois l'historique revenu en arrière
const tops = new Map<number, number>();
/** Retour en arrière demandé, pas encore fait par le navigateur : une vue ouverte entre-temps attend qu'il soit fini. */
let parti = 0, apres = false;

const cle = () => JSON.stringify([App.mode, App.v.k, App.v.id ?? '', App.v.m ?? '']);
const vueDe = (key: string) => JSON.parse(key)[1] as string;
const etat = () => history.state?.tel as Entree | undefined;
function ecrire(how: 'pushState' | 'replaceState') {
  const { from: _, ...v } = App.v;
  const tel: Entree = { ...cur!, v, mode: App.mode, sel: App.sel ?? null, lvl: App.lvl };
  try { history[how]({ tel }, '', location.pathname + location.search + adresse(etapeLue())); } catch { /* trop d'entrées d'un coup : sans gravité */ }
}

const surFiche = () => !ONGLETS.includes(App.v.k);
/** Étapes d'un geste, jamais nommées comme l'écran d'où l'on vient. */
const ETAPES = ['pou', 'prep', 'pexp', 'pphoto', 'padd', 'pmes', 'pform'];
/** Écran d'où l'on vient, pour le nom du bouton de retour ; null si la page vient de s'ouvrir ici. */
export function dOu(): { mode: string; k: string; id: string; m: string } | null {
  const moi = cle(), T = cur?.trail ?? [], j = T.lastIndexOf(moi);
  for (const key of (j < 0 ? [...T] : T.slice(0, j)).reverse()) {
    const [mode, k, id, m] = JSON.parse(key);
    if (key !== moi && !ETAPES.includes(k)) return { mode, k, id, m };
  }
  return null;
}
/** Même effet que le geste retour. Faux s'il n'y a rien derrière cette vue. */
export function reculer(): boolean {
  if (!cur || cur.trail.length < 2 || !etat()) return false;
  history.back(); return true;
}

/** À appeler quand un formulaire vient d'être enregistré, avant de changer de vue. */
export function formulaireFini() { ended = true; }

/** Met l'historique d'accord avec la vue affichée. */
export function retour() {
  if (!App.phone || !App.ready) return;
  const key = cle(), st = etat();
  // premier dessin, ou page rechargée : on garde le rang des entrées précédentes
  if (!cur) { cur = { n: st?.n ?? 0, trail: [...(st?.trail.slice(0, -1) ?? []), key] }; ecrire('replaceState'); return; }
  if (parti && Date.now() - parti < 800 && key !== cur.trail[cur.trail.length - 1]) { apres = true; return; }
  const was = cur.trail[cur.trail.length - 1], back = restoring, end = ended;
  restoring = false;
  if (key === was && st) { if (location.hash !== adresse(etapeLue())) ecrire('replaceState'); return; } // autre niveau ou autre calque
  ended = false;
  const here = [...cur.trail.slice(0, -1), key];
  if (back) { cur.trail = here; ecrire('replaceState'); return; }
  const fiche = !ONGLETS.includes(vueDe(was)), loin = cur.trail.length - 1 - cur.trail.lastIndexOf(key, -2);
  const depart = cur.trail.length === cur.n + 1 ? cur.trail[0] : ''; // premier écran de la visite
  const n = !st ? 0 : fiche && loin <= Math.min(cur.n, cur.trail.length - 1) ? loin : key === depart && ONGLETS.includes(vueDe(key)) ? cur.n : 0;
  if (n) { // « Fermer », fil d'Ariane, « Annuler », onglet de départ : ce qu'on quitte sort de l'historique
    cur = { n: cur.n - n, trail: cur.trail.slice(0, -n) };
    top = tops.get(cur.n) ?? 0;
    parti = Date.now(); history.go(-n); return;
  }
  if (st && (end || (fiche && (vueDe(was) === vueDe(key) || !surFiche())))) { cur.trail = here; tops.delete(cur.n); ecrire('replaceState'); return; }
  // d'un onglet à l'autre, sauf depuis celui de départ
  if (st && cur.n && !fiche && !surFiche()) { cur.trail = here; tops.delete(cur.n); ecrire('replaceState'); return; }
  cur = { n: cur.n + 1, trail: [...cur.trail, key].slice(-30) };
  tops.delete(cur.n);
  ecrire(st ? 'pushState' : 'replaceState'); // sans état : l'entrée vient d'une adresse changée à la main
}

function garderHauteur() { if (cur) tops.set(cur.n, ($('#sheet') as HTMLElement).scrollTop); }
/** Ferme ce qui couvre la vue (compte, question, visite), s'il y a lieu. */
function fermerDessus() {
  // question avant d'annuler (save.ts) : Échap la ferme sans rien choisir
  if (document.getElementById('undoask')) { dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })); return true; }
  const x = document.querySelector<HTMLElement>('.rech [data-refin],.gate [data-close],.bienv [data-bv=ok],#hmenu[aria-expanded=true],#pmais [data-pmo][aria-expanded=true]');
  if (x) { x.click(); return true; }
  if (App.walk) { import('./trois').then((t) => t.WK.exitWalk()); return true; }
  return false;
}

addEventListener('popstate', (e) => {
  const st = e.state?.tel as Entree | undefined;
  if (!App.phone || !cur) return;
  if (!st) { // adresse changée à la main, ou lien vers la même maison
    const p = lire(morceaux(location.hash) ?? ['chantier']), was = App.mode;
    poser(p); ended = false;
    const dessiner = () => import('./panels').then((x) => { x.renderAll(was !== App.mode); absent(p); });
    if (was !== App.mode && App.mode === '3d') busy('Construction de la maison en 3D…', dessiner); else void dessiner();
    return;
  }
  const sheet = $('#sheet') as HTMLElement;
  parti = 0;
  if (st.n === cur.n) { if (apres) { apres = false; retour(); } else if (top != null) sheet.scrollTop = top; top = null; return; }
  apres = false;
  if (fermerDessus()) { history.go(cur.n - st.n); return; }
  garderHauteur();
  const was = App.mode, y = tops.get(st.n) ?? 0;
  cur = { n: st.n, trail: st.trail }; restoring = true; ended = false;
  (document.activeElement as HTMLElement | null)?.blur?.();
  App.confirm = null; App.mode = st.mode;
  const sous = [...st.trail].reverse().map((k) => JSON.parse(k)).find(([, k]) => ONGLETS.includes(k)); // l'écran sous la fiche
  App.fond = sous ? { k: sous[1], mode: sous[0] } : null;
  App.v = ['proom', 'room'].includes(st.v.k) && !Data.rooms[st.v.id!] ? { k: 'home' } : { ...st.v };
  App.sel = st.sel && Data.rooms[st.sel] ? st.sel : null;
  if (Data.levels[st.lvl]) App.lvl = st.lvl;
  const dessiner = () => import('./panels').then((p) => { p.renderAll(was !== App.mode); sheet.scrollTop = y; });
  // après le champ quitté : tant qu'il s'enregistre, le panneau ne se redessine pas (panels.ts)
  if (was !== App.mode && App.mode === '3d') busy('Construction de la maison en 3D…', dessiner);
  else setTimeout(dessiner, 0);
});
// hauteur de la page au moment où l'on va la quitter
addEventListener('click', garderHauteur, true);
