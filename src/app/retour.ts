/* Téléphone : le geste retour (audit passe 4, Q17).
   Chaque fiche a son entrée dans l'historique du navigateur : le geste retour d'Android ou d'iPhone
   ferme la fiche, à la même hauteur de page, au lieu de quitter l'application. Les onglets partagent une seule entrée,
   au-dessus de l'onglet de départ : le geste y ramène, puis sort (audit passe 5, NT11).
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

const ONGLETS = ['chantier', 'ptasks', 'planning', 'pdep', 'pplus', 'home'];
let cur: { n: number; trail: string[] } | null = null;
let ended = false; // formulaire enregistré : le geste retour ne doit pas le rouvrir vide
let restoring = false;
let top: number | null = null; // hauteur à rendre une fois l'historique revenu en arrière
const tops = new Map<number, number>();

const cle = () => JSON.stringify([App.mode, App.v.k, App.v.id ?? '', App.v.m ?? '']);
const vueDe = (key: string) => JSON.parse(key)[1] as string;
const etat = () => history.state?.tel as Entree | undefined;
function ecrire(how: 'pushState' | 'replaceState') {
  const { from: _, ...v } = App.v;
  const tel: Entree = { ...cur!, v, mode: App.mode, sel: App.sel ?? null, lvl: App.lvl };
  try { history[how]({ tel }, '', location.pathname + location.search + adresse(etapeLue())); } catch { /* trop d'entrées d'un coup : sans gravité */ }
}

/** Fiche, formulaire ou 3D : tout ce qui n'est pas l'un des cinq onglets (audit passe 5, NT2). */
export const surFiche = () => App.mode === '3d' || !ONGLETS.includes(App.v.k);
/** Étapes d'un geste, jamais nommées comme l'écran d'où l'on vient. */
const ETAPES = ['pou', 'prep', 'pexp', 'pphoto', 'pmeas'];
/** Écran d'où l'on vient, pour le fil d'Ariane ; null si la page vient de s'ouvrir ici. */
export function dOu(): { mode: string; k: string; id: string } | null {
  const moi = cle();
  for (const key of [...(cur?.trail ?? [])].reverse()) {
    const [mode, k, id] = JSON.parse(key);
    if (key !== moi && !ETAPES.includes(k)) return { mode, k, id };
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
  const was = cur.trail[cur.trail.length - 1], prev = cur.trail[cur.trail.length - 2], back = restoring, end = ended;
  restoring = false;
  if (key === was && st) { if (location.hash !== adresse(etapeLue())) ecrire('replaceState'); return; } // autre niveau ou autre calque
  ended = false;
  const here = [...cur.trail.slice(0, -1), key];
  if (back) { cur.trail = here; ecrire('replaceState'); return; }
  const fiche = !ONGLETS.includes(vueDe(was)), en3d = JSON.parse(was)[0] === '3d';
  const depart = cur.trail.length === cur.n + 1 ? cur.trail[0] : ''; // premier écran de la visite
  const n = !st ? 0 : (fiche || en3d) && key === prev ? 1 : key === depart && ONGLETS.includes(vueDe(key)) ? cur.n : 0;
  if (n) { // « Fermer », fil d'Ariane, « Annuler », onglet de départ : ce qu'on quitte sort de l'historique
    cur = { n: cur.n - n, trail: cur.trail.slice(0, -n) };
    top = tops.get(cur.n) ?? 0;
    history.go(-n); return;
  }
  if (st && (end || (fiche && vueDe(was) === vueDe(key)))) { cur.trail = here; tops.delete(cur.n); ecrire('replaceState'); return; }
  // d'un onglet à l'autre, sauf depuis celui de départ
  if (st && cur.n && !fiche && !en3d && !surFiche()) { cur.trail = here; tops.delete(cur.n); ecrire('replaceState'); return; }
  cur = { n: cur.n + 1, trail: [...cur.trail, key].slice(-30) };
  tops.delete(cur.n);
  ecrire(st ? 'pushState' : 'replaceState'); // sans état : l'entrée vient d'une adresse changée à la main
}

function garderHauteur() { if (cur) tops.set(cur.n, ($('#sheet') as HTMLElement).scrollTop); }
/** Ferme ce qui couvre la vue (compte, question, visite), s'il y a lieu. */
function fermerDessus() {
  // question avant d'annuler (save.ts) : Échap la ferme sans rien choisir
  if (document.getElementById('undoask')) { dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })); return true; }
  const x = document.querySelector<HTMLElement>('.rech [data-refin],.gate [data-close]');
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
  if (st.n === cur.n) { if (top != null) sheet.scrollTop = top; top = null; return; }
  if (fermerDessus()) { history.go(cur.n - st.n); return; }
  garderHauteur();
  const was = App.mode, y = tops.get(st.n) ?? 0;
  cur = { n: st.n, trail: st.trail }; restoring = true; ended = false;
  (document.activeElement as HTMLElement | null)?.blur?.();
  App.confirm = null; App.mode = st.mode;
  App.v = ['proom', 'pmeas', 'room'].includes(st.v.k) && !Data.rooms[st.v.id!] ? { k: 'home' } : { ...st.v };
  App.sel = st.sel && Data.rooms[st.sel] ? st.sel : null;
  if (Data.levels[st.lvl]) App.lvl = st.lvl;
  const dessiner = () => import('./panels').then((p) => { p.renderAll(was !== App.mode); sheet.scrollTop = y; });
  // après le champ quitté : tant qu'il s'enregistre, le panneau ne se redessine pas (panels.ts)
  if (was !== App.mode && App.mode === '3d') busy('Construction de la maison en 3D…', dessiner);
  else setTimeout(dessiner, 0);
});
// hauteur de la page au moment où l'on va la quitter
addEventListener('click', garderHauteur, true);
