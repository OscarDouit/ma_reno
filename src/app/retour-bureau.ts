/* Ordinateur : « Précédent », « Suivant », le rechargement et les liens (audit passe 4, Q17 ; passe 5, NO4 et NO10).
   Chaque écran a son adresse (adresse.ts) et son entrée dans l'historique du navigateur. Changer de niveau ou de calque
   remplace l'entrée en cours, comme passer d'un élément du plan à un autre. Un écran fermé autrement que par
   « Précédent » quitte l'historique. Tout passe par `suivre()`, appelé après chaque dessin : peu importe qui a changé
   la vue. Au téléphone, voir retour.ts. */
import { $, C, S } from './state';
import { bas, defileur, ecouter } from './zoom';
import { PAGES_ENTIERES, adresse, cle, existe, genre, lire, morceaux, ongletDe, poser, type Place } from './adresse';
import { allerEtape, etapeLue } from './retour-dossier';
import { absent } from './arrivee';
import { busy, navCur } from './loader';
import { renderAll } from './panels';
import { enterRoof, exitRoof, roofFrom } from './roofui';
import { inState, setPhase } from './phase';
import { WK } from './trois';
import { V } from './vars';
import { mode } from '../account/session';
import { lance } from './chantier';
import { estTravaux, pageDe } from './travaux';

const App = S as any, Data = C as any;
/** Ce que retient une entrée. n : son rang · trail : les clés des derniers écrans, le sien compris. */
type Entree = { n: number; trail: string[]; mode: 'plan' | '3d'; sec: string; v: any; lvl: string; layer: string; view3: any; toit: string | null; visite: string | null };
const entree = () => history.state?.ecran as Entree | undefined;

// ------------------------------------------------------------------ hauteur de lecture
const tops = new Map<string, number>();
// une fiche s'ouvre à côté de sa page, qui garde sa hauteur
const cleVue = (v: any) => estTravaux(v) ? `|${pageDe(v)}|` : `${v.k === 'home' || v.k === 'room' ? App.mode : ''}|${v.k}|${v.id ?? ''}`;
const panneau = defileur;
let top: { cle: string; y: number } | null = null; // hauteur à rendre au prochain dessin
/** Retient la hauteur de l'écran que l'on va quitter. */
const garder = () => { if (App.v) tops.set(cleVue(App.v), panneau().scrollTop); };
/** Le prochain dessin de cette vue reprend la hauteur où on l'avait laissée. */
export const reprendre = (v: any) => { top = { cle: cleVue(v), y: tops.get(cleVue(v)) ?? 0 }; };
/** Autre onglet : il reprend aussi sa hauteur. En fenêtre basse, le plan et la 3D restent en tête de la colonne. */
export const reprendreOnglet = (v: any) => { if (!bas() || (v.k !== 'home' && v.k !== 'room')) reprendre(v); };
/** Onglet déjà ouvert, touché de nouveau : il repart du haut. */
export const repartirDuHaut = (v: any) => { tops.delete(cleVue(v)); reprendre(v); };

// ------------------------------------------------------------------ historique
let place = false; // la maison est chargée et l'adresse d'arrivée a été lue
let cur: { n: number; trail: string[] } | null = null;
let remplace = false; // l'écran affiché vient de l'historique : son entrée existe déjà
let seul = 0; // retour en arrière demandé d'ici (minuterie) : la vue est déjà la bonne
let foyer = ''; // élément à retrouver au clavier, une fois l'écran redessiné
let pause = 0; // la visite se prépare : jusque-là, l'historique attend

