/* Ordinateur : « Continuer » rouvre la maison là où on l'avait laissée (audit passe 5, NO5).
   Par maison et sur cet appareil : l'adresse de l'écran quitté, qui dit l'onglet, le niveau et la fiche (adresse.ts). */
import { mode } from '../account/session';
import { C, S } from './state';
import { adresse, section } from './adresse';
import { etapeLue } from './retour-dossier';

const App = S as any, Data = C as any;
const ONGLETS: Record<string, string> = { plan: 'Plan', maison: 'Maison 3D', planning: 'Planning', budget: 'Budget', dossier: 'Dossier' };
/** o : onglet · h : adresse de l'écran, absente des places notées avant l'étape 2 · n : nom de la pièce ouverte. */
type Place = { o: string; h?: string; n?: string };

const cle = (id: string) => 'mareno.place.' + id;
function lire(id: string): Place | null {
  try { const p = JSON.parse(localStorage.getItem(cle(id)) || 'null'); return p && Object.hasOwn(ONGLETS, p.o) ? p : null; } catch { return null; }
}

function noter(): void {
  if (!App.ready || App.phone || !mode || mode.kind === 'sample') return;
  const o = section();
  if (!Object.hasOwn(ONGLETS, o)) return;
  // le lexique et la visite ne sont que des détours
  const p: Place = { o, h: App.v.k === 'gloss' || App.walk ? '#' + o : adresse(etapeLue()) };
  if (App.v.k === 'room' && p.h !== '#' + o) p.n = Data.rooms[App.v.id]?.n;
  try { localStorage.setItem(cle(mode.kind === 'house' ? mode.house : mode.id || 'local'), JSON.stringify(p)); } catch { /* stockage plein : sans gravité */ }
}
addEventListener('pagehide', noter);
document.addEventListener('visibilitychange', () => { if (document.hidden) noter(); });

/** Où « Continuer » va mener : « Budget », « Cuisine »… ou rien. */
export function lieu(id: string): string {
  const p = App.phone ? null : lire(id);
  return p ? (p.n || ONGLETS[p.o]).slice(0, 30) : '';
}
/** À ajouter à l'adresse de la maison que l'on ouvre. */
export function reprendreIci(id: string): string {
  const p = App.phone ? null : lire(id);
  if (!p) return '';
  return p.h?.startsWith('#') ? p.h : '#' + p.o;
}
/** Maison effacée, ou nouvelle maison sous le même nom interne. */
export const oublierLieu = (id: string): void => { try { localStorage.removeItem(cle(id)); } catch { /* rien à oublier */ } };
