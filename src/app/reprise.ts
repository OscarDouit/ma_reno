/* Ordinateur : « Continuer » rouvre la maison là où on l'avait laissée (audit passe 5, NO5).
   Par maison et sur cet appareil : l'adresse de l'écran quitté, qui dit l'onglet, le niveau et la fiche (adresse.ts). */
import { mode } from '../account/session';
import { C, S } from './state';
import { adresse, section, versAdresse } from './adresse';
import { lance } from './chantier';
import { V } from './vars';
import { etapeLue } from './retour-dossier';

const App = S as any, Data = C as any;
const ONGLETS: Record<string, string> = { chantier: 'Tâches', artisans: 'Artisans', plan: 'Plan', maison: '3D', planning: 'Calendrier', budget: 'Budget', dossier: 'Autorisations' };
/** o : onglet · h : adresse de l'écran, absente des places notées avant l'étape 2 · n : nom de la pièce ouverte.
    q : quand (ms) · c : chantier lancé · r : dernière pièce ouverte (audit passe 5, NO8). */
type Place = { o: string; h?: string; n?: string; q?: number; c?: 1; r?: string };
/** Après quelques jours, on rouvre sur ce qui presse ; l'écran quitté reste à un clic. */
const PAUSE = 3 * 864e5;
const refroidie = (p: Place) => !!p.c && !!p.q && Date.now() - p.q > PAUSE;

const cle = (id: string) => 'mareno.place.' + id;
function lire(id: string): Place | null {
  try { const p = JSON.parse(localStorage.getItem(cle(id)) || 'null'); return p && Object.hasOwn(ONGLETS, p.o) ? p : null; } catch { return null; }
}

const ici = (): string => mode!.kind === 'house' ? mode!.house : (mode as any).id || 'local';
/** Place d'avant cette ouverture, lue une seule fois : elle est réécrite dès que la page se cache. */
let avant: Place | null | undefined;
const quittee = () => (avant === undefined ? (avant = lire(ici())) : avant);
/** Écran à reprendre depuis « Chantier » : nom, précision, adresse. */
export function aReprendre(): { n: string; s: string; h: string } | null {
  if (!mode) return null;
  const p = mode.kind === 'sample' ? null : quittee();
  if (!V.piece && p?.h && refroidie(p) && p.o !== 'chantier') return { n: p.n || ONGLETS[p.o], s: p.n ? ONGLETS[p.o] : '', h: p.h };
  const r = Data.rooms[V.piece || p?.r || ''];
  return r ? { n: r.n, s: Data.levels[r.lvl]?.n || '', h: versAdresse('plan', r.lvl, r.id) } : null;
}
function noter(): void {
  if (!App.ready || App.phone || !mode || mode.kind === 'sample') return;
  const o = section();
  if (!Object.hasOwn(ONGLETS, o)) return;
  // le lexique et la visite ne sont que des détours
  const p: Place = { o, h: App.v.k === 'gloss' || App.walk ? '#' + o : adresse(etapeLue()) };
  p.q = Date.now(); p.r = V.piece || quittee()?.r; if (lance()) p.c = 1;
  if (App.v.k === 'room' && p.h !== '#' + o) p.n = Data.rooms[App.v.id]?.n;
  try { localStorage.setItem(cle(ici()), JSON.stringify(p)); } catch { /* stockage plein : sans gravité */ }
}
addEventListener('pagehide', noter);
document.addEventListener('visibilitychange', () => { if (document.hidden) noter(); });

/** Où « Continuer » va mener : « Budget », « Cuisine »… ou rien. */
export function lieu(id: string): string {
  const p = App.phone ? null : lire(id);
  return p ? (refroidie(p) ? ONGLETS.chantier : p.n || ONGLETS[p.o]).slice(0, 30) : '';
}
/** À ajouter à l'adresse de la maison que l'on ouvre. */
export function reprendreIci(id: string): string {
  const p = App.phone ? null : lire(id);
  if (!p) return '';
  if (refroidie(p)) return '#chantier';
  return p.h?.startsWith('#') ? p.h : '#' + p.o;
}
/** Maison effacée, ou nouvelle maison sous le même nom interne. */
export const oublierLieu = (id: string): void => { try { localStorage.removeItem(cle(id)); } catch { /* rien à oublier */ } };