function ecrire(comment: 'pushState' | 'replaceState'): void {
  const ecran: Entree = { ...cur!, mode: App.mode, sec: App.sec, v: App.v, lvl: App.lvl, layer: App.layer, view3: App.view3, toit: cur!.trail.at(-1)!.endsWith('|toiture|') ? roofFrom() : null, visite: App.walk?.rid ?? null };
  try { history[comment]({ ecran: JSON.parse(JSON.stringify(ecran)) }, '', location.pathname + location.search + adresse(etapeLue())); } catch { /* trop d'entrées d'un coup : sans gravité */ }
}
function empiler(k: string): void { cur = { n: cur!.n + 1, trail: [...cur!.trail, k].slice(-40) }; ecrire('pushState'); }
/** Même chose que « Précédent », si l'écran d'avant est bien celui-là (fin de sa clé). */
export function remonter(fin: string): boolean { if (!cur || seul || !cur.trail.at(-2)?.endsWith(fin)) return false; history.back(); return true; }
/** Revient de n entrées sans changer la vue. */
function reculerDe(n: number): void {
  // sans réponse du navigateur, on garde l'entrée en cours
  seul = window.setTimeout(() => { seul = 0; remplace = true; suivre(); }, 1500);
  history.go(-n);
}
function suivre(): void {
  if (App.phone || !App.ready || !place || seul) return;
  if (pause) { if (!App.walk && Date.now() < pause && ['home', 'room'].includes(App.v.k)) return; pause = 0; }
  const k = cle();
  if (!cur) { cur = { n: 0, trail: [k] }; ecrire('replaceState'); return; }
  const T = cur.trail, was = T.at(-1)!;
  const remplacer = () => { cur = { n: cur!.n, trail: [...T.slice(0, -1), k] }; remplace = false; ecrire('replaceState'); };
  if (remplace) { remplacer(); return; }
  if (k === was) { if (location.hash !== adresse(etapeLue())) remplacer(); return; }
  if (genre(was) !== 'r') {
    // écran fermé : on retourne à celui d'où il s'était ouvert
    for (let i = T.length - 2; i >= 0; i--) {
      if (T[i] === k) { reculerDe(T.length - 1 - i); return; }
      if (genre(T[i]) === 'r') break;
    }
    if (ongletDe(was) === ongletDe(k) && (genre(k) === 'r' || (genre(k) === 'e' && genre(was) === 'e'))) { remplacer(); return; }
  }
  empiler(k);
}
/** Le panneau vient d'être dessiné. */
function dessine(): void {
  if (App.phone || !App.ready) return;
  if (top) { if (top.cle === cleVue(App.v)) panneau().scrollTop = top.y; top = null; }
  if (foyer) { document.querySelector<HTMLElement>(foyer)?.focus({ preventScroll: true }); foyer = ''; }
  suivre();
}

// ------------------------------------------------------------------ ouvrir un écran
/** Dessine l'écran déjà posé dans l'état. */
function montrer(avant: string): void {
  if (avant !== App.mode && App.mode === '3d' && ['home', 'room'].includes(App.v.k)) { navCur('maison'); busy('Construction de la maison en 3D…', () => renderAll(true)); } else renderAll();
}
/** La visite se rouvre par le même chemin que son bouton, qui charge la 3D au besoin. */
function visiter(piece: string): void {
  pause = Date.now() + 20_000;
  const b = document.createElement('button'); b.hidden = true; b.dataset.walk = Data.rooms[piece] ? piece : '';
  document.body.append(b); b.click(); b.remove();
}
function quitterDessus(): void { if (App.walk) WK.exitWalk(false); if (App.roofEd) exitRoof(); }
/** Pièce qui n'existe qu'avant ou qu'après les travaux : on passe à l'état où elle se voit. */
function etatVisible(v: any): void {
  const r = v.k === 'room' && Data.rooms[v.id];
  if (r && !inState(r.ph || 'garde')) setPhase(r.ph === 'neuf' ? 'projet' : 'existant');
}
/** Pose l'écran d'une adresse dans l'entrée en cours, sans le dessiner. */
function poserPlace(p: Place): void {
  quitterDessus(); etatVisible(p.v); poser(p);
  remplace = true;
  if (p.toit) enterRoof('');
  if (p.etape) allerEtape(p.etape);
}
/** Page rechargée, ou « Précédent » et « Suivant » : même chose d'après l'historique. */
function poserEntree(st: Entree): void {
  quitterDessus();
  const v = existe(st.v) ? st.v : { k: PAGES_ENTIERES.includes(st.sec) ? st.sec : 'home' };
  poser({ mode: st.mode, sec: st.sec, v, lvl: st.lvl, layer: st.layer });
  const L = Array.isArray(st.view3) ? st.view3.filter((id: string) => Data.levels[id]) : [];
  App.view3 = L.length ? L : 'all';
  remplace = true;
  if (st.toit != null) enterRoof(st.toit);
}
const racine = (p: Place): Place => ({ ...p, toit: false, visite: false, v: { k: PAGES_ENTIERES.includes(p.sec) ? p.sec : 'home' } });
/** Écran d'arrivée, d'après l'historique (page rechargée) ou l'adresse (lien, « Continuer »). Appelé une fois, juste avant le
    premier dessin. Rend l'écran demandé, ou rien si l'adresse n'en demande pas. */
export function arriver(): Place | null {
  place = true;
  const st = entree(), s = morceaux(location.hash), p = s && lire(s);
  if (st && existe(st.v)) {
    cur = { n: st.n, trail: st.trail }; poserEntree(st);
    if (st.v.k === 'dossier' && p?.etape) allerEtape(p.etape);
    if (st.visite != null) { App.mode = 'plan'; visiter(st.visite); }
    return p ?? { mode: st.mode, sec: st.sec, v: st.v };
  }
  if (!p) {
    // rien de demandé : la maison d'un chantier lancé s'ouvre sur ce qui presse (audit passe 5, NO8)
    // sauf si l'on a déjà touché un onglet pendant le chargement
    if (mode?.kind === 'sample' || App.sec || App.mode !== 'plan' || App.v.k !== 'home' || !lance()) return null;
    const c = lire(['chantier']); poser(c); return c;
  }
  // écran ouvert directement : « Précédent » mène à son onglet
  const url = location.href;
  poser(racine(p)); cur = { n: 0, trail: [cle()] }; ecrire('replaceState');
  if (p.visite) { App.mode = 'plan'; visiter(''); return p; }
  if (p.toit || JSON.stringify(racine(p).v) !== JSON.stringify(p.v)) {
    cur = { n: 1, trail: [...cur.trail, ''] }; history.pushState(null, '', url);
  }
  poserPlace(p);
  return p;
}
/** Écran demandé en cours de route : attendu de la base, ou adresse changée à la main. */
export function ouvrir(p: Place, nouvelle = true): void {
  const avant = App.mode;
  if (nouvelle && cur) { cur = { n: cur.n + 1, trail: [...cur.trail, ''] }; history.pushState(null, '', location.href); }
  if (p.visite) { quitterDessus(); poser({ ...p, mode: avant as any }); remplace = true; visiter(''); return; }
  poserPlace(p); montrer(avant);
}

// Enregistré au chargement du module, donc après celui de gate.ts, qui recharge la page quand la maison change.
addEventListener('popstate', (e) => {
  if (App.phone || !place || !cur) return;
  const st = e.state?.ecran as Entree | undefined;
  if (seul) { clearTimeout(seul); seul = 0; if (st) cur = { n: st.n, trail: st.trail }; suivre(); return; } // un autre écran a pu s'ouvrir entre-temps
  garder();
  (document.activeElement as HTMLElement | null)?.blur?.(); // un champ en cours de saisie s'enregistre avant de partir
  if (!st) { // adresse changée à la main, ou lien vers la même maison
    cur = { n: cur.n + 1, trail: [...cur.trail, ''] };
    const p = lire(morceaux(location.hash) ?? ['plan']);
    ouvrir(p, false); absent(p); return;
  }
  const avant = App.mode, de = App.v;
  cur = { n: st.n, trail: st.trail }; poserEntree(st);
  if (st.visite != null) { App.mode = avant; visiter(st.visite); return; }
  reprendre(App.v);
  if (['task', 'room'].includes(de?.k) && App.v.id !== de.id) foyer = `#sc [data-${de.k}="${CSS.escape(de.id)}"]`;
  montrer(avant);
});
addEventListener('click', garder, true);
V.arriver = arriver;
ecouter();
new MutationObserver(dessine).observe($('#sc') as HTMLElement, { childList: true });
// niveau de la 3D, début et fin de la visite : seules les barres se redessinent
new MutationObserver(suivre).observe($('#tools') as HTMLElement, { childList: true });
